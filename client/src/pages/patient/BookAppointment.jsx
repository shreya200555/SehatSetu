import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { ArrowLeft, User, MapPin, Calendar, Clock } from 'lucide-react';
import { mapBookingError } from '../../utils/consultationMessages';

const BookAppointment = () => {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  
  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  
  const [formData, setFormData] = useState({
    date: '',
    time: '',
    reason: ''
  });

  // Generate simple time slots (09:00 to 17:00 every 30 mins)
  const timeSlots = [];
  for (let i = 9; i <= 17; i++) {
    timeSlots.push(`${i.toString().padStart(2, '0')}:00`);
    if (i !== 17) timeSlots.push(`${i.toString().padStart(2, '0')}:30`);
  }

  useEffect(() => {
    const fetchDoctor = async () => {
      try {
        const res = await api.get(`/doctors/${doctorId}`);
        setDoctor(res.data);
      } catch (err) {
        setError('Failed to load doctor information.');
      } finally {
        setLoading(false);
      }
    };
    fetchDoctor();
  }, [doctorId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || success) {
      return;
    }

    setError('');

    if (!formData.date) {
      return setError('Please select an appointment date.');
    }

    if (!formData.time) {
      return setError('Please select a time slot.');
    }

    setSubmitting(true);
    try {
      await api.post('/appointments', {
        doctorId: doctor._id,
        date: formData.date,
        time: formData.time,
        reason: formData.reason
      });

      setSuccess(true);
      setTimeout(() => navigate('/patient/appointments'), 2000);
    } catch (err) {
      const status = err.response?.status;
      const message = err.response?.data?.message;
      setError(mapBookingError(status, message));
      setSubmitting(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  if (loading) return <LoadingSpinner />;

  // Get today's date formatted for min date input
  const today = new Date().toISOString().split('T')[0];

  return (
    <div style={styles.container}>
      <Link to="/patient/doctors" style={styles.backLink}>
        <ArrowLeft size={20} /> Back to Directory
      </Link>
      
      <h1 style={styles.title}>Book Appointment</h1>

      {doctor && (
        <div style={styles.docCard}>
          <div style={styles.avatarPlaceholder}><User size={40} color="var(--primary)"/></div>
          <div>
            <h2 style={styles.docName}>Dr. {doctor.user?.name}</h2>
            <p style={styles.docSpec}>{doctor.specialization}</p>
            <div style={styles.docDetails}>
              <span><MapPin size={14}/> {doctor.location || 'Online'}</span>
              <span>Exp: {doctor.experience} years</span>
            </div>
          </div>
        </div>
      )}

      <div style={styles.formCard}>
        {error && <div style={styles.error}>{error}</div>}
        {success && <div style={styles.success}>Appointment booked successfully! Redirecting...</div>}
        
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.formGroup}>
            <label style={styles.label}><Calendar size={16}/> Select Date *</label>
            <input 
              type="date" 
              name="date" 
              min={today}
              value={formData.date} 
              onChange={handleChange} 
              style={styles.input} 
              required 
            />
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}><Clock size={16}/> Select Time *</label>
            <div style={styles.timeGrid}>
              {timeSlots.map(time => (
                <div 
                  key={time} 
                  style={formData.time === time ? styles.timeSlotActive : styles.timeSlot}
                  onClick={() => {
                    if (!submitting && !success) {
                      setFormData({ ...formData, time });
                    }
                  }}
                >
                  {time}
                </div>
              ))}
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Reason for Consultation (Optional)</label>
            <textarea 
              name="reason" 
              value={formData.reason} 
              onChange={handleChange} 
              style={styles.textarea}
              placeholder="Briefly describe your symptoms or reason for visit..."
              rows="3"
            />
          </div>

          <button 
            type="submit" 
            style={submitting ? styles.submitBtnDisabled : styles.submitBtn} 
            disabled={submitting || success}
          >
            {submitting ? 'Booking...' : 'Confirm Booking'}
          </button>
        </form>
      </div>
    </div>
  );
};

const styles = {
  container: { padding: '2rem', maxWidth: '800px', margin: '0 auto' },
  backLink: { display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#6B7280', textDecoration: 'none', marginBottom: '1rem', fontWeight: '500' },
  title: { fontSize: '2rem', color: 'var(--primary)', marginBottom: '2rem' },
  docCard: { display: 'flex', gap: '1.5rem', alignItems: 'center', backgroundColor: 'var(--white)', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #E5E7EB', marginBottom: '2rem' },
  avatarPlaceholder: { width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--light-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  docName: { margin: '0 0 0.25rem 0', fontSize: '1.5rem' },
  docSpec: { margin: '0 0 0.5rem 0', color: 'var(--primary)', fontWeight: '500' },
  docDetails: { display: 'flex', gap: '1rem', fontSize: '0.875rem', color: '#6B7280' },
  formCard: { backgroundColor: 'var(--white)', padding: '2rem', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #E5E7EB' },
  form: { display: 'flex', flexDirection: 'column', gap: '1.5rem' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  label: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'bold', color: '#374151' },
  input: { padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '1rem', outline: 'none' },
  textarea: { padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '1rem', outline: 'none', resize: 'vertical' },
  timeGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '0.75rem' },
  timeSlot: { padding: '0.75rem', textAlign: 'center', border: '1px solid #D1D5DB', borderRadius: '8px', cursor: 'pointer', backgroundColor: '#F9FAFB', transition: 'all 0.2s' },
  timeSlotActive: { padding: '0.75rem', textAlign: 'center', border: '2px solid var(--primary)', borderRadius: '8px', cursor: 'pointer', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', fontWeight: 'bold', transition: 'all 0.2s' },
  submitBtn: { backgroundColor: 'var(--primary)', color: 'white', border: 'none', padding: '1rem', borderRadius: '8px', fontSize: '1.125rem', fontWeight: 'bold', cursor: 'pointer', marginTop: '1rem' },
  submitBtnDisabled: { backgroundColor: '#9CA3AF', color: 'white', border: 'none', padding: '1rem', borderRadius: '8px', fontSize: '1.125rem', fontWeight: 'bold', cursor: 'not-allowed', marginTop: '1rem' },
  error: { color: 'var(--danger)', padding: '1rem', backgroundColor: '#FEE2E2', borderRadius: '8px', marginBottom: '1.5rem' },
  success: { color: 'var(--success)', padding: '1rem', backgroundColor: '#D1FAE5', borderRadius: '8px', marginBottom: '1.5rem' }
};

export default BookAppointment;
