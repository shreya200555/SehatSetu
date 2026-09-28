import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import { Search, MapPin, Star, Video, Phone, Filter } from 'lucide-react';

const DoctorDirectory = () => {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [filteredDoctors, setFilteredDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [specializations, setSpecializations] = useState([]);

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const res = await api.get('/doctors');
        setDoctors(res.data);
        setFilteredDoctors(res.data);
        
        // Extract unique specializations
        const specs = [...new Set(res.data.map(d => d.specialization).filter(Boolean))];
        setSpecializations(specs);
      } catch (err) {
        console.error('Failed to fetch doctors', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, []);

  useEffect(() => {
    let result = doctors;
    if (searchTerm) {
      result = result.filter(d => d.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (specialization) {
      result = result.filter(d => d.specialization === specialization);
    }
    setFilteredDoctors(result);
  }, [searchTerm, specialization, doctors]);

  if (loading) return <LoadingSpinner />;

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Find a Doctor</h1>
        <p style={styles.subtitle}>Search and book an appointment with our specialists</p>
      </div>

      <div style={styles.searchSection}>
        <div style={styles.searchBox}>
          <Search color="#9CA3AF" size={20} />
          <input 
            type="text" 
            placeholder="Search by doctor's name..." 
            style={styles.searchInput}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div style={styles.filterBox}>
          <Filter color="#9CA3AF" size={20} />
          <select 
            style={styles.selectInput}
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
          >
            <option value="">All Specializations</option>
            {specializations.map(spec => (
              <option key={spec} value={spec}>{spec}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredDoctors.length === 0 ? (
        <div style={styles.emptyState}>No doctors found matching your criteria.</div>
      ) : (
        <div style={styles.grid}>
          {filteredDoctors.map(doctor => (
            <div key={doctor._id} style={styles.card}>
              <div style={styles.cardAccent}></div>
              <div style={styles.cardContent}>
                <div style={styles.docHeader}>
                  <h3 style={styles.docName}>{doctor.user?.name}</h3>
                  <div style={styles.rating}><Star size={16} color="#FBBF24" fill="#FBBF24"/> 4.8</div>
                </div>
                <p style={styles.spec}>{doctor.specialization}</p>
                
                <div style={styles.docDetails}>
                  <div style={styles.detailRow}><MapPin size={16} color="#6B7280" /> <span>{doctor.location || 'Online'}</span></div>
                  <div style={styles.detailRow}><span>Exp: {doctor.experience} Years</span></div>
                </div>

                <div style={styles.consultTypes}>
                  <span style={styles.badge}><Video size={14}/> Video</span>
                  <span style={styles.badge}><Phone size={14}/> Audio</span>
                </div>
                
                <p style={styles.about}>{doctor.bio?.substring(0, 80)}...</p>

                <button 
                  style={styles.bookBtn}
                  onClick={() => navigate(`/patient/book-appointment/${doctor._id}`)}
                >
                  Book Appointment
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { padding: '2rem', maxWidth: '1200px', margin: '0 auto', color: 'var(--dark)' },
  header: { marginBottom: '2rem', textAlign: 'center' },
  title: { fontSize: '2.5rem', margin: '0 0 0.5rem 0', color: 'var(--primary)' },
  subtitle: { color: '#6B7280', fontSize: '1.1rem' },
  searchSection: { display: 'flex', gap: '1rem', marginBottom: '3rem', flexWrap: 'wrap' },
  searchBox: { flex: 2, display: 'flex', alignItems: 'center', backgroundColor: 'var(--white)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #D1D5DB' },
  searchInput: { border: 'none', outline: 'none', width: '100%', marginLeft: '0.5rem', fontSize: '1rem' },
  filterBox: { flex: 1, display: 'flex', alignItems: 'center', backgroundColor: 'var(--white)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #D1D5DB' },
  selectInput: { border: 'none', outline: 'none', width: '100%', marginLeft: '0.5rem', fontSize: '1rem', backgroundColor: 'transparent' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' },
  card: { backgroundColor: 'var(--white)', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #E5E7EB', position: 'relative' },
  cardAccent: { height: '4px', width: '100%', backgroundColor: 'var(--primary)', position: 'absolute', top: 0, left: 0 },
  cardContent: { padding: '1.5rem', display: 'flex', flexDirection: 'column', height: '100%' },
  docHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  docName: { margin: 0, fontSize: '1.25rem', color: 'var(--dark)' },
  rating: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.875rem', fontWeight: 'bold' },
  spec: { color: 'var(--primary)', fontWeight: '500', margin: '0.25rem 0 1rem 0' },
  docDetails: { display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.875rem', color: '#4B5563' },
  detailRow: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  consultTypes: { display: 'flex', gap: '0.5rem', marginBottom: '1rem' },
  badge: { display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: 'var(--light-accent)', color: 'var(--primary)', padding: '4px 8px', borderRadius: '16px', fontSize: '0.75rem', fontWeight: '600' },
  about: { fontSize: '0.875rem', color: '#6B7280', marginBottom: '1.5rem', flex: 1 },
  bookBtn: { backgroundColor: 'var(--primary)', color: 'white', border: 'none', padding: '0.75rem', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', width: '100%', transition: 'background-color 0.2s' },
  emptyState: { textAlign: 'center', padding: '3rem', color: '#6B7280', fontSize: '1.125rem' }
};

export default DoctorDirectory;
