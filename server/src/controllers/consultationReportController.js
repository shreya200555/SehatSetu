const Appointment = require('../models/Appointment');
const ConsultationReport = require('../models/ConsultationReport');
const Patient = require('../models/Patient');
const {
  buildConsultationReportContent,
  buildFallbackContent,
  isValidObjectId,
  MAX_PATIENT_EDITS_LENGTH,
  validateReportRequest,
} = require('../utils/consultationReport');

function createConsultationReportController({ Report = ConsultationReport, AppointmentModel = Appointment, PatientModel = Patient, buildContent = buildConsultationReportContent } = {}) {
  const failSafely = (res) => res.status(500).json({ message: 'Unable to process the consultation report right now.' });
  return {
    generate: async (req, res, next) => {
      try {
        const validation = validateReportRequest(req.body);
        if (!validation.valid) return res.status(400).json({ message: validation.message });

        const isDemo = req.body?.demo === true;
        const patientProfile = await PatientModel.findOne({ user: req.user._id });
        const content = isDemo
          ? buildFallbackContent(validation.transcript, patientProfile)
          : await buildContent(validation.transcript, patientProfile);
        const report = await Report.create({
          patient: req.user._id,
          patientProfile: patientProfile?._id || null,
          content,
          patientEdits: '',
          appointment: null,
          doctor: null,
          ...(isDemo ? { transcript: validation.transcript, isDemo: true } : {}),
          sharingStatus: 'draft',
          reviewStatus: 'not_shared',
          generatedAt: new Date(),
        });

        const response = report.toObject ? report.toObject() : report;
        return res.status(201).json({
          ...response,
          patientProfile: patientProfile ? { patientId: patientProfile.patientId } : null,
        });
      } catch (error) {
        return failSafely(res);
      }
    },

    listOwn: async (req, res, next) => {
      try {
        const reports = await Report.find({ patient: req.user._id })
          .populate('patientProfile', 'patientId')
          .populate('appointment', 'date time status')
          .populate('doctor', 'name')
          .sort({ createdAt: -1 });
        return res.json(reports);
      } catch (error) {
        return failSafely(res);
      }
    },

    listSharedWithDoctor: async (req, res, next) => {
      try {
        const reports = await Report.find({
          doctor: req.user._id,
          sharingStatus: 'shared',
          appointment: { $ne: null },
        })
          .populate('patient', 'name email')
          .populate('patientProfile', 'patientId')
          .populate('appointment', 'date time status')
          .sort({ sharedAt: -1 });
        const assignedAppointments = await AppointmentModel.find({
          _id: { $in: reports.map((report) => report.appointment?._id).filter(Boolean) },
          doctor: req.user._id,
        }).select('_id');
        const assignedIds = new Set(assignedAppointments.map((appointment) => appointment._id.toString()));
        return res.json(reports.filter((report) => assignedIds.has(report.appointment?._id?.toString())));
      } catch (error) {
        return failSafely(res);
      }
    },

    getById: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Report not found' });

        const query = req.user.role === 'patient'
          ? { _id: req.params.id, patient: req.user._id }
          : req.user.role === 'doctor'
            ? { _id: req.params.id, doctor: req.user._id, sharingStatus: 'shared', appointment: { $ne: null } }
            : null;
        if (!query) return res.status(403).json({ message: 'Not authorized to view this report' });

        const report = await Report.findOne(query)
          .populate('patient', 'name email')
          .populate('patientProfile', 'patientId')
          .populate('doctor', 'name email')
          .populate('appointment', 'date time status');
        if (!report) return res.status(404).json({ message: 'Report not found' });
        if (req.user.role === 'doctor') {
          const assignedAppointment = await AppointmentModel.findOne({
            _id: report.appointment?._id || report.appointment,
            doctor: req.user._id,
          }).select('_id');
          if (!assignedAppointment) return res.status(404).json({ message: 'Report not found' });
        }
        return res.json(report);
      } catch (error) {
        return failSafely(res);
      }
    },

    saveDraft: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Draft report not found.' });

        const updates = { reviewStatus: 'not_shared' };
        if (Object.prototype.hasOwnProperty.call(req.body || {}, 'patientEdits')) {
          if (typeof req.body.patientEdits !== 'string' || req.body.patientEdits.length > MAX_PATIENT_EDITS_LENGTH) {
            return res.status(400).json({ message: `Patient notes must be ${MAX_PATIENT_EDITS_LENGTH} characters or fewer.` });
          }
          updates.patientEdits = req.body.patientEdits.trim();
          updates.editedAt = new Date();
        }

        const report = await Report.findOneAndUpdate(
          {
            _id: req.params.id,
            patient: req.user._id,
            sharingStatus: 'draft',
            appointment: null,
          },
          { $set: updates },
          { new: true, runValidators: true }
        );
        if (!report) return res.status(404).json({ message: 'Draft report not found or already shared.' });
        return res.json(report);
      } catch (error) {
        return failSafely(res);
      }
    },

    share: async (req, res, next) => {
      try {
        const body = req.body || {};
        const { appointmentId, confirmed } = body;
        if (!isValidObjectId(req.params.id) || !isValidObjectId(appointmentId) || confirmed !== true) {
          return res.status(400).json({ message: 'Select an appointment and confirm sharing with its assigned doctor.' });
        }
        const hasPatientEdits = Object.prototype.hasOwnProperty.call(body, 'patientEdits');
        if (hasPatientEdits && (typeof body.patientEdits !== 'string' || body.patientEdits.length > MAX_PATIENT_EDITS_LENGTH)) {
          return res.status(400).json({ message: `Patient notes must be ${MAX_PATIENT_EDITS_LENGTH} characters or fewer.` });
        }

        const appointment = await AppointmentModel.findOne({
          _id: appointmentId,
          patient: req.user._id,
          status: { $ne: 'cancelled' },
        });
        if (!appointment) return res.status(404).json({ message: 'Appointment not found for this patient.' });
        if (!appointment.doctor) return res.status(409).json({ message: 'The selected appointment has no assigned doctor.' });

        const updates = {
          appointment: appointment._id,
          doctor: appointment.doctor,
          sharingStatus: 'shared',
          reviewStatus: 'pending',
          sharedAt: new Date(),
        };
        if (hasPatientEdits) {
          updates.patientEdits = body.patientEdits.trim();
          updates.editedAt = new Date();
        }
        const report = await Report.findOneAndUpdate(
          { _id: req.params.id, patient: req.user._id, sharingStatus: 'draft', appointment: null },
          { $set: updates },
          { new: true, runValidators: true }
        );
        if (!report) return res.status(404).json({ message: 'Draft report not found or already shared.' });
        return res.json(report);
      } catch (error) {
        return failSafely(res);
      }
    },

    markReviewed: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Report not found' });
        const sharedReport = await Report.findOne({
          _id: req.params.id,
          doctor: req.user._id,
          sharingStatus: 'shared',
          appointment: { $ne: null },
        }).select('appointment');
        if (!sharedReport) return res.status(404).json({ message: 'Shared report not found.' });
        const assignedAppointment = await AppointmentModel.findOne({
          _id: sharedReport.appointment,
          doctor: req.user._id,
        }).select('_id');
        if (!assignedAppointment) return res.status(404).json({ message: 'Shared report not found.' });

        const report = await Report.findOneAndUpdate(
          {
            _id: req.params.id,
            doctor: req.user._id,
            sharingStatus: 'shared',
            reviewStatus: 'pending',
            appointment: { $ne: null },
          },
          { $set: { reviewStatus: 'reviewed', reviewedAt: new Date() } },
          { new: true, runValidators: true }
        );
        if (!report) return res.status(404).json({ message: 'Shared report not found.' });
        return res.json(report);
      } catch (error) {
        return failSafely(res);
      }
    },
  };
}

module.exports = { createConsultationReportController };