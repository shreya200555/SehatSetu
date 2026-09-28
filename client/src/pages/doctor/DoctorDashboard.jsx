import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Link, useNavigate } from 'react-router-dom';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate, formatTime } from '../../utils/formatters';
import { Calendar, Users, Clock, CheckCircle } from 'lucide-react';

const DoctorDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data } = await api.get('/appointments');
        setAppointments(data || []);
      } catch (err) {
        setError('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleStatusUpdate = async (id, status) => {
    try {
      await api.patch(`/appointments/${id}`, { status });
      setAppointments(prev => prev.map(apt => apt._id === id ? { ...apt, status } : apt));
    } catch (err) {
      alert('Failed to update status');
    }
  };

  if (loading) return <LoadingSpinner />;
  if (error) return <div style={{ color: 'var(--danger)', padding: '20px' }}>{error}</div>;

  const today = new Date().toISOString().split('T')[0];
  const todaysAppointments = appointments.filter(apt => apt.date.startsWith(today));
  const pendingCount = appointments.filter(apt => apt.status === 'pending').length;
  const confirmedCount = appointments.filter(apt => apt.status === 'confirmed').length;
  const uniquePatients = new Set(appointments.map(apt => apt.patient?._id)).size;

  const upcomingAppointments = [...appointments]
    .filter(apt => new Date(apt.date) >= new Date() && apt.status !== 'cancelled' && apt.status !== 'completed')
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ color: 'var(--dark)', marginBottom: '24px' }}>Welcome back, Dr. {user?.name || 'Doctor'}</h1>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <StatCard icon={<Calendar />} title="Today's Appointments" value={todaysAppointments.length} color="var(--primary)" />
        <StatCard icon={<Clock />} title="Pending" value={pendingCount} color="var(--warning)" />
        <StatCard icon={<CheckCircle />} title="Confirmed" value={confirmedCount} color="var(--success)" />
        <StatCard icon={<Users />} title="Total Patients" value={uniquePatients} color="var(--info)" />
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'flex', gap: '16px', marginBottom: '32px' }}>
        <QuickActionLink to="/doctor/appointments" title="View Appointments" />
        <QuickActionLink to="/doctor/patients" title="My Patients" />
        <QuickActionLink to="/doctor/profile" title="My Profile" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Today's Appointments */}
        <div style={{ backgroundColor: 'var(--white)', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '16px', color: 'var(--dark)' }}>Today's Appointments</h2>
          {todaysAppointments.length === 0 ? (
            <p style={{ color: '#6B7280' }}>No appointments scheduled for today.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {todaysAppointments.map(apt => (
                <AppointmentItem 
                  key={apt._id} 
                  apt={apt} 
                  onConfirm={() => handleStatusUpdate(apt._id, 'confirmed')}
                  onStart={() => navigate(`/consultation/${apt.roomId || apt._id}`)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Appointments */}
        <div style={{ backgroundColor: 'var(--white)', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '16px', color: 'var(--dark)' }}>Upcoming Appointments</h2>
          {upcomingAppointments.length === 0 ? (
            <p style={{ color: '#6B7280' }}>No upcoming appointments.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {upcomingAppointments.map(apt => (
                <AppointmentItem key={apt._id} apt={apt} simple />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, title, value, color }) => (
  <div style={{ backgroundColor: 'var(--white)', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '16px' }}>
    <div style={{ color, backgroundColor: `${color}15`, padding: '12px', borderRadius: '8px' }}>{icon}</div>
    <div>
      <p style={{ margin: 0, color: '#6B7280', fontSize: '0.875rem' }}>{title}</p>
      <h3 style={{ margin: 0, color: 'var(--dark)', fontSize: '1.5rem' }}>{value}</h3>
    </div>
  </div>
);

const QuickActionLink = ({ to, title }) => (
  <Link to={to} style={{ flex: 1, textAlign: 'center', padding: '12px', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', borderRadius: '8px', textDecoration: 'none', fontWeight: '500' }}>
    {title}
  </Link>
);

const AppointmentItem = ({ apt, onConfirm, onStart, simple }) => (
  <div style={{ border: '1px solid #E5E7EB', padding: '12px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
    <div>
      <h4 style={{ margin: '0 0 4px 0' }}>{apt.patient?.name || 'Unknown Patient'}</h4>
      <p style={{ margin: 0, fontSize: '0.875rem', color: '#6B7280' }}>
        {formatDate(apt.date)} at {formatTime(apt.time)} • {apt.reason}
      </p>
    </div>
    {!simple && (
      <div style={{ display: 'flex', gap: '8px' }}>
        {apt.status === 'pending' && (
          <button onClick={onConfirm} style={{ padding: '6px 12px', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Confirm</button>
        )}
        {apt.status === 'confirmed' && (
          <button onClick={onStart} style={{ padding: '6px 12px', backgroundColor: 'var(--success)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Start Consultation</button>
        )}
      </div>
    )}
    {simple && <span style={{ fontSize: '0.75rem', padding: '4px 8px', borderRadius: '99px', backgroundColor: '#F3F4F6' }}>{apt.status}</span>}
  </div>
);

export default DoctorDashboard;
