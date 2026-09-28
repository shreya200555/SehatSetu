export const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

export const formatTime = (timeStr) => {
  if (!timeStr) return '';
  const [hours, minutes] = timeStr.split(':');
  const h = parseInt(hours, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${minutes} ${ampm}`;
};

export const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'scheduled':
    case 'upcoming':
      return 'badge-info';
    case 'completed':
      return 'badge-success';
    case 'cancelled':
      return 'badge-danger';
    case 'pending':
      return 'badge-warning';
    default:
      return 'badge-pending';
  }
};

export const getNetworkQualityInfo = (quality) => {
  switch (quality) {
    case 'good':
      return { label: 'Good', color: 'var(--success)', description: 'Excellent connection' };
    case 'moderate':
      return { label: 'Moderate', color: 'var(--warning)', description: 'Slight delay possible' };
    case 'poor':
      return { label: 'Poor', color: 'var(--danger)', description: 'Connection unstable' };
    case 'connecting':
    default:
      return { label: 'Connecting...', color: 'var(--info)', description: 'Establishing connection' };
  }
};
