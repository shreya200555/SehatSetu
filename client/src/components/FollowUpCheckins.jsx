import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle, CalendarClock } from 'lucide-react';
import api from '../services/api';
import { formatFollowUpDateTime } from '../utils/followUpPlan';
import {
  FOLLOW_UPS_CHANGED_EVENT,
  getFollowUpGroups,
  getFollowUpStatusMeta,
  notifyFollowUpsChanged,
} from '../utils/followUpStatus';
import FollowUpConversation from './FollowUpConversation';

const TONE_STYLES = {
  warning: { backgroundColor: '#FEF3C7', color: '#92400E' },
  success: { backgroundColor: '#D1FAE5', color: 'var(--success)' },
  info: { backgroundColor: 'var(--light-accent)', color: 'var(--primary)' },
  muted: { backgroundColor: '#F3F4F6', color: '#4B5563' },
};

const FollowUpCheckins = () => {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sectionRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const { data } = await api.get('/follow-ups/mine');
        if (active) {
          setReminders(data || []);
          setError('');
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || 'Follow-up check-ins could not be loaded.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    const timer = setInterval(load, 60_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener(FOLLOW_UPS_CHANGED_EVENT, load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener(FOLLOW_UPS_CHANGED_EVENT, load);
    };
  }, []);

  useEffect(() => {
    if (location.hash !== '#follow-up-checkins' || loading || reminders.length === 0) return;
    const section = sectionRef.current;
    if (!section) return;
    const frame = requestAnimationFrame(() => {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      section.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, loading, reminders.length]);

  if (loading) return <p role="status" style={styles.status}>Loading follow-up check-ins...</p>;
  if (!reminders.length && !error) return null;

  const groups = getFollowUpGroups(reminders);

  const renderReminder = (reminder) => {
    const statusMeta = getFollowUpStatusMeta(reminder.status);
    return (
      <article key={reminder._id} style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h3 style={styles.cardTitle}>{reminder.note || 'Follow-up check-in'}</h3>
            <p style={styles.meta}>
              Dr. {reminder.doctor?.name || 'your doctor'} - Due {formatFollowUpDateTime(reminder.dueAt)}
            </p>
          </div>
          <span style={{ ...styles.badge, ...(TONE_STYLES[statusMeta.tone] || {}) }}>
            {statusMeta.label}
          </span>
        </div>

        {reminder.status === 'scheduled' ? (
          <p style={styles.waiting}>This check-in will open here when it is due.</p>
        ) : (
          <FollowUpConversation
            reminder={reminder}
            role="patient"
            onSent={notifyFollowUpsChanged}
          />
        )}
      </article>
    );
  };

  return (
    <section
      id="follow-up-checkins"
      ref={sectionRef}
      tabIndex={-1}
      style={styles.container}
      aria-labelledby="follow-up-checkins-title"
    >
      <div style={styles.heading}>
        <div>
          <h2 id="follow-up-checkins-title" style={styles.title}>
            <CalendarClock size={20} /> Follow-up check-ins
          </h2>
          <p style={styles.subtitle}>
            {groups.awaitingResponse.length > 0
              ? `${groups.awaitingResponse.length} check-in${groups.awaitingResponse.length === 1 ? '' : 's'} awaiting your response.`
              : 'Automated in-app check-ins requested by your doctor. These are not a diagnosis.'}
          </p>
        </div>
      </div>

      {error && <p role="alert" style={styles.error}><AlertCircle size={16} /> {error}</p>}

      {groups.awaitingResponse.length > 0 && (
        <div style={styles.group}>
          <h3 style={styles.groupTitle}>Needs your response</h3>
          <div style={styles.list}>{groups.awaitingResponse.map(renderReminder)}</div>
        </div>
      )}

      {groups.upcoming.length > 0 && (
        <div style={styles.group}>
          <h3 style={styles.groupTitle}>Upcoming follow-ups</h3>
          <div style={styles.list}>{groups.upcoming.map(renderReminder)}</div>
        </div>
      )}

      {groups.responded.length > 0 && (
        <div style={styles.group}>
          <h3 style={styles.groupTitle}>Completed check-ins</h3>
          <div style={styles.list}>{groups.responded.map(renderReminder)}</div>
        </div>
      )}
    </section>
  );
};

const styles = {
  container: { margin: '2rem 0', padding: '1.5rem', backgroundColor: 'var(--white)', borderRadius: '12px', border: '1px solid #E5E7EB', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', scrollMarginTop: '16px' },
  heading: { display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' },
  title: { margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--dark)' },
  subtitle: { margin: '0.35rem 0 0', color: '#6B7280', fontSize: '0.875rem' },
  status: { color: '#6B7280', padding: '1rem 0' },
  error: { display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--danger)', backgroundColor: '#FEE2E2', padding: '0.75rem', borderRadius: '8px' },
  group: { marginTop: '1rem' },
  groupTitle: { margin: '0 0 0.75rem', fontSize: '1rem', color: 'var(--dark)' },
  list: { display: 'grid', gap: '1rem' },
  card: { border: '1px solid #F3F4F6', borderRadius: '10px', padding: '1rem', backgroundColor: '#F9FAFB' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' },
  cardTitle: { margin: 0, fontSize: '1rem', color: 'var(--dark)' },
  meta: { margin: '0.25rem 0 0', color: '#6B7280', fontSize: '0.8rem' },
  badge: { padding: '4px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700 },
  note: { margin: '0.75rem 0 0', color: '#374151', lineHeight: 1.5 },
  waiting: { margin: '0.75rem 0 0', color: '#6B7280', fontSize: '0.875rem' },
  responseArea: { marginTop: '0.75rem', display: 'grid', gap: '0.5rem' },
  label: { display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, color: '#374151', fontSize: '0.875rem' },
  textarea: { width: '100%', boxSizing: 'border-box', padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB', fontFamily: 'inherit' },
  button: { justifySelf: 'start', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', padding: '0.6rem 0.9rem', fontWeight: 600, cursor: 'pointer' },
  savedResponse: { margin: '0.75rem 0 0', color: '#374151', backgroundColor: '#ECFDF5', padding: '0.75rem', borderRadius: '8px' },
};

export default FollowUpCheckins;
