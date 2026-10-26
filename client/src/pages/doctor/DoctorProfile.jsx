import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { normalizeAvailability } from '../../utils/availability';

const profileText = (value, fallback) => {
  const text = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
  return text || fallback;
};

const DoctorProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data } = await api.get('/auth/me');
        setProfile(data.profile || {});
      } catch (err) {
        console.error('Failed to load profile', err);
        setProfile({});
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  if (loading) return <LoadingSpinner />;

  const availability = normalizeAvailability(profile?.availability);

  return (
    <div style={{ padding: '24px', maxWidth: '800px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ color: 'var(--dark)', marginBottom: '24px' }}>My Profile</h1>
      
      <div style={{ backgroundColor: 'var(--white)', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
        <div style={{ backgroundColor: 'var(--primary)', height: '120px' }}></div>
        <div style={{ padding: '24px', position: 'relative' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: '-60px', marginBottom: '24px' }}>
            <div style={{ width: '100px', height: '100px', borderRadius: '50%', backgroundColor: 'white', border: '4px solid white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 'bold', color: 'var(--primary)', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
              {typeof user?.name === 'string' ? user.name.charAt(0) : ''}
            </div>
            <button style={{ padding: '8px 16px', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '500' }}>
              Edit Profile
            </button>
          </div>

          <div style={{ marginBottom: '32px' }}>
            <h2 style={{ margin: '0 0 4px 0', fontSize: '1.5rem', color: 'var(--dark)' }}>Dr. {profileText(user?.name, '')}</h2>
            <p style={{ margin: 0, color: '#6B7280' }}>{profileText(profile?.specialization, 'General Practitioner')} • {profileText(profile?.experience, '0')} years experience</p>
            <p style={{ margin: '4px 0 0 0', color: '#6B7280' }}>{profileText(user?.email, '')}</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <div>
              <h3 style={{ fontSize: '1.125rem', marginBottom: '12px', color: 'var(--dark)' }}>About</h3>
              <p style={{ color: '#4B5563', lineHeight: '1.6' }}>
                {profileText(profile?.about, 'No about information provided.')}
              </p>
            </div>
            
            <div>
              <h3 style={{ fontSize: '1.125rem', marginBottom: '12px', color: 'var(--dark)' }}>Clinic Location</h3>
              <p style={{ color: '#4B5563' }}>
                {profileText(profile?.location, 'Location not specified.')}
              </p>
              
              <h3 style={{ fontSize: '1.125rem', margin: '24px 0 12px 0', color: 'var(--dark)' }}>Availability</h3>
              {availability.hasAvailability ? (
                <>
                  {availability.days.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {availability.days.map(day => (
                        <span key={day} style={{ padding: '4px 12px', backgroundColor: '#F3F4F6', borderRadius: '999px', fontSize: '0.875rem' }}>{day}</span>
                      ))}
                    </div>
                  )}
                  {availability.hours && (
                    <p style={{ margin: availability.days.length > 0 ? '8px 0 0 0' : 0, color: '#4B5563' }}>
                      Working hours: {availability.hours}
                    </p>
                  )}
                </>
              ) : (
                <p style={{ margin: 0, color: '#4B5563' }}>Availability not provided</p>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default DoctorProfile;
