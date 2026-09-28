import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { Users, UserPlus, Calendar, CheckSquare, Clock, CheckCircle } from 'lucide-react';
import { formatDate, formatTime } from '../../utils/formatters';

const AdminDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const [statsRes, activityRes] = await Promise.all([
          api.get('/admin/stats'),
          api.get('/admin/activity')
        ]);
        setStats(statsRes.data);
        setRecentActivity(activityRes.data);
      } catch (err) {
        console.error('Failed to load admin data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAdminData();
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ color: 'var(--dark)', marginBottom: '8px' }}>Admin Dashboard</h1>
      <p style={{ color: '#6B7280', marginBottom: '32px' }}>Welcome, {user?.name}</p>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <StatCard icon={<Users />} title="Total Patients" value={stats?.totalPatients || 0} color="var(--primary)" />
        <StatCard icon={<UserPlus />} title="Total Doctors" value={stats?.totalDoctors || 0} color="var(--info)" />
        <StatCard icon={<Calendar />} title="Total Appointments" value={stats?.totalAppointments || 0} color="#8B5CF6" />
        <StatCard icon={<CheckSquare />} title="Completed Consultations" value={stats?.completedConsultations || 0} color="var(--success)" />
        <StatCard icon={<Clock />} title="Pending Appointments" value={stats?.pendingAppointments || 0} color="var(--warning)" />
        <StatCard icon={<CheckCircle />} title="Confirmed Appointments" value={stats?.confirmedAppointments || 0} color="#06B6D4" />
      </div>

      {/* Recent Activity */}
      <div style={{ backgroundColor: 'var(--white)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '20px', color: 'var(--dark)' }}>Recent Appointments Activity</h2>
        
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #E5E7EB', color: '#6B7280' }}>
                <th style={{ padding: '12px 16px' }}>Patient</th>
                <th style={{ padding: '12px 16px' }}>Doctor</th>
                <th style={{ padding: '12px 16px' }}>Date & Time</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentActivity.length === 0 ? (
                <tr><td colSpan="4" style={{ padding: '20px', textAlign: 'center', color: '#6B7280' }}>No recent activity.</td></tr>
              ) : (
                recentActivity.map((activity, index) => (
                  <tr key={index} style={{ borderBottom: '1px solid #E5E7EB' }}>
                    <td style={{ padding: '12px 16px', fontWeight: '500' }}>{activity.patient?.name || 'Unknown'}</td>
                    <td style={{ padding: '12px 16px' }}>Dr. {activity.doctor?.name || 'Unknown'}</td>
                    <td style={{ padding: '12px 16px' }}>{formatDate(activity.date)} {formatTime(activity.time)}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ 
                        padding: '4px 8px', 
                        borderRadius: '999px', 
                        fontSize: '0.75rem', 
                        fontWeight: '600',
                        backgroundColor: activity.status === 'completed' ? '#D1FAE5' : activity.status === 'cancelled' ? '#FEE2E2' : '#FEF3C7',
                        color: activity.status === 'completed' ? 'var(--success)' : activity.status === 'cancelled' ? 'var(--danger)' : 'var(--warning)',
                        textTransform: 'capitalize'
                      }}>
                        {activity.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, title, value, color }) => (
  <div style={{ backgroundColor: 'var(--white)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '16px' }}>
    <div style={{ color, backgroundColor: `${color}15`, padding: '16px', borderRadius: '12px' }}>
      {React.cloneElement(icon, { size: 28 })}
    </div>
    <div>
      <p style={{ margin: 0, color: '#6B7280', fontSize: '0.875rem', fontWeight: '500' }}>{title}</p>
      <h3 style={{ margin: '4px 0 0 0', color: 'var(--dark)', fontSize: '1.75rem' }}>{value}</h3>
    </div>
  </div>
);

export default AdminDashboard;
