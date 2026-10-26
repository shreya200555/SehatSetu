export function toDateInputValue(value = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function suggestFollowUpDate(days, now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + Number(days));
  return toDateInputValue(date);
}

export function combineFollowUpDateTime(dateValue, timeValue = '09:00') {
  if (!dateValue) return null;
  const date = new Date(`${dateValue}T${timeValue || '09:00'}:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatFollowUpDateTime(value) {
  if (!value) return 'Not set';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not set' : date.toLocaleString();
}
