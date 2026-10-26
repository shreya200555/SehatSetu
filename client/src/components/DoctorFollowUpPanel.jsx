import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle, FlaskConical, Save, XCircle } from 'lucide-react';
import api from '../services/api';
import {
  combineFollowUpDateTime,
  formatFollowUpDateTime,
  suggestFollowUpDate,
  toDateInputValue,
} from '../utils/followUpPlan';
import FollowUpConversation from './FollowUpConversation';

const DoctorFollowUpPanel = ({ consultationId }) => {
  const [reminder, setReminder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [required, setRequired] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(suggestFollowUpDate(3));
  const [followUpTime, setFollowUpTime] = useState('09:00');
  const [note, setNote] = useState('');
  const [intervalDays, setIntervalDays] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSuccess('');
    const load = async () => {
      try {
        const { data } = await api.get(`/follow-ups/consultation/${consultationId}`);
        if (!active) return;
        setReminder(data || null);
        if (data && data.status !== 'cancelled') {
          setRequired(true);
          setFollowUpDate(toDateInputValue(data.dueAt));
          setFollowUpTime(new Date(data.dueAt).toTimeString().slice(0, 5));
          setNote(data.note || '');
          setIntervalDays(data.demo ? 'demo' : data.suggestedIntervalDays || null);
        } else {
          setRequired(false);
          setFollowUpDate(suggestFollowUpDate(3));
          setFollowUpTime('09:00');
          setNote('');
          setIntervalDays(null);
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || 'Follow-up plan could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [consultationId]);

  const isDemo = intervalDays === 'demo';

  const chooseInterval = (days) => {
    setRequired(true);
    setIntervalDays(days);
    setFollowUpDate(suggestFollowUpDate(days));
  };

  const chooseDemo = () => {
    setRequired(true);
    setIntervalDays('demo');
    setFollowUpDate(toDateInputValue(new Date()));
    setFollowUpTime(new Date(Date.now() + 30_000).toTimeString().slice(0, 5));
  };

  const savePlan = async () => {
    if (!required || saving) return;
    const dueDate = isDemo ? new Date(Date.now() + 30_000) : combineFollowUpDateTime(followUpDate, followUpTime);
    if (!dueDate || dueDate.getTime() <= Date.now()) {
      setError('Select a future follow-up date and time.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = isDemo
        ? { demo: true, note }
        : {
          dueAt: dueDate.toISOString(),
          note,
          intervalDays: intervalDays || undefined,
        };
      const { data } = reminder
        ? await api.patch(`/follow-ups/${reminder._id}`, payload)
        : await api.post('/follow-ups', { ...payload, consultationId });
      setReminder(data);
      setRequired(true);
      setSuccess(isDemo
        ? 'Demo follow-up scheduled. The patient will be notified in about 30 seconds.'
        : 'Follow-up plan saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The follow-up plan could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const cancelPlan = async () => {
    if (!reminder || reminder.status === 'cancelled' || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.patch(`/follow-ups/${reminder._id}`, { status: 'cancelled' });
      setReminder(data);
      setRequired(false);
      setSuccess('Follow-up cancelled.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The follow-up could not be cancelled.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p role="status" style={styles.loading}>Loading follow-up plan...</p>;

  return (
    <section style={styles.container} aria-labelledby="doctor-follow-up-title">
      <div style={styles.heading}>
        <div>
          <h2 id="doctor-follow-up-title" style={styles.title}><CalendarClock size={20} /> Follow-up plan</h2>
          <p style={styles.subtitle}>You control whether and when this patient receives an in-app check-in.</p>
        </div>
        {reminder && <span style={styles.status}>{reminder.status}</span>}
      </div>

      {error && <p role="alert" style={styles.error}>{error}</p>}
      {success && <p role="status" style={styles.success}><CheckCircle size={16} /> {success}</p>}

      {reminder && reminder.status !== 'cancelled' && (
        <div style={styles.currentPlan}>
          <p>
            <strong>Due:</strong> {formatFollowUpDateTime(reminder.dueAt)}
            {reminder.demo && <span style={styles.demoInlineBadge}><FlaskConical size={12} /> Demo Mode</span>}
          </p>
        </div>
      )}

      {reminder && ['delivered', 'responded'].includes(reminder.status) && (
        <FollowUpConversation reminder={reminder} role="doctor" />
      )}

      <label style={styles.checkbox}>
        <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />
        <span>Follow-up required</span>
      </label>

      {required && (
        <>
          <div style={styles.intervalRow}>
            <span style={styles.intervalLabel}>Suggested interval:</span>
            {[1, 2, 3, 7].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => chooseInterval(days)}
                style={intervalDays === days ? styles.intervalActive : styles.intervalButton}
              >
                {days} days
              </button>
            ))}
            <button
              type="button"
              onClick={chooseDemo}
              style={intervalDays === 'demo' ? styles.demoActive : styles.demoButton}
            >
              <FlaskConical size={14} /> 30 seconds (Demo Mode)
            </button>
          </div>

          {isDemo && (
            <p style={styles.demoNotice}>
              <FlaskConical size={16} /> Demo Mode: the patient receives this check-in about 30 seconds after saving. This does not replace normal follow-up timings.
            </p>
          )}

          <div style={styles.dateRow}>
            <label style={styles.field}>
              <span>Date</span>
              <input
                type="date"
                min={toDateInputValue(new Date())}
                value={followUpDate}
                disabled={isDemo}
                onChange={(event) => setFollowUpDate(event.target.value)}
                style={styles.input}
              />
            </label>
            <label style={styles.field}>
              <span>Time</span>
              <input
                type="time"
                value={followUpTime}
                disabled={isDemo}
                onChange={(event) => setFollowUpTime(event.target.value)}
                style={styles.input}
              />
            </label>
          </div>

          <label style={styles.field}>
            <span>Note or question for the patient</span>
            <textarea
              rows={3}
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="For example: Please share your blood pressure readings."
              style={styles.textarea}
            />
          </label>
        </>
      )}

      <div style={styles.actions}>
        <button
          type="button"
          onClick={savePlan}
          disabled={!required || saving}
          style={styles.saveButton}
        >
          <Save size={16} /> {saving ? 'Saving...' : 'Save follow-up plan'}
        </button>
        {reminder && reminder.status !== 'cancelled' && (
          <button type="button" onClick={cancelPlan} disabled={saving} style={styles.cancelButton}>
            <XCircle size={16} /> Cancel follow-up
          </button>
        )}
      </div>
    </section>
  );
};

const styles = {
  container: { marginTop: '1.5rem', padding: '1.5rem', backgroundColor: 'var(--white)', borderRadius: '12px', border: '1px solid #E5E7EB', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.08)' },
  heading: { display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', marginBottom: '1rem' },
  title: { margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.25rem', color: 'var(--dark)' },
  subtitle: { margin: '0.35rem 0 0', color: '#6B7280', fontSize: '0.875rem' },
  status: { padding: '4px 8px', borderRadius: '999px', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'capitalize' },
  loading: { color: '#6B7280' },
  error: { color: 'var(--danger)', backgroundColor: '#FEE2E2', padding: '0.75rem', borderRadius: '8px' },
  success: { display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--success)', backgroundColor: '#ECFDF5', padding: '0.75rem', borderRadius: '8px' },
  currentPlan: { backgroundColor: '#F9FAFB', padding: '0.9rem', borderRadius: '8px', color: '#374151', fontSize: '0.9rem', marginBottom: '1rem' },
  response: { backgroundColor: '#ECFDF5', padding: '0.75rem', borderRadius: '8px' },
  checkbox: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: '#374151', marginBottom: '1rem' },
  intervalRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' },
  intervalLabel: { color: '#6B7280', fontSize: '0.875rem' },
  intervalButton: { border: '1px solid #D1D5DB', backgroundColor: 'white', color: '#374151', borderRadius: '6px', padding: '0.4rem 0.7rem', cursor: 'pointer' },
  intervalActive: { border: '1px solid var(--primary)', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', borderRadius: '6px', padding: '0.4rem 0.7rem', cursor: 'pointer', fontWeight: 600 },
  demoButton: { display: 'inline-flex', alignItems: 'center', gap: '0.35rem', border: '1px dashed #D97706', backgroundColor: '#FFFBEB', color: '#92400E', borderRadius: '6px', padding: '0.4rem 0.7rem', cursor: 'pointer' },
  demoActive: { display: 'inline-flex', alignItems: 'center', gap: '0.35rem', border: '1px solid #D97706', backgroundColor: '#FEF3C7', color: '#92400E', borderRadius: '6px', padding: '0.4rem 0.7rem', cursor: 'pointer', fontWeight: 600 },
  demoNotice: { display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0 0 1rem', padding: '0.65rem 0.8rem', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '8px', color: '#92400E', fontSize: '0.85rem' },
  demoInlineBadge: { display: 'inline-flex', alignItems: 'center', gap: '0.2rem', marginLeft: '0.5rem', padding: '2px 7px', backgroundColor: '#FEF3C7', color: '#92400E', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' },
  dateRow: { display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' },
  field: { display: 'grid', gap: '0.35rem', color: '#374151', fontSize: '0.875rem', fontWeight: 600, flex: 1 },
  input: { padding: '0.6rem', borderRadius: '6px', border: '1px solid #D1D5DB', fontFamily: 'inherit' },
  textarea: { padding: '0.6rem', borderRadius: '6px', border: '1px solid #D1D5DB', fontFamily: 'inherit' },
  actions: { display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1rem' },
  saveButton: { display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', padding: '0.7rem 1rem', fontWeight: 600, cursor: 'pointer' },
  cancelButton: { display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: '8px', padding: '0.7rem 1rem', fontWeight: 600, cursor: 'pointer' },
};

export default DoctorFollowUpPanel;
