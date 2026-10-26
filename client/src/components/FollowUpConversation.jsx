import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle, MessageSquare, Send } from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';

const CAN_MESSAGE_STATUSES = ['delivered', 'responded'];

function formatMessageTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

const FollowUpConversation = ({ reminder, role, onSent }) => {
  const { socket } = useSocket();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef(null);
  const reminderId = reminder?._id;
  const canMessage = Boolean(reminder && CAN_MESSAGE_STATUSES.includes(reminder.status));

  const load = useCallback(async () => {
    if (!reminderId || !canMessage) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/follow-ups/${reminderId}/messages`);
      setMessages(Array.isArray(data) ? data : []);
      setUnread(0);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The conversation could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [reminderId, canMessage]);

  useEffect(() => {
    setUnread(role === 'doctor'
      ? Number(reminder?.unreadForDoctor || 0)
      : Number(reminder?.unreadForPatient || 0));
    setMessages([]);
    setStatus('');
    load();
  }, [load, role, reminder?.unreadForDoctor, reminder?.unreadForPatient]);

  useEffect(() => {
    if (!socket || !reminderId) return undefined;
    const handleMessage = (payload) => {
      if (String(payload?.reminderId) !== String(reminderId)) return;
      load();
    };
    socket.on('follow-up:message', handleMessage);
    return () => socket.off('follow-up:message', handleMessage);
  }, [socket, reminderId, load]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [messages.length, loading]);

  const send = async () => {
    const value = text.trim();
    if (!value || sending || !canMessage) return;
    setSending(true);
    setError('');
    setStatus('');
    try {
      const { data } = await api.post(`/follow-ups/${reminderId}/messages`, { text: value });
      setMessages((current) => (
        current.some((message) => message._id === data._id) ? current : [...current, data]
      ));
      setText('');
      setStatus(role === 'doctor' ? 'Reply sent to the patient.' : 'Message sent to your doctor.');
      if (onSent) onSent();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  if (!reminder) return null;

  const legacyMessage = messages.length === 0 && reminder.patientResponse?.trim()
    ? {
      _id: `legacy-${reminder._id}`,
      senderRole: 'patient',
      text: reminder.patientResponse,
      createdAt: reminder.respondedAt || reminder.updatedAt,
    }
    : null;
  const visibleMessages = legacyMessage ? [legacyMessage] : messages;

  return (
    <div style={styles.container}>
      <div style={styles.noteBox}>
        <p style={styles.noteLabel}>Doctor's follow-up note</p>
        {reminder.note?.trim() ? (
          <p style={styles.noteText}>{reminder.note}</p>
        ) : (
          <p style={styles.emptyNote}>No follow-up note was provided by the doctor.</p>
        )}
      </div>

      {!canMessage ? (
        <p style={styles.waiting}>
          This conversation will open when the follow-up is due.
        </p>
      ) : (
        <>
          <div style={styles.threadHeader}>
            <p style={styles.threadTitle}>
              <MessageSquare size={16} /> Conversation
              {unread > 0 && (
                <span style={styles.unreadBadge}>{unread} new</span>
              )}
            </p>
            <button type="button" onClick={load} disabled={loading} style={styles.refreshButton}>
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {error && (
            <p role="alert" style={styles.error}>
              <AlertCircle size={15} /> {error}
            </p>
          )}

          <div style={styles.thread} aria-live="polite">
            {!loading && visibleMessages.length === 0 && (
              <p style={styles.emptyThread}>
                No messages yet. Write how you are feeling in your own words.
              </p>
            )}
            {visibleMessages.map((message) => {
              const mine = message.senderRole === role;
              const senderLabel = mine
                ? 'You'
                : message.senderRole === 'doctor'
                  ? 'Doctor'
                  : 'Patient';
              return (
                <div
                  key={message._id}
                  style={{ ...styles.messageRow, justifyContent: mine ? 'flex-end' : 'flex-start' }}
                >
                  <div style={{ ...styles.bubble, ...(mine ? styles.myBubble : styles.theirBubble) }}>
                    <div style={{ ...styles.senderLabel, ...(mine ? styles.mySenderLabel : {}) }}>
                      {senderLabel}
                    </div>
                    <p style={styles.messageText}>{message.text}</p>
                    <div style={{ ...styles.time, ...(mine ? styles.myTime : {}) }}>
                      {formatMessageTime(message.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <div style={styles.composer}>
            <label htmlFor={`follow-up-message-${reminderId}`} style={styles.composerLabel}>
              {role === 'doctor' ? 'Reply to the patient' : 'Write how you are feeling'}
            </label>
            <textarea
              id={`follow-up-message-${reminderId}`}
              rows={3}
              maxLength={2000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={role === 'doctor'
                ? 'Write your reply in your own words...'
                : 'Describe your symptoms or how you are feeling in your own words...'}
              style={styles.textarea}
            />
            <div style={styles.composerActions}>
              {status && (
                <span role="status" style={styles.success}>
                  <CheckCircle size={15} /> {status}
                </span>
              )}
              <button
                type="button"
                onClick={send}
                disabled={!text.trim() || sending}
                style={styles.sendButton}
              >
                <Send size={16} /> {sending ? 'Sending...' : role === 'doctor' ? 'Send Reply' : 'Send'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const styles = {
  container: { display: 'grid', gap: '0.75rem', marginTop: '0.75rem' },
  noteBox: { padding: '0.75rem 0.9rem', backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '8px' },
  noteLabel: { margin: 0, fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#6B7280' },
  noteText: { margin: '0.35rem 0 0', color: '#374151', lineHeight: 1.5 },
  emptyNote: { margin: '0.35rem 0 0', color: '#6B7280', fontStyle: 'italic', fontSize: '0.875rem' },
  waiting: { margin: 0, color: '#6B7280', fontSize: '0.875rem' },
  threadHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' },
  threadTitle: { margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#374151', fontWeight: 700, fontSize: '0.875rem' },
  unreadBadge: { backgroundColor: '#FEF3C7', color: '#92400E', borderRadius: '999px', padding: '2px 7px', fontSize: '0.7rem', fontWeight: 700 },
  refreshButton: { border: '1px solid #D1D5DB', backgroundColor: 'white', color: '#4B5563', borderRadius: '6px', padding: '3px 8px', fontSize: '0.75rem', cursor: 'pointer' },
  error: { display: 'flex', alignItems: 'center', gap: '0.35rem', margin: 0, color: 'var(--danger)', backgroundColor: '#FEE2E2', padding: '0.6rem 0.75rem', borderRadius: '8px', fontSize: '0.85rem' },
  thread: { display: 'grid', gap: '0.6rem', maxHeight: '360px', overflowY: 'auto', padding: '0.5rem 0.25rem', backgroundColor: '#FCFDFD', borderRadius: '8px', border: '1px solid #F3F4F6' },
  emptyThread: { margin: '0.5rem', color: '#6B7280', fontSize: '0.875rem', fontStyle: 'italic' },
  messageRow: { display: 'flex', width: '100%' },
  bubble: { maxWidth: '82%', padding: '0.6rem 0.75rem', borderRadius: '10px', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' },
  myBubble: { backgroundColor: 'var(--primary)', color: 'white', borderBottomRightRadius: '3px' },
  theirBubble: { backgroundColor: 'var(--light-accent)', color: '#374151', borderBottomLeftRadius: '3px' },
  senderLabel: { fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--primary)' },
  mySenderLabel: { color: '#D1FAE5' },
  messageText: { margin: '0.25rem 0 0', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
  time: { marginTop: '0.3rem', fontSize: '0.68rem', color: '#6B7280' },
  myTime: { color: '#D1FAE5' },
  composer: { display: 'grid', gap: '0.4rem' },
  composerLabel: { fontSize: '0.8rem', fontWeight: 600, color: '#374151' },
  textarea: { width: '100%', boxSizing: 'border-box', padding: '0.7rem', borderRadius: '8px', border: '1px solid #D1D5DB', fontFamily: 'inherit' },
  composerActions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem' },
  success: { display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--success)', fontSize: '0.8rem', fontWeight: 600 },
  sendButton: { display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', padding: '0.6rem 0.9rem', fontWeight: 600, cursor: 'pointer' },
};

export default FollowUpConversation;
