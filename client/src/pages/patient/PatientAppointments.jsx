import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate } from '../../utils/formatters';
import { appointmentRoomId } from '../../utils/consultationSession';
import { Calendar, Clock, User, AlertCircle, Video } from 'lucide-react';

const APPOINTMENT_REFRESH_MS = 10000;

const PatientAppointments = () => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    let active = true;

    const fetchAppointments = async ({ initial = false } = {}) => {
      if (initial) setLoading(true);
      try {
        const res = await api.get('/appointments');
        if (!active) return;
        setAppointments([...res.data].sort((a, b) => new Date(b.date) - new Date(a.date)));
        setError(null);
      } catch (err) {
        if (active && initial) {
          setError(err.response?.data?.message || 'Failed to load appointments');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') fetchAppointments();
    };

    fetchAppointments({ initial: true });
    const timer = setInterval(fetchAppointments, APPOINTMENT_REFRESH_MS);
    window.addEventListener('focus', fetchAppointments);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', fetchAppointments);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  const handleCancel = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await api.patch(`/appointments/${id}`, { status: 'cancelled' });
      setAppointments(prev => prev.map(a => a._id === id ? { ...a, status: 'cancelled' } : a));
    } catch (err) {
      alert('Failed to cancel appointment');
    }
  };

  const getFilteredAppointments = () => {
    if (filter === 'All') return appointments;
    if (filter === 'Upcoming') return appointments.filter(a => ['pending', 'confirmed'].includes(a.status));
    return appointments.filter(a => a.status === filter.toLowerCase());
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'confirmed': return { bg: '#D1FAE5', text: 'var(--success)' };
      case 'pending': return { bg: '#FEF3C7', text: 'var(--warning)' };
      case 'cancelled': return { bg: '#FEE2E2', text: 'var(--danger)' };
      case 'completed': return { bg: '#DBEAFE', text: 'var(--info)' };
      default: return { bg: '#F3F4F6', text: '#374151' };
    }
  };

  if (loading) return <LoadingSpinner />;
  if (error) return <div style={styles.error}><AlertCircle /> {error}</div>;

  const filtered = getFilteredAppointments();

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>My Appointments</h1>
      
      <div style={styles.tabs}>
        {['All', 'Upcoming', 'Completed', 'Cancelled'].map(tab => (
          <button 
            key={tab} 
            style={filter === tab ? styles.activeTab : styles.tab}
            onClick={() => setFilter(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <div style={styles.list}>
        {filtered.length === 0 ? (
          <div style={styles.empty}>
            <p>No appointments found.</p>
            <Link to="/patient/doctors" style={styles.linkBtn}>Find a Doctor</Link>
          </div>
        ) : (
          filtered.map(appt => {
            const statusStyle = getStatusColor(appt.status);
            return (
              <div key={appt._id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <h3 style={styles.docName}>Dr. {appt.doctor?.name}</h3>
                    <p style={styles.spec}>{appt.doctorProfile?.specialization}</p>
                  </div>
                  <span style={{...styles.badge, backgroundColor: statusStyle.bg, color: statusStyle.text}}>
                    {appt.status.toUpperCase()}
                  </span>
                </div>
                
                <div style={styles.details}>
                  <div style={styles.detailItem}><Calendar size={16}/> {formatDate(appt.date)}</div>
                  <div style={styles.detailItem}><Clock size={16}/> {appt.time}</div>
                </div>
                
                {appt.reason && (
                  <div style={styles.reason}>
                    <strong>Reason:</strong> {appt.reason}
                  </div>
                )}
                
                <div style={styles.actions}>
                  {appt.status === 'confirmed' && (
                    <button style={styles.joinBtn} onClick={() => navigate(`/consultation/${appointmentRoomId(appt)}`)}>
                      <Video size={16} /> Join Consultation
                    </button>
                  )}
                  {appt.status === 'pending' && (
                    <button style={styles.cancelBtn} onClick={() => handleCancel(appt._id)}>
                      Cancel Appointment
                    </button>
                  )}
                  {appt.status === 'completed' && (
                    <Link to="/patient/records" style={styles.viewRecordBtn}>
                      View Record
                    </Link>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const styles = {
  container: { padding: '2rem', maxWidth: '800px', margin: '0 auto' },
  title: { fontSize: '2rem', color: 'var(--primary)', marginBottom: '1.5rem' },
  tabs: { display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid #E5E7EB' },
  tab: { padding: '0.75rem 1.5rem', background: 'none', border: 'none', borderBottom: '2px solid transparent', cursor: 'pointer', fontSize: '1rem', color: '#6B7280' },
  activeTab: { padding: '0.75rem 1.5rem', background: 'none', border: 'none', borderBottom: '2px solid var(--primary)', cursor: 'pointer', fontSize: '1rem', color: 'var(--primary)', fontWeight: 'bold' },
  list: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  card: { backgroundColor: 'var(--white)', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #E5E7EB' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' },
  docName: { margin: 0, fontSize: '1.25rem' },
  spec: { margin: '0.25rem 0 0 0', color: '#6B7280', fontSize: '0.875rem' },
  badge: { padding: '4px 8px', borderRadius: '16px', fontSize: '0.75rem', fontWeight: 'bold' },
  details: { display: 'flex', gap: '1.5rem', marginBottom: '1rem', color: '#4B5563', fontSize: '0.875rem' },
  detailItem: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  reason: { backgroundColor: '#F9FAFB', padding: '0.75rem', borderRadius: '8px', fontSize: '0.875rem', marginBottom: '1rem' },
  actions: { display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' },
  joinBtn: { display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'var(--primary)', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' },
  cancelBtn: { backgroundColor: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)', padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' },
  viewRecordBtn: { textDecoration: 'none', backgroundColor: '#F3F4F6', color: '#374151', padding: '0.5rem 1rem', borderRadius: '6px', fontWeight: '500' },
  empty: { textAlign: 'center', padding: '3rem', color: '#6B7280' },
  linkBtn: { display: 'inline-block', marginTop: '1rem', backgroundColor: 'var(--primary)', color: 'white', padding: '0.75rem 1.5rem', borderRadius: '8px', textDecoration: 'none' },
  error: { color: 'var(--danger)', padding: '1rem', backgroundColor: '#FEE2E2', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }
};

export default PatientAppointments;
