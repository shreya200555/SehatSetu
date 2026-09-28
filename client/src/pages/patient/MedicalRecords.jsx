import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate } from '../../utils/formatters';
import { FileText, Calendar, Pill, AlertCircle } from 'lucide-react';

const MedicalRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        const res = await api.get('/medical-records');
        setRecords(res.data.sort((a, b) => new Date(b.date) - new Date(a.date)));
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load medical records');
      } finally {
        setLoading(false);
      }
    };
    fetchRecords();
  }, []);

  if (loading) return <LoadingSpinner />;
  if (error) return <div style={styles.error}><AlertCircle /> {error}</div>;

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Medical Records</h1>
      
      {records.length === 0 ? (
        <div style={styles.empty}>
          <FileText size={48} color="#D1D5DB" />
          <p>No medical records yet. Your consultation records will appear here.</p>
        </div>
      ) : (
        <div style={styles.timeline}>
          {records.map(record => (
            <div key={record._id} style={styles.recordCard}>
              <div style={styles.cardHeader}>
                <div style={styles.dateBadge}>
                  <Calendar size={16} /> {formatDate(record.date)}
                </div>
                <div style={styles.docInfo}>Consulted by: <strong>Dr. {record.doctor?.name}</strong></div>
              </div>
              
              <div style={styles.content}>
                <div style={styles.section}>
                  <h4 style={styles.sectionTitle}>Diagnosis</h4>
                  <p style={styles.text}>{record.diagnosis}</p>
                </div>
                
                {record.symptoms && (
                  <div style={styles.section}>
                    <h4 style={styles.sectionTitle}>Symptoms</h4>
                    <p style={styles.text}>{record.symptoms}</p>
                  </div>
                )}
                
                {record.prescription && record.prescription.length > 0 && (
                  <div style={styles.section}>
                    <h4 style={styles.sectionTitle}><Pill size={16} style={{marginRight: '4px', verticalAlign: 'text-bottom'}}/> Prescription</h4>
                    <div style={styles.prescriptionList}>
                      {record.prescription.map((med, idx) => (
                        <div key={idx} style={styles.medItem}>
                          <div style={styles.medName}>{med.medicine || med.name}</div>
                          <div style={styles.medDetails}>
                            {med.dosage} • {med.frequency} • {med.duration}
                            {med.instructions && <span style={styles.medInstr}> ({med.instructions})</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {record.notes && (
                  <div style={styles.section}>
                    <h4 style={styles.sectionTitle}>Notes</h4>
                    <p style={styles.text}>{record.notes}</p>
                  </div>
                )}
                
                {record.followUpDate && (
                  <div style={styles.followUp}>
                    <strong>Follow-up recommended on:</strong> {formatDate(record.followUpDate)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { padding: '2rem', maxWidth: '800px', margin: '0 auto' },
  title: { fontSize: '2rem', color: 'var(--primary)', marginBottom: '2rem' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem', color: '#6B7280', textAlign: 'center', backgroundColor: 'var(--white)', borderRadius: '12px', border: '1px dashed #D1D5DB' },
  timeline: { display: 'flex', flexDirection: 'column', gap: '2rem' },
  recordCard: { backgroundColor: 'var(--white)', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #E5E7EB', overflow: 'hidden' },
  cardHeader: { backgroundColor: 'var(--light-accent)', padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E5E7EB' },
  dateBadge: { display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', fontWeight: 'bold' },
  docInfo: { color: '#4B5563', fontSize: '0.875rem' },
  content: { padding: '1.5rem' },
  section: { marginBottom: '1.5rem' },
  sectionTitle: { margin: '0 0 0.5rem 0', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', fontWeight: 'bold' },
  text: { margin: 0, color: '#4B5563', lineHeight: '1.5' },
  prescriptionList: { display: 'grid', gap: '0.75rem' },
  medItem: { backgroundColor: '#F9FAFB', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #F3F4F6' },
  medName: { fontWeight: 'bold', color: 'var(--dark)' },
  medDetails: { fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' },
  medInstr: { fontStyle: 'italic', color: '#9CA3AF' },
  followUp: { backgroundColor: '#FEF3C7', padding: '1rem', borderRadius: '8px', color: 'var(--warning)', fontSize: '0.875rem', marginTop: '1rem' },
  error: { color: 'var(--danger)', padding: '1rem', backgroundColor: '#FEE2E2', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }
};

export default MedicalRecords;
