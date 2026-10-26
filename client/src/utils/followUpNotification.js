export const DEMO_FOLLOW_UP_LABEL = '30 seconds (Demo Mode)';

export const DEFAULT_FOLLOW_UP_MESSAGE = 'Your doctor would like to check on your progress.';

export function getFollowUpNotificationKind(reminder) {
  return Number(reminder?.unreadForPatient || 0) > 0 ? 'message' : 'due';
}

export function isPendingFollowUpNotification(reminder) {
  if (!reminder || !reminder._id) return false;
  if (getFollowUpNotificationKind(reminder) === 'message') return true;
  return reminder.status === 'delivered' && !reminder.acknowledgedAt;
}

export function selectPendingFollowUpNotifications(reminders = [], dismissedIds = []) {
  const dismissed = new Set(dismissedIds);
  return (Array.isArray(reminders) ? reminders : [])
    .filter((reminder) => isPendingFollowUpNotification(reminder) && !dismissed.has(reminder._id))
    .sort((left, right) => new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime());
}

export function getFollowUpMessagePreview(reminder) {
  const preview = typeof reminder?.lastMessageText === 'string' ? reminder.lastMessageText.trim() : '';
  return preview || DEFAULT_FOLLOW_UP_MESSAGE;
}

export function getFollowUpNotificationMessage(reminder) {
  const note = typeof reminder?.note === 'string' ? reminder.note.trim() : '';
  return note || DEFAULT_FOLLOW_UP_MESSAGE;
}

export function getFollowUpDoctorName(reminder) {
  return reminder?.doctor?.name || 'Your doctor';
}
