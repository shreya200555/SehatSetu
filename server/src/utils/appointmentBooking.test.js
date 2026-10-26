const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeTimeString,
  timeToMinutes,
  rangesOverlap,
  validateBookingPayload,
} = require('./appointmentBooking');
const { canJoinConsultation } = require('./appointmentAccess');

describe('appointmentBooking utilities', () => {
  it('normalizes valid HH:MM times', () => {
    assert.equal(normalizeTimeString('09:30'), '09:30');
    assert.equal(normalizeTimeString(' 17:00 '), '17:00');
  });

  it('rejects invalid time strings', () => {
    assert.equal(normalizeTimeString('9:30'), null);
    assert.equal(normalizeTimeString('25:00'), null);
    assert.equal(normalizeTimeString(''), null);
  });

  it('detects overlapping 30-minute slots', () => {
    const nine = timeToMinutes('09:00');
    const nineFifteen = timeToMinutes('09:15');
    const nineThirty = timeToMinutes('09:30');
    assert.equal(rangesOverlap(nine, nine + 30, nineFifteen, nineFifteen + 30), true);
    assert.equal(rangesOverlap(nine, nine + 30, nineThirty, nineThirty + 30), false);
  });

  it('validates booking payload date and time', () => {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const isoDate = tomorrow.toISOString().split('T')[0];
    const result = validateBookingPayload({ date: isoDate, time: '10:00' });
    assert.equal(result.ok, true);
    assert.equal(result.time, '10:00');
  });
});

describe('consultation access rules', () => {
  const patientId = '507f1f77bcf86cd799439011';
  const doctorId = '507f1f77bcf86cd799439012';
  const otherId = '507f1f77bcf86cd799439013';

  const baseAppointment = {
    patient: patientId,
    doctor: doctorId,
    status: 'confirmed',
    roomId: 'room_test1234',
  };

  it('allows assigned patient and doctor for confirmed appointments', () => {
    const patientUser = { _id: patientId, role: 'patient' };
    const doctorUser = { _id: doctorId, role: 'doctor' };
    assert.equal(canJoinConsultation(patientUser, baseAppointment).allowed, true);
    assert.equal(canJoinConsultation(doctorUser, baseAppointment).allowed, true);
  });

  it('denies unrelated users and non-confirmed statuses', () => {
    const stranger = { _id: otherId, role: 'patient' };
    assert.equal(canJoinConsultation(stranger, baseAppointment).allowed, false);
    assert.equal(canJoinConsultation({ _id: patientId, role: 'patient' }, { ...baseAppointment, status: 'pending' }).allowed, false);
    assert.equal(canJoinConsultation({ _id: patientId, role: 'patient' }, { ...baseAppointment, status: 'completed' }).allowed, false);
  });
});
