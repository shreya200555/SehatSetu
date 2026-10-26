const cleanText = (value) => (typeof value === 'string' ? value.trim() : '');

const unique = (values) => [...new Set(values)];

export function normalizeAvailability(value) {
  if (Array.isArray(value)) {
    const days = unique(value.map(cleanText).filter(Boolean));
    return { days, hours: '', hasAvailability: days.length > 0 };
  }

  if (value && typeof value === 'object') {
    const days = Array.isArray(value.days)
      ? unique(value.days.map(cleanText).filter(Boolean))
      : [];
    const startTime = cleanText(value.startTime);
    const endTime = cleanText(value.endTime);

    let hours = '';
    if (startTime && endTime) {
      hours = `${startTime} - ${endTime}`;
    } else if (startTime) {
      hours = `From ${startTime}`;
    } else if (endTime) {
      hours = `Until ${endTime}`;
    }

    return { days, hours, hasAvailability: days.length > 0 || Boolean(hours) };
  }

  return { days: [], hours: '', hasAvailability: false };
}
