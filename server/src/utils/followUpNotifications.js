let notificationIo = null;

function followUpUserRoom(userId) {
  return `user:${String(userId)}`;
}

function setFollowUpIo(io) {
  notificationIo = io;
}

function personLabel(value) {
  if (value && typeof value === 'object') {
    return { _id: referenceId(value), name: value.name || '' };
  }
  return { _id: referenceId(value), name: '' };
}

function referenceId(value) {
  if (!value) return null;
  if (typeof value === 'object') return value._id ? String(value._id) : null;
  return String(value);
}

function serializeFollowUpNotification(reminder) {
  const doctor = reminder.doctor;
  const appointment = reminder.appointment;

  return {
    _id: String(reminder._id),
    reminderId: String(reminder._id),
    type: 'follow-up-due',
    status: reminder.status,
    demo: Boolean(reminder.demo),
    note: reminder.note || '',
    dueAt: reminder.dueAt,
    doctor: personLabel(doctor),
    appointment: appointment && typeof appointment === 'object'
      ? {
        _id: referenceId(appointment),
        date: appointment.date || null,
        time: appointment.time || '',
        status: appointment.status || '',
      }
      : { _id: referenceId(appointment), date: null, time: '', status: '' },
  };
}

function serializeFollowUpMessage(message, reminder = {}) {
  return {
    _id: String(message._id),
    reminderId: String(message.reminder || reminder._id),
    type: 'follow-up-message',
    senderRole: message.senderRole,
    text: message.text,
    createdAt: message.createdAt,
    demo: Boolean(reminder.demo),
    doctor: personLabel(reminder.doctor),
    patient: personLabel(reminder.patient),
    appointment: reminder.appointment && typeof reminder.appointment === 'object'
      ? {
        _id: referenceId(reminder.appointment),
        date: reminder.appointment.date || null,
        time: reminder.appointment.time || '',
        status: reminder.appointment.status || '',
      }
      : { _id: referenceId(reminder.appointment), date: null, time: '', status: '' },
  };
}

function emitFollowUpMessage(message, reminder) {
  if (!notificationIo) return;
  const recipient = message.senderRole === 'patient' ? reminder.doctor : reminder.patient;
  if (!recipient) return;
  notificationIo.to(followUpUserRoom(referenceId(recipient))).emit(
    'follow-up:message',
    serializeFollowUpMessage(message, reminder)
  );
}

module.exports = {
  followUpUserRoom,
  setFollowUpIo,
  serializeFollowUpNotification,
  serializeFollowUpMessage,
  emitFollowUpMessage,
};
