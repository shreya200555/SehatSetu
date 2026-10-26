import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, FlaskConical, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatFollowUpDateTime } from '../utils/followUpPlan';
import { formatDate, formatTime } from '../utils/formatters';
import {
  getFollowUpDoctorName,
  getFollowUpMessagePreview,
  getFollowUpNotificationKind,
  getFollowUpNotificationMessage,
  selectPendingFollowUpNotifications,
} from '../utils/followUpNotification';

const FollowUpNotificationPrompt = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const dismissedRef = useRef(new Set());

  const addNotification = useCallback((reminder) => {
    if (!reminder?._id || dismissedRef.current.has(reminder._id)) return;
    setNotifications((current) => {
      if (current.some((item) => item._id === reminder._id)) return current;
      return [...current, reminder].sort(
        (left, right) => new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime()
      );
    });
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'patient') return undefined;

    let active = true;

    const loadPending = async () => {
      try {
        const { data } = await api.get('/follow-ups/mine');
        if (!active) return;
        const pending = selectPendingFollowUpNotifications(data, [...dismissedRef.current]);
        setNotifications((current) => {
          const merged = new Map(current.map((item) => [item._id, item]));
          pending.forEach((item) => {
            if (!merged.has(item._id)) merged.set(item._id, item);
          });
          return [...merged.values()].sort(
            (left, right) => new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime()
          );
        });
      } catch {
        // The dashboard can still function if the pending check fails.
      }
    };

    const handleDue = (reminder) => {
      if (active) addNotification(reminder);
    };

    const handleMessage = (message) => {
      if (!active) return;
      if (message?.reminderId) dismissedRef.current.delete(String(message.reminderId));
      loadPending();
    };

    loadPending();

    if (socket) {
      socket.on('follow-up:due', handleDue);
      socket.on('follow-up:message', handleMessage);
      socket.on('connect', loadPending);
    }

    return () => {
      active = false;
      if (socket) {
        socket.off('follow-up:due', handleDue);
        socket.off('follow-up:message', handleMessage);
        socket.off('connect', loadPending);
      }
    };
  }, [user, socket, addNotification]);

  const acknowledge = useCallback(async (reminder, redirect) => {
    if (!reminder?._id) return;
    const isMessage = getFollowUpNotificationKind(reminder) === 'message';
    dismissedRef.current.add(reminder._id);
    setNotifications((current) => current.filter((item) => item._id !== reminder._id));
    try {
      await api.post(
        `/follow-ups/${reminder._id}/acknowledge`,
        isMessage ? { markMessagesRead: true } : {}
      );
    } catch {
      // Keep it dismissed locally; the server may retry on the next delivery.
    }
    if (redirect) {
      navigate('/patient/dashboard#follow-up-checkins');
    }
  }, [navigate]);

  const current = notifications[0];

  useEffect(() => {
    if (!current) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        acknowledge(current, false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [current, acknowledge]);

  if (!current) return null;

  const doctorName = getFollowUpDoctorName(current);
  const appointment = current.appointment;
  const isMessage = getFollowUpNotificationKind(current) === 'message';

  return (
    <div style={styles.overlay} role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-up-notification-title"
        style={styles.dialog}
      >
        <div style={styles.header}>
          <div style={styles.iconWrap}>
            <CalendarClock size={24} color="var(--primary)" aria-hidden="true" />
          </div>
          <div style={styles.headerText}>
            <div style={styles.titleRow}>
              <h2 id="follow-up-notification-title" style={styles.title}>
                {isMessage ? 'New Message from Your Doctor' : 'Doctor Follow-Up Reminder'}
              </h2>
              {current.demo && (
                <span style={styles.demoBadge}>
                  <FlaskConical size={13} aria-hidden="true" /> Demo Mode
                </span>
              )}
            </div>
            <p style={styles.lead}>
              {isMessage
                ? `${doctorName} replied to your follow-up conversation.`
                : `${doctorName} has scheduled a follow-up for you.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => acknowledge(current, false)}
            style={styles.closeButton}
            aria-label="Dismiss follow-up notification"
          >
            <X size={18} />
          </button>
        </div>

        <p style={styles.message}>
          {isMessage
            ? getFollowUpMessagePreview(current)
            : getFollowUpNotificationMessage(current)}
        </p>

        <dl style={styles.details}>
          {!isMessage && (
            <div style={styles.detailRow}>
              <dt style={styles.detailLabel}>Follow-up due</dt>
              <dd style={styles.detailValue}>{formatFollowUpDateTime(current.dueAt)}</dd>
            </div>
          )}
          {appointment?.date && (
            <div style={styles.detailRow}>
              <dt style={styles.detailLabel}>Appointment</dt>
              <dd style={styles.detailValue}>
                {formatDate(appointment.date)}
                {appointment.time ? ` at ${formatTime(appointment.time)}` : ''}
              </dd>
            </div>
          )}
        </dl>

        <div style={styles.actions}>
          <button
            type="button"
            onClick={() => acknowledge(current, true)}
            style={styles.primaryButton}
          >
            {isMessage ? 'View Conversation' : 'View Follow-Up'}
          </button>
          <button
            type="button"
            onClick={() => acknowledge(current, false)}
            style={styles.secondaryButton}
          >
            {isMessage ? 'Mark as Read' : 'Dismiss'}
          </button>
        </div>
      </section>
    </div>
  );
};

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
    zIndex: 1000,
  },
  dialog: {
    width: '100%',
    maxWidth: '480px',
    backgroundColor: 'var(--white)',
    borderRadius: '14px',
    border: '1px solid #E5E7EB',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
    padding: '1.5rem',
  },
  header: { display: 'flex', alignItems: 'flex-start', gap: '0.75rem' },
  iconWrap: {
    backgroundColor: 'var(--light-accent)',
    borderRadius: '10px',
    padding: '0.55rem',
    display: 'flex',
    flexShrink: 0,
  },
  headerText: { flex: 1, minWidth: 0 },
  titleRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' },
  title: { margin: 0, fontSize: '1.15rem', color: 'var(--dark)' },
  demoBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    backgroundColor: '#FEF3C7',
    color: '#92400E',
    borderRadius: '999px',
    padding: '3px 8px',
    fontSize: '0.7rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  lead: { margin: '0.35rem 0 0', color: '#4B5563', fontSize: '0.9rem' },
  closeButton: {
    background: 'transparent',
    border: 'none',
    color: '#6B7280',
    cursor: 'pointer',
    padding: '0.2rem',
    borderRadius: '6px',
    display: 'flex',
  },
  message: {
    margin: '1rem 0 0',
    padding: '0.85rem 1rem',
    backgroundColor: '#F9FAFB',
    border: '1px solid #F3F4F6',
    borderRadius: '8px',
    color: '#374151',
    lineHeight: 1.5,
  },
  details: { margin: '0.75rem 0 0', display: 'grid', gap: '0.4rem' },
  detailRow: { display: 'flex', justifyContent: 'space-between', gap: '1rem', fontSize: '0.85rem' },
  detailLabel: { color: '#6B7280' },
  detailValue: { margin: 0, color: 'var(--dark)', fontWeight: 600, textAlign: 'right' },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' },
  primaryButton: {
    backgroundColor: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    padding: '0.65rem 1rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    color: '#4B5563',
    border: '1px solid #D1D5DB',
    borderRadius: '8px',
    padding: '0.65rem 1rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

export default FollowUpNotificationPrompt;
