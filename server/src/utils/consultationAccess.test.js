const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { isParticipant, canJoinConsultation } = require('./appointmentAccess');

describe('consultation record access helpers', () => {
  const patientId = '507f1f77bcf86cd799439011';
  const doctorId = '507f1f77bcf86cd799439012';
  const otherId = '507f1f77bcf86cd799439013';

  const appointment = {
    patient: patientId,
    doctor: doctorId,
    status: 'completed',
    roomId: 'room_completed1',
  };

  it('identifies appointment participants', () => {
    assert.equal(isParticipant({ _id: patientId }, appointment), true);
    assert.equal(isParticipant({ _id: doctorId }, appointment), true);
    assert.equal(isParticipant({ _id: otherId }, appointment), false);
  });

  it('still enforces live consultation status rules separately from record access', () => {
    assert.equal(canJoinConsultation({ _id: patientId, role: 'patient' }, appointment).allowed, false);
  });
});
