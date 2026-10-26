import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarClock, MessageSquare } from 'lucide-react';
import { formatFollowUpDateTime } from '../utils/followUpPlan';
import {
  getFollowUpAppointmentId,
  getFollowUpStatusMeta,
  notifyFollowUpsChanged,
} from '../utils/followUpStatus';
import FollowUpConversation from './FollowUpConversation';

const STATUS_PRIORITY = { responded: 0, delivered: 1, scheduled: 2, cancelled: 3 };

const TONE_STYLES = {
  warning: { backgroundColor: '#FEF3C7', color: '#92400E' },
  success: { backgroundColor: '#D1FAE5', color: 'var(--success)' },
  info: { backgroundColor: 'var(--light-accent)', color: 'var(--primary)' },
  muted: { backgroundColor: '#F3F4F6', color: '#4B5563' },
};

function sortReminders(reminders) {
  return [...reminders].sort((left, right) => {
    const leftPriority = STATUS_PRIORITY[left.status] ?? 9;
    const rightPriority = STATUS_PRIORITY[right.status] ?? 9;
    if (leftPriority !== rightPriority) return leftPriority - rightPriority;
    return new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime();
  });
}

const DoctorFollowUpInbox = ({ reminders = [], loading = false, error = '', onRetry }) => {
  const [openReminderId, setOpenReminderId] = useState(null);
  const sorted = sortReminders(Array.isArray(reminders) ? reminders : []);
  const unreadCount = sorted.reduce(
    (total, reminder) => total + Number(reminder.unreadForDoctor || 0),
    0
  );

  return (
    <section style={styles.container} aria-labelledby="doctor-follow-up-inbox-title">
      <div style={styles.heading}>
        <div>
          <h2 id="doctor-follow-up-inbox-title" style={styles.title}>
            <CalendarClock size={20} /> Follow-up inbox
          </h2>
          <p style={styles.subtitle}>
            {unreadCount > 0
              ? `${unreadCount} new patient message${unreadCount === 1 ? '' : 's'} waiting for your reply.`
              : 'Follow-ups across the patients assigned to you.'}
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" style={styles.error}>
          <AlertCircle size={16} />
          <span>{error}</span>
          {onRetry && (
            <button type="button" onClick={onRetry} style={styles.retryButton}>Try again</button>
          )}
        </div>
      )}

      {loading && <p role="status" style={styles.status}>Loading follow-up inbox...</p>}

      {!loading && !error && sorted.length === 0 && (
        <p style={styles.empty}>No follow-up plans have been created yet.</p>
      )}

      {!loading && sorted.length > 0 && (
        <div style={styles.list}>
          {sorted.map((reminder) => {
            const statusMeta = getFollowUpStatusMeta(reminder.status);
            const appointmentId = getFollowUpAppointmentId(reminder);
            const needsAttention = Number(reminder.unreadForDoctor || 0) > 0 ||
              reminder.status === 'responded';
            const hasConversation = ['delivered', 'responded'].includes(reminder.status);
            return (
              <article
                key={reminder._id}
                style={{ ...styles.card, ...(needsAttention ? styles.attentionCard : {}) }}
              >
                <div style={styles.cardHeader}>
                  <div>
                    <h3 style={styles.cardTitle}>{reminder.patient?.name || 'Patient'}</h3>
                    <p style={styles.meta}>
                      Due {formatFollowUpDateTime(reminder.dueAt)}
                      {reminder.appointment?.date ? ` - Appointment ${reminder.appointment.date}` : ''}
                    </p>
                  </div>
                  <div style={styles.badges}>
                    {Number(reminder.unreadForDoctor || 0) > 0 && (
                      <span style={styles.unreadBadge}>
                        {reminder.unreadForDoctor} new
                      </span>
                    )}
                    <span style={{ ...styles.badge, ...(TONE_STYLES[statusMeta.tone] || {}) }}>
                      {statusMeta.doctorLabel}
                    </span>
                  </div>
                </div>

                {reminder.lastMessageText && (
                  <p style={styles.latestMessage}>
                    <MessageSquare size={14} />
                    <strong>{reminder.lastMessageBy === 'doctor' ? 'You' : 'Patient'}:</strong>
                    {' '}{reminder.lastMessageText}
                  </p>
                )}

                {hasConversation && openReminderId === reminder._id && (
                  <FollowUpConversation
                    reminder={reminder}
                    role="doctor"
                    onSent={notifyFollowUpsChanged}
                  />
                )}

                <div style={styles.actions}>
                  {hasConversation && (
                    <button
                      type="button"
                      onClick={() => setOpenReminderId(
                        openReminderId === reminder._id ? null : reminder._id
                      )}
                      style={styles.replyButton}
                    >
                      <MessageSquare size={15} />
                      {openReminderId === reminder._id ? 'Hide conversation' : 'View and reply'}
                    </button>
                  )}
                  {appointmentId ? (
                    <Link to={`/consultation/details/${appointmentId}`} style={styles.link}>
                      Manage follow-up
                    </Link>
                  ) : (
                    <span style={styles.meta}>Consultation details unavailable</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

const styles = {
  container: { backgroundColor: 'var(--white)', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', marginBottom: '24px' },
  heading: { display: 'flex', justifyContent: 'space-between', gap: '16px', marginBottom: '16px' },
  title: { margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--dark)', fontSize: '1.25rem' },
  subtitle: { margin: '6px 0 0', color: '#6B7280', fontSize: '0.875rem' },
  status: { color: '#6B7280' },
  empty: { color: '#6B7280', margin: 0 },
  error: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', color: 'var(--danger)', backgroundColor: '#FEE2E2', padding: '12px', borderRadius: '8px' },
  retryButton: { marginLeft: 'auto', border: '1px solid var(--danger)', background: 'transparent', color: 'var(--danger)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', fontWeight: 600 },
  list: { display: 'grid', gap: '12px' },
  card: { border: '1px solid #E5E7EB', borderRadius: '10px', padding: '14px', backgroundColor: '#F9FAFB' },
  attentionCard: { borderColor: '#A7F3D0', backgroundColor: '#F0FDF4' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' },
  cardTitle: { margin: 0, fontSize: '1rem', color: 'var(--dark)' },
  meta: { margin: '4px 0 0', color: '#6B7280', fontSize: '0.8rem' },
  badges: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '6px' },
  unreadBadge: { padding: '4px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, whiteSpace: 'nowrap', backgroundColor: '#FEF3C7', color: '#92400E' },
  badge: { padding: '4px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, whiteSpace: 'nowrap' },
  latestMessage: { display: 'flex', alignItems: 'flex-start', gap: '6px', margin: '10px 0 0', padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--white)', border: '1px solid #E5E7EB', color: '#374151', fontSize: '0.85rem', lineHeight: 1.45 },
  actions: { marginTop: '10px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' },
  replyButton: { display: 'inline-flex', alignItems: 'center', gap: '5px', border: '1px solid var(--primary)', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', borderRadius: '6px', padding: '5px 9px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 },
  link: { color: 'var(--primary)', fontWeight: 600, fontSize: '0.875rem', textDecoration: 'none' },
};

export default DoctorFollowUpInbox;
