const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');

const CONSULTATION_ACCESSIBLE_STATUSES = ['confirmed'];
const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

function canUpdateAppointmentStatus(user, appointment, nextStatus) {
  if (!APPOINTMENT_STATUSES.includes(nextStatus)) {
    return { allowed: false, status: 400, message: 'Invalid appointment status' };
  }

  if (user?.role === 'patient') {
    if (appointment.patient.toString() !== user._id.toString()) {
      return { allowed: false, status: 403, message: 'Not authorized to update this appointment' };
    }
    if (appointment.status === 'pending' && nextStatus === 'cancelled') {
      return { allowed: true };
    }
    return { allowed: false, status: 409, message: 'This appointment cannot be updated to that status' };
  }

  if (user?.role === 'doctor') {
    if (appointment.doctor.toString() !== user._id.toString()) {
      return { allowed: false, status: 403, message: 'Not authorized to update this appointment' };
    }
    if (
      (appointment.status === 'pending' && ['confirmed', 'cancelled'].includes(nextStatus)) ||
      (appointment.status === 'confirmed' && nextStatus === 'cancelled')
    ) {
      return { allowed: true };
    }
    return { allowed: false, status: 409, message: 'This appointment cannot be updated to that status' };
  }

  return { allowed: false, status: 403, message: 'Not authorized to update this appointment' };
}

async function findAppointmentByRoomOrId(identifier) {
  if (identifier === undefined || identifier === null) {
    return null;
  }

  const value = String(identifier).trim();
  if (!value) {
    return null;
  }

  let appointment = null;
  if (mongoose.Types.ObjectId.isValid(value)) {
    appointment = await Appointment.findById(value);
  }
  if (!appointment) {
    appointment = await Appointment.findOne({ roomId: value });
  }

  return appointment;
}

function isParticipant(user, appointment) {
  if (!user || !appointment) {
    return false;
  }
  const userId = user._id.toString();
  return (
    appointment.patient.toString() === userId ||
    appointment.doctor.toString() === userId
  );
}

function canJoinConsultation(user, appointment) {
  if (!appointment) {
    return { allowed: false, message: 'Appointment not found' };
  }

  if (!isParticipant(user, appointment)) {
    return { allowed: false, message: 'Not authorized for this consultation' };
  }

  if (!CONSULTATION_ACCESSIBLE_STATUSES.includes(appointment.status)) {
    return {
      allowed: false,
      message: `Consultation is not available for appointment status "${appointment.status}"`,
    };
  }

  if (user.role !== 'patient' && user.role !== 'doctor') {
    return { allowed: false, message: 'Only patients and doctors can join consultations' };
  }

  if (user.role === 'doctor' && appointment.doctor.toString() !== user._id.toString()) {
    return { allowed: false, message: 'Not authorized for this consultation' };
  }

  if (user.role === 'patient' && appointment.patient.toString() !== user._id.toString()) {
    return { allowed: false, message: 'Not authorized for this consultation' };
  }

  return { allowed: true };
}

function consultationRoomIdForAppointment(appointment) {
  return appointment.roomId || appointment._id.toString();
}

module.exports = {
  CONSULTATION_ACCESSIBLE_STATUSES,
  APPOINTMENT_STATUSES,
  canUpdateAppointmentStatus,
  findAppointmentByRoomOrId,
  isParticipant,
  canJoinConsultation,
  consultationRoomIdForAppointment,
};
