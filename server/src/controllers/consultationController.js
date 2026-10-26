const mongoose = require('mongoose');
const Consultation = require('../models/Consultation');
const Appointment = require('../models/Appointment');
const MedicalRecord = require('../models/MedicalRecord');
const { isParticipant } = require('../utils/appointmentAccess');

exports.createConsultation = async (req, res, next) => {
  try {
    const { appointmentId, symptoms, diagnosis, notes, prescription, followUpDate } = req.body;

    if (!appointmentId) {
      return res.status(400).json({ message: 'Appointment ID or Room ID is required' });
    }

    if (req.user?.role !== 'doctor') {
      return res.status(403).json({ message: 'Only doctors can create consultations' });
    }

    let appointment;
    if (mongoose.Types.ObjectId.isValid(appointmentId)) {
      appointment = await Appointment.findById(appointmentId);
    }
    if (!appointment) {
      appointment = await Appointment.findOne({ roomId: appointmentId });
    }

    if (!appointment) {
      return res.status(404).json({ message: `Appointment not found for ID/Room: ${appointmentId}` });
    }

    if (!appointment.patient || !appointment.doctor ||
        !mongoose.Types.ObjectId.isValid(appointment.patient) ||
        !mongoose.Types.ObjectId.isValid(appointment.doctor)) {
      return res.status(409).json({ message: 'Appointment has invalid participant associations' });
    }

    // Security check: ensure the doctor saving the consultation is the assigned doctor
    if (appointment.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to save consultation for this appointment' });
    }

    if (appointment.status !== 'confirmed') {
      return res.status(409).json({ message: 'Consultation can only be saved for a confirmed appointment' });
    }

    const consultation = await Consultation.create({
      appointment: appointment._id,
      doctor: req.user._id,
      patient: appointment.patient,
      symptoms,
      diagnosis,
      notes,
      prescription,
      followUpDate: followUpDate || undefined
    });

    appointment.status = 'completed';
    await appointment.save();

    const medicalRecord = await MedicalRecord.create({
      patient: appointment.patient,
      doctor: req.user._id,
      consultation: consultation._id,
      appointment: appointment._id,
      symptoms,
      diagnosis,
      notes,
      prescription,
      followUpDate: followUpDate || undefined
    });

    console.log(`[CONSULTATION] Saved consultation (${consultation._id}) and medical record (${medicalRecord._id}) for patient (${appointment.patient})`);

    res.status(201).json({
      message: 'Consultation saved successfully',
      consultation,
      medicalRecord
    });
  } catch (error) {
    next(error);
  }
};

exports.getConsultation = async (req, res, next) => {
  try {
    const consultation = await Consultation.findById(req.params.id)
      .populate('doctor', 'name email')
      .populate('patient', 'name email')
      .populate('appointment');
      
    if (!consultation) {
      return res.status(404).json({ message: 'Consultation not found' });
    }

    // Authorization check
    if (req.user.role === 'patient' && consultation.patient._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this consultation' });
    }
    if (req.user.role === 'doctor' && consultation.doctor._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this consultation' });
    }

    res.json(consultation);
  } catch (error) {
    next(error);
  }
};

exports.getConsultationByAppointment = async (req, res, next) => {
  try {
    let appointment;
    if (mongoose.Types.ObjectId.isValid(req.params.appointmentId)) {
      appointment = await Appointment.findById(req.params.appointmentId);
    }
    if (!appointment) {
      appointment = await Appointment.findOne({ roomId: req.params.appointmentId });
    }

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (!isParticipant(req.user, appointment)) {
      return res.status(403).json({ message: 'Not authorized to view this consultation' });
    }

    const consultation = await Consultation.findOne({ appointment: appointment._id })
      .populate('doctor', 'name email')
      .populate('patient', 'name email');
      
    if (!consultation) {
      return res.status(404).json({ message: 'Consultation not found for this appointment' });
    }
    res.json(consultation);
  } catch (error) {
    next(error);
  }
};
