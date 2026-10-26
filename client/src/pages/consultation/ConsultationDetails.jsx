import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import DoctorFollowUpPanel from '../../components/DoctorFollowUpPanel';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/formatters';
import { ArrowLeft, FileText, Calendar, Pill, AlertCircle } from 'lucide-react';

const ConsultationDetails = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [consultation, setConsultation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const dashboardPath = user?.role === 'doctor' ? '/doctor/appointments' : '/patient/appointments';

  useEffect(() => {
    let cancelled = false;

    const fetchConsultation = async () => {
      if (!appointmentId?.trim()) {
        setError('Invalid consultation link.');
        setLoading(false);
        return;
      }

      try {
        const res = await api.get(`/consultations/appointment/${encodeURIComponent(appointmentId.trim())}`);
        if (!cancelled) {
          setConsultation(res.data);
        }
      } catch (err) {
        if (cancelled) return;
        const status = err.response?.status;
        if (status === 404) {
          setError('No consultation notes were found for this appointment.');
        } else if (status === 403) {
          setError('You do not have permission to view these consultation notes.');
        } else {
          setError(err.response?.data?.message || 'Failed to load consultation details.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchConsultation();
    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  if (loading) return <LoadingSpinner />;

  if (error) {
    return (
      <div style={styles.container}>
        <div style={styles.errorBox}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
        <button type="button" onClick={() => navigate(dashboardPath)} style={styles.primaryBtn}>
          <ArrowLeft size={18} /> Back to Appointments
        </button>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <Link to={dashboardPath} style={styles.backLink}>
        <ArrowLeft size={18} /> Back to Appointments
      </Link>

      <h1 style={styles.title}>
        <FileText size={28} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
        Consultation Notes
      </h1>

      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <strong>Patient:</strong> {consultation.patient?.name || '—'}
          </div>
          <div>
            <strong>Doctor:</strong> Dr. {consultation.doctor?.name || '—'}
          </div>
          {consultation.createdAt && (
            <div style={styles.dateRow}>
              <Calendar size={16} /> {formatDate(consultation.createdAt)}
            </div>
          )}
        </div>

        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Diagnosis</h2>
          <p style={styles.text}>{consultation.diagnosis || '—'}</p>
        </div>

        {consultation.symptoms && (
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Symptoms</h2>
            <p style={styles.text}>{consultation.symptoms}</p>
          </div>
        )}

        {consultation.prescription?.length > 0 && (
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>
              <Pill size={18} style={{ marginRight: '6px', verticalAlign: 'text-bottom' }} />
              Prescription
            </h2>
            <div style={styles.prescriptionList}>
              {consultation.prescription.map((med, idx) => (
                <div key={idx} style={styles.medItem}>
                  <div style={styles.medName}>{med.medicine || med.name}</div>
                  <div style={styles.medDetails}>
                    {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' • ')}
                    {med.instructions ? ` (${med.instructions})` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {consultation.notes && (
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Additional Notes</h2>
            <p style={styles.text}>{consultation.notes}</p>
          </div>
        )}

        {consultation.followUpDate && (
          <div style={styles.followUp}>
            <strong>Follow-up recommended:</strong> {formatDate(consultation.followUpDate)}
          </div>
        )}
      </div>

      {user?.role === 'doctor' && consultation._id && (
        <DoctorFollowUpPanel consultationId={consultation._id} />
      )}
    </div>
  );
};

const styles = {
  container: { padding: '2rem', maxWidth: '800px', margin: '0 auto' },
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    color: '#6B7280',
    textDecoration: 'none',
    marginBottom: '1rem',
    fontWeight: 500,
  },
  title: { fontSize: '2rem', color: 'var(--primary)', marginBottom: '1.5rem' },
  card: {
    backgroundColor: 'var(--white)',
    borderRadius: '12px',
    border: '1px solid #E5E7EB',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  cardHeader: {
    backgroundColor: 'var(--light-accent)',
    padding: '1rem 1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
    borderBottom: '1px solid #E5E7EB',
    color: '#374151',
    fontSize: '0.95rem',
  },
  dateRow: { display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--primary)', fontWeight: 600 },
  section: { padding: '1.25rem 1.5rem', borderBottom: '1px solid #F3F4F6' },
  sectionTitle: { margin: '0 0 0.5rem', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#6B7280' },
  text: { margin: 0, color: '#374151', lineHeight: 1.6 },
  prescriptionList: { display: 'grid', gap: '0.75rem' },
  medItem: { backgroundColor: '#F9FAFB', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #F3F4F6' },
  medName: { fontWeight: 700, color: '#111827' },
  medDetails: { fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' },
  followUp: { margin: '1rem 1.5rem 1.5rem', padding: '1rem', backgroundColor: '#FEF3C7', borderRadius: '8px', color: '#92400E' },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    color: 'var(--danger)',
    backgroundColor: '#FEE2E2',
    padding: '1rem',
    borderRadius: '8px',
    marginBottom: '1rem',
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    backgroundColor: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    padding: '0.75rem 1rem',
    cursor: 'pointer',
    fontWeight: 600,
  },
};

export default ConsultationDetails;
