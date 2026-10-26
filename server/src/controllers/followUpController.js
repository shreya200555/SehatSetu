const mongoose = require('mongoose');
const FollowUpReminder = require('../models/FollowUpReminder');
const FollowUpMessage = require('../models/FollowUpMessage');
const Consultation = require('../models/Consultation');
const Appointment = require('../models/Appointment');
const {
  validateFollowUpSchedule,
  validatePatientResponse,
  validateFollowUpMessage,
} = require('../utils/followUpReminder');
const { emitFollowUpMessage } = require('../utils/followUpNotifications');

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

function createFollowUpController({
  Reminder = FollowUpReminder,
  Message = FollowUpMessage,
  ConsultationModel = Consultation,
  AppointmentModel = Appointment,
} = {}) {
  function participantQuery(id, user) {
    return user.role === 'doctor'
      ? { _id: id, doctor: user._id }
      : { _id: id, patient: user._id };
  }

  return {
    schedule: async (req, res, next) => {
      try {
        const validation = validateFollowUpSchedule(req.body);
        if (!validation.valid) {
          return res.status(400).json({ message: validation.message });
        }
        if (!isValidObjectId(req.body.consultationId)) {
          return res.status(400).json({ message: 'Select a valid consultation.' });
        }

        const consultation = await ConsultationModel.findById(req.body.consultationId);
        if (!consultation) {
          return res.status(404).json({ message: 'Consultation not found.' });
        }
        if (consultation.doctor.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: 'Not authorized to schedule a follow-up for this consultation.' });
        }

        const appointment = await AppointmentModel.findById(consultation.appointment);
        if (!appointment || !appointment.doctor || !appointment.patient ||
            appointment.doctor.toString() !== req.user._id.toString() ||
            appointment.patient.toString() !== consultation.patient.toString()) {
          return res.status(409).json({ message: 'The consultation appointment is not valid for this follow-up.' });
        }

        const existingReminder = await Reminder.findOne({ consultation: consultation._id });
        if (existingReminder?.patientResponse?.trim()) {
          return res.status(409).json({
            message: 'This follow-up already has a patient response. It cannot be replaced by a new schedule.',
          });
        }

        const reminder = await Reminder.findOneAndUpdate(
          { consultation: consultation._id },
          {
            $set: {
              appointment: consultation.appointment,
              patient: consultation.patient,
              doctor: req.user._id,
              dueAt: validation.dueAt,
              note: validation.note,
              suggestedIntervalDays: validation.suggestedIntervalDays,
              demo: validation.demo,
              status: 'scheduled',
              deliveredAt: null,
              acknowledgedAt: null,
              patientResponse: '',
              respondedAt: null,
              cancelledAt: null,
            },
          },
          {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        );

        return res.status(200).json(reminder);
      } catch (error) {
        return next(error);
      }
    },

    update: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }

        const shouldCancel = req.body?.status === 'cancelled' || req.body?.required === false;
        if (shouldCancel) {
          const cancelled = await Reminder.findOneAndUpdate(
            { _id: req.params.id, doctor: req.user._id, status: { $ne: 'cancelled' } },
            { $set: { status: 'cancelled', cancelledAt: new Date(), deliveredAt: null } },
            { new: true, runValidators: true }
          );
          if (!cancelled) {
            return res.status(404).json({ message: 'Follow-up not found.' });
          }
          return res.json(cancelled);
        }

        const validation = validateFollowUpSchedule(req.body);
        if (!validation.valid) {
          return res.status(400).json({ message: validation.message });
        }

        const reminder = await Reminder.findOneAndUpdate(
          {
            _id: req.params.id,
            doctor: req.user._id,
            $or: [
              { patientResponse: '' },
              { patientResponse: null },
              { patientResponse: { $exists: false } },
            ],
          },
          {
            $set: {
              dueAt: validation.dueAt,
              note: validation.note,
              suggestedIntervalDays: validation.suggestedIntervalDays,
              demo: validation.demo,
              status: 'scheduled',
              deliveredAt: null,
              acknowledgedAt: null,
              cancelledAt: null,
            },
          },
          { new: true, runValidators: true }
        );
        if (!reminder) {
          const existing = await Reminder.findOne({ _id: req.params.id, doctor: req.user._id });
          if (!existing) {
            return res.status(404).json({ message: 'Follow-up not found.' });
          }
          if (existing.patientResponse?.trim()) {
            return res.status(409).json({
              message: 'This follow-up already has a patient response. Create a new follow-up instead of replacing the response.',
            });
          }
          return res.status(409).json({ message: 'This follow-up could not be rescheduled.' });
        }
        return res.json(reminder);
      } catch (error) {
        return next(error);
      }
    },

    acknowledge: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }

        const existing = await Reminder.findOne({
          _id: req.params.id,
          patient: req.user._id,
        });
        if (!existing) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }
        if (!['delivered', 'responded'].includes(existing.status)) {
          return res.status(409).json({ message: 'This follow-up notification is not available to acknowledge.' });
        }

        const markMessagesRead = req.body?.markMessagesRead === true;

        if (existing.acknowledgedAt && !markMessagesRead) {
          return res.json(existing);
        }

        const now = new Date();
        const reminder = await Reminder.findOneAndUpdate(
          {
            _id: req.params.id,
            patient: req.user._id,
            status: { $in: ['delivered', 'responded'] },
          },
          {
            $set: {
              acknowledgedAt: existing.acknowledgedAt || now,
              ...(markMessagesRead ? { unreadForPatient: 0 } : {}),
            },
          },
          { new: true, runValidators: true }
        );
        if (!reminder) {
          return res.status(409).json({ message: 'This follow-up notification could not be acknowledged.' });
        }
        if (markMessagesRead) {
          await Message.updateMany(
            { reminder: req.params.id, senderRole: 'doctor', readAt: null },
            { $set: { readAt: now } }
          );
        }
        return res.json(reminder);
      } catch (error) {
        return next(error);
      }
    },

    listMessages: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }

        const reminder = await Reminder.findOne(participantQuery(req.params.id, req.user));
        if (!reminder) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }

        const now = new Date();
        await Message.updateMany(
          {
            reminder: reminder._id,
            senderRole: { $ne: req.user.role },
            readAt: null,
          },
          { $set: { readAt: now } }
        );
        await Reminder.updateOne(
          { _id: reminder._id },
          {
            $set: req.user.role === 'doctor'
              ? { unreadForDoctor: 0 }
              : { unreadForPatient: 0 },
          }
        );

        const messages = await Message.find({ reminder: reminder._id })
          .sort({ createdAt: 1 });
        return res.json(messages);
      } catch (error) {
        return next(error);
      }
    },

    sendMessage: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }

        const validation = validateFollowUpMessage(req.body);
        if (!validation.valid) {
          return res.status(400).json({ message: validation.message });
        }

        const reminder = await Reminder.findOne(participantQuery(req.params.id, req.user));
        if (!reminder) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }
        if (reminder.status === 'scheduled') {
          return res.status(409).json({ message: 'This follow-up conversation is not open yet.' });
        }
        if (reminder.status === 'cancelled') {
          return res.status(409).json({ message: 'This follow-up has been cancelled.' });
        }
        if (!['delivered', 'responded'].includes(reminder.status)) {
          return res.status(409).json({ message: 'This follow-up conversation is not available.' });
        }

        const now = new Date();
        const senderRole = req.user.role;
        const message = await Message.create({
          reminder: reminder._id,
          consultation: reminder.consultation,
          appointment: reminder.appointment,
          patient: reminder.patient,
          doctor: reminder.doctor,
          sender: req.user._id,
          senderRole,
          text: validation.text,
        });

        const update = senderRole === 'patient'
          ? {
            $set: {
              status: 'responded',
              respondedAt: now,
              patientResponse: validation.text,
              unreadForPatient: 0,
              lastMessageAt: now,
              lastMessageBy: 'patient',
              lastMessageText: validation.text,
            },
            $inc: { unreadForDoctor: 1 },
          }
          : {
            $set: {
              unreadForDoctor: 0,
              lastMessageAt: now,
              lastMessageBy: 'doctor',
              lastMessageText: validation.text,
            },
            $inc: { unreadForPatient: 1 },
          };

        await Reminder.updateOne({ _id: reminder._id }, update);
        Object.assign(reminder, update.$set);
        if (typeof reminder.populate === 'function') {
          try {
            await reminder.populate([
              { path: 'doctor', select: 'name' },
              { path: 'patient', select: 'name' },
              { path: 'appointment', select: 'date time status' },
            ]);
          } catch {
            // Notification delivery can still proceed without populated labels.
          }
        }
        emitFollowUpMessage(message, reminder);

        return res.status(201).json(message);
      } catch (error) {
        return next(error);
      }
    },

    listMine: async (req, res, next) => {
      try {
        const reminders = await Reminder.find({
          patient: req.user._id,
          status: { $ne: 'cancelled' },
        })
          .populate('doctor', 'name')
          .populate('appointment', 'date time status')
          .sort({ dueAt: 1 });
        return res.json(reminders);
      } catch (error) {
        return next(error);
      }
    },

    listDoctor: async (req, res, next) => {
      try {
        const reminders = await Reminder.find({ doctor: req.user._id })
          .populate('patient', 'name email')
          .populate('appointment', 'date time status')
          .sort({ dueAt: 1 });
        return res.json(reminders);
      } catch (error) {
        return next(error);
      }
    },

    getByConsultation: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.consultationId)) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }
        const query = req.user.role === 'doctor'
          ? { consultation: req.params.consultationId, doctor: req.user._id }
          : { consultation: req.params.consultationId, patient: req.user._id };
        const reminder = await Reminder.findOne(query)
          .populate('doctor', 'name')
          .populate('patient', 'name')
          .populate('appointment', 'date time status');
        return res.json(reminder || null);
      } catch (error) {
        return next(error);
      }
    },

    respond: async (req, res, next) => {
      try {
        if (!isValidObjectId(req.params.id)) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }
        const validation = validatePatientResponse(req.body);
        if (!validation.valid) {
          return res.status(400).json({ message: validation.message });
        }

        const existing = await Reminder.findOne({ _id: req.params.id, patient: req.user._id });
        if (!existing) {
          return res.status(404).json({ message: 'Follow-up not found.' });
        }
        if (existing.status === 'scheduled') {
          return res.status(409).json({ message: 'This follow-up check-in is not available yet.' });
        }
        if (existing.status === 'cancelled') {
          return res.status(409).json({ message: 'This follow-up has been cancelled.' });
        }

        const reminder = await Reminder.findOneAndUpdate(
          {
            _id: req.params.id,
            patient: req.user._id,
            status: { $in: ['delivered', 'responded'] },
          },
          {
            $set: {
              patientResponse: validation.response,
              respondedAt: new Date(),
              status: 'responded',
            },
          },
          { new: true, runValidators: true }
        );
        if (!reminder) {
          return res.status(409).json({ message: 'This follow-up check-in is not available.' });
        }
        return res.json(reminder);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createFollowUpController };
