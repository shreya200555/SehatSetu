import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatDate } from '../../utils/formatters';

const DoctorPatients = () => {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const { data } = await api.get('/appointments');
        
        // Group appointments by patient
        const patientMap = new Map();
        
        data.forEach(apt => {
          if (!apt.patient) return;
          
          const pId = apt.patient._id;
          if (!patientMap.has(pId)) {
            patientMap.set(pId, {
              ...apt.patient,
              consultationCount: 0,
              lastVisit: apt.date,
              lastStatus: apt.status
            });
          }
          
          const pData = patientMap.get(pId);
          pData.consultationCount += 1;
          if (new Date(apt.date) > new Date(pData.lastVisit)) {
            pData.lastVisit = apt.date;
            pData.lastStatus = apt.status;
          }
        });

        setPatients(Array.from(patientMap.values()));
      } catch (err) {
        console.error('Failed to load patients', err);
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div style={{ padding: '24px', maxWidth: '1000px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ color: 'var(--dark)', marginBottom: '24px' }}>My Patients</h1>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        {patients.length === 0 ? (
          <p style={{ color: '#6B7280' }}>No patients found yet.</p>
        ) : (
          patients.map(patient => (
            <div key={patient._id} style={{ backgroundColor: 'var(--white)', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem', fontWeight: 'bold' }}>
                  {patient.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--dark)' }}>{patient.name}</h3>
                  <p style={{ margin: 0, color: '#6B7280', fontSize: '0.875rem' }}>{patient.email}</p>
                </div>
              </div>
              
              <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.875rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#6B7280' }}>Total Consultations:</span>
                  <span style={{ fontWeight: '500' }}>{patient.consultationCount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#6B7280' }}>Last Visit:</span>
                  <span style={{ fontWeight: '500' }}>{formatDate(patient.lastVisit)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#6B7280' }}>Last Status:</span>
                  <span style={{ fontWeight: '500', textTransform: 'capitalize' }}>{patient.lastStatus}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default DoctorPatients;
