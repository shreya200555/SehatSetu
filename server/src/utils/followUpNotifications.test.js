const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  emitFollowUpMessage,
  followUpUserRoom,
  serializeFollowUpMessage,
  serializeFollowUpNotification,
  setFollowUpIo,
} = require('./followUpNotifications');

describe('follow-up notification targeting', () => {
  it('uses a private room scoped to a single user id', () => {
    assert.equal(followUpUserRoom('patient-1'), 'user:patient-1');
    assert.notEqual(followUpUserRoom('patient-1'), followUpUserRoom('patient-2'));
  });

  it('serializes doctor and appointment details without patient identity fields', () => {
    const payload = serializeFollowUpNotification({
      _id: 'reminder-1',
      status: 'delivered',
      demo: true,
      note: 'Please share your readings.',
      dueAt: '2030-01-01T09:00:00.000Z',
      patient: 'patient-1',
      doctor: { _id: 'doctor-1', name: 'Dr. Ananya Rao' },
      appointment: { _id: 'appointment-1', date: '2030-01-01T00:00:00.000Z', time: '09:00', status: 'completed' },
    });

    assert.equal(payload._id, 'reminder-1');
    assert.equal(payload.demo, true);
    assert.equal(payload.type, 'follow-up-due');
    assert.equal(payload.doctor.name, 'Dr. Ananya Rao');
    assert.equal(payload.appointment._id, 'appointment-1');
    assert.equal(Object.hasOwn(payload, 'patient'), false);
  });

  it('serializes a conversation message with sender role and reminder context', () => {
    const payload = serializeFollowUpMessage({
      _id: 'message-1',
      reminder: 'reminder-1',
      senderRole: 'doctor',
      text: 'Please check your blood pressure tomorrow.',
      createdAt: '2030-01-01T10:00:00.000Z',
    }, {
      _id: 'reminder-1',
      demo: true,
      doctor: { _id: 'doctor-1', name: 'Dr. Ananya Rao' },
      patient: { _id: 'patient-1', name: 'Priya Sharma' },
      appointment: { _id: 'appointment-1', date: '2030-01-01T00:00:00.000Z', time: '09:00', status: 'completed' },
    });

    assert.equal(payload.type, 'follow-up-message');
    assert.equal(payload.reminderId, 'reminder-1');
    assert.equal(payload.senderRole, 'doctor');
    assert.equal(payload.text, 'Please check your blood pressure tomorrow.');
    assert.equal(payload.demo, true);
    assert.equal(payload.doctor.name, 'Dr. Ananya Rao');
    assert.equal(payload.patient.name, 'Priya Sharma');
  });

  it('emits each message only to the other conversation participant', () => {
    const emissions = [];
    setFollowUpIo({
      to(room) {
        return {
          emit(event, payload) {
            emissions.push({ room, event, payload });
          },
        };
      },
    });

    try {
      const reminder = {
        _id: 'reminder-1',
        doctor: 'doctor-1',
        patient: 'patient-1',
      };
      emitFollowUpMessage({
        _id: 'message-1',
        reminder: 'reminder-1',
        senderRole: 'patient',
        text: 'I have a headache.',
        createdAt: '2030-01-01T10:00:00.000Z',
      }, reminder);
      emitFollowUpMessage({
        _id: 'message-2',
        reminder: 'reminder-1',
        senderRole: 'doctor',
        text: 'Please monitor it.',
        createdAt: '2030-01-01T10:05:00.000Z',
      }, reminder);
    } finally {
      setFollowUpIo(null);
    }

    assert.equal(emissions.length, 2);
    assert.equal(emissions[0].room, 'user:doctor-1');
    assert.equal(emissions[0].event, 'follow-up:message');
    assert.equal(emissions[0].payload.senderRole, 'patient');
    assert.equal(emissions[1].room, 'user:patient-1');
    assert.equal(emissions[1].payload.senderRole, 'doctor');
  });
});
