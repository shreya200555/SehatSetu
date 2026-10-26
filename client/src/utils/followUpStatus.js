export const FOLLOW_UPS_CHANGED_EVENT = 'followups:changed';

const STATUS_META = {
  scheduled: { label: 'Scheduled', doctorLabel: 'Follow-up scheduled', tone: 'info' },
  delivered: { label: 'Awaiting your response', doctorLabel: 'Follow-up due', tone: 'warning' },
  responded: { label: 'Response received', doctorLabel: 'Follow-up completed', tone: 'success' },
  cancelled: { label: 'Cancelled', doctorLabel: 'Follow-up cancelled', tone: 'muted' },
};

export function getFollowUpGroups(reminders = []) {
  const list = Array.isArray(reminders) ? reminders.filter(Boolean) : [];
  return {
    awaitingResponse: list.filter((reminder) => reminder.status === 'delivered'),
    upcoming: list.filter((reminder) => reminder.status === 'scheduled'),
    responded: list.filter((reminder) => reminder.status === 'responded'),
    cancelled: list.filter((reminder) => reminder.status === 'cancelled'),
  };
}

export function countAwaitingResponses(reminders = []) {
  return getFollowUpGroups(reminders).awaitingResponse.length;
}

export function countFollowUpUpdates(reminders = []) {
  const list = Array.isArray(reminders) ? reminders : [];
  return list.filter((reminder) => (
    reminder.status === 'delivered' || Number(reminder.unreadForPatient || 0) > 0
  )).length;
}

export function getFollowUpStatusMeta(status) {
  return STATUS_META[status] || { label: status || 'Unknown', doctorLabel: status || 'Unknown', tone: 'muted' };
}

export function getFollowUpAppointmentId(reminder) {
  const appointment = reminder?.appointment;
  if (!appointment) return null;
  return typeof appointment === 'object' ? appointment._id || null : appointment;
}

export function notifyFollowUpsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FOLLOW_UPS_CHANGED_EVENT));
  }
}
