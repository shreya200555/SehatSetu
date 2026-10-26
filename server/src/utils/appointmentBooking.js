const Appointment = require('../models/Appointment');
const SLOT_DURATION_MINUTES = 30;
const ACTIVE_BOOKING_STATUSES = ['pending', 'confirmed'];
const TIME_SLOT_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseBookingDate(dateInput) {
  if (dateInput === undefined || dateInput === null || dateInput === '') {
    return { ok: false, message: 'Appointment date is required' };
  }

  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, message: 'Invalid appointment date' };
  }

  const normalized = new Date(parsed);
  normalized.setUTCHours(0, 0, 0, 0);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (normalized < today) {
    return { ok: false, message: 'Appointment date cannot be in the past' };
  }

  return { ok: true, date: normalized };
}

function normalizeTimeString(timeInput) {
  if (typeof timeInput !== 'string') {
    return null;
  }
  const trimmed = timeInput.trim();
  if (!TIME_SLOT_PATTERN.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function timeToMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function rangesOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function dayBoundsUtc(date) {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}

async function findDoctorScheduleConflict(doctorUserId, date, time, excludeAppointmentId = null) {
  const normalizedTime = normalizeTimeString(time);
  if (!normalizedTime) {
    return { conflict: false, invalidTime: true };
  }

  const newStart = timeToMinutes(normalizedTime);
  const newEnd = newStart + SLOT_DURATION_MINUTES;
  const { start, end } = dayBoundsUtc(date);

  const query = {
    doctor: doctorUserId,
    date: { $gte: start, $lte: end },
    status: { $in: ACTIVE_BOOKING_STATUSES },
  };

  if (excludeAppointmentId) {
    query._id = { $ne: excludeAppointmentId };
  }

  const existingAppointments = await Appointment.find(query).select('time status');

  for (const existing of existingAppointments) {
    const existingTime = normalizeTimeString(existing.time);
    if (!existingTime) {
      continue;
    }
    const existingStart = timeToMinutes(existingTime);
    const existingEnd = existingStart + SLOT_DURATION_MINUTES;
    if (rangesOverlap(newStart, newEnd, existingStart, existingEnd)) {
      return { conflict: true, invalidTime: false };
    }
  }

  return { conflict: false, invalidTime: false };
}

function validateBookingPayload({ date, time }) {
  const dateResult = parseBookingDate(date);
  if (!dateResult.ok) {
    return dateResult;
  }

  const normalizedTime = normalizeTimeString(time);
  if (!normalizedTime) {
    return { ok: false, message: 'Invalid appointment time. Expected format HH:MM (24-hour).' };
  }

  return { ok: true, date: dateResult.date, time: normalizedTime };
}

module.exports = {
  SLOT_DURATION_MINUTES,
  ACTIVE_BOOKING_STATUSES,
  parseBookingDate,
  normalizeTimeString,
  timeToMinutes,
  rangesOverlap,
  findDoctorScheduleConflict,
  validateBookingPayload,
};
