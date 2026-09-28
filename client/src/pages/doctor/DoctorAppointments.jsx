import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Link, useNavigate } from 'react-router-dom';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate, formatTime } from '../../utils/formatters';

const DoctorAppointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const navigate = useNavigate();

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      const { data } = await api.get('/appointments');
      setAppointments(data || []);
    } catch (err) {
      console.error('Failed to load appointments', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      await api.patch(`/appointments/${id}`, { status });
      setAppointments(prev => prev.map(apt => apt._id === id ? { ...apt, status } : apt));
    } catch (err) {
      alert('Failed to update status');
    }
  };

  const tabs = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'];
  const filteredAppointments = filter === 'All' ? appointments : appointments.filter(a => a.status.toLowerCase() === filter.toLowerCase());

  if (loading) return <LoadingSpinner />;

  return (
    <div style={{ padding: '24px', maxWidth: '1000px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ color: 'var(--dark)', marginBottom: '24px' }}>Manage Appointments</h1>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid #E5E7EB', paddingBottom: '12px' }}>
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            style={{
              padding: '8px 16px',
              border: 'none',
              backgroundColor: filter === tab ? 'var(--primary)' : 'transparent',
              color: filter === tab ? 'white' : '#4B5563',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: filter === tab ? '600' : '400'
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {filteredAppointments.length === 0 ? (
          <p style={{ color: '#6B7280', textAlign: 'center', padding: '40px' }}>No appointments found.</p>
        ) : (
          filteredAppointments.map(apt => (
            <div key={apt._id} style={{ backgroundColor: 'var(--white)', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0 }}>{apt.patient?.name || 'Unknown Patient'}</h3>
                  <StatusBadge status={apt.status} />
                </div>
                <p style={{ margin: '0 0 4px 0', color: '#4B5563' }}>{formatDate(apt.date)} at {formatTime(apt.time)}</p>
                <p style={{ margin: 0, color: '#6B7280', fontSize: '0.875rem' }}>Reason: {apt.reason}</p>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                {apt.status === 'pending' && (
                  <>
                    <button onClick={() => handleUpdateStatus(apt._id, 'confirmed')} style={{ padding: '8px 16px', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Confirm</button>
                    <button onClick={() => handleUpdateStatus(apt._id, 'cancelled')} style={{ padding: '8px 16px', backgroundColor: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                  </>
                )}
                {apt.status === 'confirmed' && (
                  <>
                    <button onClick={() => navigate(`/consultation/${apt.roomId || apt._id}`)} style={{ padding: '8px 16px', backgroundColor: 'var(--success)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Start Consultation</button>
                    <button onClick={() => handleUpdateStatus(apt._id, 'cancelled')} style={{ padding: '8px 16px', backgroundColor: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                  </>
                )}
                {apt.status === 'completed' && (
                  <Link to={`/consultation/details/${apt._id}`} style={{ padding: '8px 16px', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', textDecoration: 'none', borderRadius: '6px' }}>View Notes</Link>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const StatusBadge = ({ status }) => {
  const colors = {
    pending: { bg: '#FEF3C7', text: 'var(--warning)' },
    confirmed: { bg: 'var(--light-accent)', text: 'var(--primary)' },
    completed: { bg: '#D1FAE5', text: 'var(--success)' },
    cancelled: { bg: '#FEE2E2', text: 'var(--danger)' }
  };
  const style = colors[status] || { bg: '#F3F4F6', text: '#374151' };
  
  return (
    <span style={{ backgroundColor: style.bg, color: style.text, padding: '4px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '600', textTransform: 'capitalize' }}>
      {status}
    </span>
  );
};

export default DoctorAppointments;
