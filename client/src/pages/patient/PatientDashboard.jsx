import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import FollowUpCheckins from '../../components/FollowUpCheckins';
import { formatDate } from '../../utils/formatters';
import { appointmentRoomId } from '../../utils/consultationSession';

const APPOINTMENT_REFRESH_MS = 10000;
import { 
  Calendar, Clock, User, FileText, Activity, 
  Search, MapPin, ChevronRight, AlertCircle 
} from 'lucide-react';

const PatientDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    const fetchDashboardData = async ({ initial = false } = {}) => {
      if (initial) setLoading(true);
      try {
        const [meRes, apptsRes, recordsRes] = await Promise.all([
          api.get('/auth/me'),
          api.get('/appointments'),
          api.get('/medical-records')
        ]);
        if (!active) return;

        setProfile(meRes.data.profile);
        setAppointments(apptsRes.data);
        setRecords(recordsRes.data);
        setError(null);
      } catch (err) {
        if (active && initial) {
          setError(err.response?.data?.message || 'Failed to load dashboard data');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') fetchDashboardData();
    };

    fetchDashboardData({ initial: true });
    const timer = setInterval(fetchDashboardData, APPOINTMENT_REFRESH_MS);
    window.addEventListener('focus', fetchDashboardData);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', fetchDashboardData);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  if (loading) return <LoadingSpinner />;
  if (error) return <div style={styles.error}><AlertCircle /> {error}</div>;

  const pendingAppointments = appointments.filter(a => ['pending', 'confirmed'].includes(a.status));
  const completedAppointments = appointments.filter(a => a.status === 'completed');
  
  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.welcome}>Welcome back, {user?.name}</h1>
          <p style={styles.date}>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <div style={styles.badge}>Patient ID: {profile?._id?.substring(0, 8).toUpperCase()}</div>
      </header>

      <div style={styles.grid}>
        {/* Profile Card */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Profile Summary</h2>
          <div style={styles.profileDetails}>
            <p><strong>Name:</strong> {user?.name}</p>
            <p><strong>Age/Gender:</strong> {profile?.age || 'N/A'} / {profile?.gender || 'N/A'}</p>
            <p><strong>Blood Group:</strong> {profile?.bloodGroup || 'N/A'}</p>
            <p><strong>Allergies:</strong> {profile?.allergies?.join(', ') || 'None reported'}</p>
            <p><strong>Emergency Contact:</strong> {profile?.emergencyContact?.phone || 'Not set'}</p>
          </div>
        </div>

        {/* Stats */}
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <Calendar size={24} color="var(--primary)" />
            <div style={styles.statValue}>{appointments.length}</div>
            <div style={styles.statLabel}>Total Appts</div>
          </div>
          <div style={styles.statCard}>
            <Clock size={24} color="var(--warning)" />
            <div style={styles.statValue}>{pendingAppointments.length}</div>
            <div style={styles.statLabel}>Upcoming</div>
          </div>
          <div style={styles.statCard}>
            <Activity size={24} color="var(--success)" />
            <div style={styles.statValue}>{completedAppointments.length}</div>
            <div style={styles.statLabel}>Completed</div>
          </div>
          <div style={styles.statCard}>
            <FileText size={24} color="var(--info)" />
            <div style={styles.statValue}>{records.length}</div>
            <div style={styles.statLabel}>Records</div>
          </div>
        </div>
      </div>

      <h2 style={{marginTop: '2rem', marginBottom: '1rem'}}>Quick Actions</h2>
      <div style={styles.actionsGrid}>
        <Link to="/patient/doctors" style={styles.actionCard}>
          <Search size={32} color="var(--primary)" />
          <h3>Find a Doctor</h3>
          <p>Search and book new appointments</p>
        </Link>
        <Link to="/patient/appointments" style={styles.actionCard}>
          <Calendar size={32} color="var(--primary)" />
          <h3>My Appointments</h3>
          <p>View and manage schedule</p>
        </Link>
        <Link to="/patient/records" style={styles.actionCard}>
          <FileText size={32} color="var(--primary)" />
          <h3>Medical Records</h3>
          <p>Access your health history</p>
        </Link>
      </div>

      <FollowUpCheckins />

      <div style={styles.grid}>
        {/* Upcoming Appointments */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <h2 style={styles.cardTitle}>Upcoming Appointments</h2>
            <Link to="/patient/appointments" style={styles.link}>View All <ChevronRight size={16} /></Link>
          </div>
          {pendingAppointments.length === 0 ? (
            <p style={styles.emptyText}>No upcoming appointments.</p>
          ) : (
            pendingAppointments.slice(0, 3).map(appt => (
              <div key={appt._id} style={styles.listItem}>
                <div>
                  <h4 style={{margin: 0}}>{appt.doctor?.name}</h4>
                  <p style={styles.subtext}>{appt.doctorProfile?.specialization} - {formatDate(appt.date)} at {appt.time}</p>
                </div>
                {appt.status === 'confirmed' && (
                  <button onClick={() => navigate(`/consultation/${appointmentRoomId(appt)}`)} style={styles.btnPrimary}>Join</button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Recent Records */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <h2 style={styles.cardTitle}>Recent Records</h2>
            <Link to="/patient/records" style={styles.link}>View All <ChevronRight size={16} /></Link>
          </div>
          {records.length === 0 ? (
            <p style={styles.emptyText}>No medical records yet.</p>
          ) : (
            records.slice(0, 3).map(record => (
              <div key={record._id} style={styles.listItem}>
                <div>
                  <h4 style={{margin: 0}}>{record.doctor?.name}</h4>
                  <p style={styles.subtext}>{formatDate(record.date)} - {record.diagnosis}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: { padding: '2rem', maxWidth: '1200px', margin: '0 auto', color: 'var(--dark)' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' },
  welcome: { margin: 0, fontSize: '2rem', color: 'var(--primary)' },
  date: { margin: 0, color: '#6B7280' },
  badge: { backgroundColor: 'var(--light-accent)', color: 'var(--primary)', padding: '0.5rem 1rem', borderRadius: '20px', fontWeight: 'bold' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' },
  card: { backgroundColor: 'var(--white)', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', border: '1px solid #E5E7EB' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' },
  cardTitle: { margin: '0 0 1rem 0', fontSize: '1.25rem' },
  profileDetails: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  statsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' },
  statCard: { backgroundColor: 'var(--white)', padding: '1.5rem', borderRadius: '12px', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #E5E7EB' },
  statValue: { fontSize: '1.5rem', fontWeight: 'bold', margin: '0.5rem 0' },
  statLabel: { fontSize: '0.875rem', color: '#6B7280' },
  actionsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem', marginBottom: '2rem' },
  actionCard: { backgroundColor: 'var(--white)', padding: '1.5rem', borderRadius: '12px', textDecoration: 'none', color: 'inherit', border: '1px solid #E5E7EB', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', transition: 'transform 0.2s', cursor: 'pointer' },
  link: { color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', fontSize: '0.875rem', fontWeight: '500' },
  listItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 0', borderBottom: '1px solid #F3F4F6' },
  subtext: { margin: '0.25rem 0 0 0', fontSize: '0.875rem', color: '#6B7280' },
  btnPrimary: { backgroundColor: 'var(--primary)', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: '500' },
  emptyText: { color: '#6B7280', fontStyle: 'italic' },
  error: { color: 'var(--danger)', padding: '1rem', backgroundColor: '#FEE2E2', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '2rem' }
};

export default PatientDashboard;
