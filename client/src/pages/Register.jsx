import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Heart, Mail, Lock, User, AlertCircle, Briefcase, Phone, MapPin, Calendar, Loader } from 'lucide-react';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'patient',
    phone: '',
    age: '',
    gender: 'Female',
    location: '',
    specialization: 'General Physician',
    experience: ''
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match');
    }

    if (formData.password.length < 6) {
      return setError('Password must be at least 6 characters long');
    }
    
    setLoading(true);
    
    try {
      const result = await register(formData);
      if (result.success) {
        if (result.role === 'patient') navigate('/patient/dashboard');
        else if (result.role === 'doctor') navigate('/doctor/dashboard');
        else navigate('/');
      } else {
        setError(result.error || 'Failed to create account.');
      }
    } catch (err) {
      setError(err.message || 'Failed to create account.');
    } finally {
      setLoading(false);
    }
  };

  const styles = {
    page: {
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      background: 'linear-gradient(135deg, #F7FAF9 0%, #DFF4EF 100%)',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    },
    card: {
      width: '100%',
      maxWidth: '520px',
      background: '#FFFFFF',
      borderRadius: '16px',
      boxShadow: '0 20px 60px rgba(0,0,0,0.08)',
      overflow: 'hidden',
    },
    cardBody: {
      padding: '36px 32px',
    },
    logoContainer: {
      display: 'flex',
      justifyContent: 'center',
      marginBottom: '20px',
    },
    logoLink: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      color: '#0B6E69',
      fontWeight: '700',
      fontSize: '1.6rem',
      textDecoration: 'none',
    },
    headerSection: {
      textAlign: 'center',
      marginBottom: '24px',
    },
    heading: {
      fontSize: '1.5rem',
      fontWeight: '700',
      color: '#111827',
      margin: '0 0 6px 0',
    },
    subheading: {
      color: '#6B7280',
      margin: 0,
      fontSize: '0.95rem',
    },
    errorBox: {
      marginBottom: '20px',
      padding: '12px 16px',
      background: '#FEF2F2',
      color: '#DC2626',
      borderRadius: '8px',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      fontSize: '0.9rem',
      border: '1px solid #FECACA',
    },
    roleSelector: {
      display: 'flex',
      gap: '12px',
      marginBottom: '24px',
    },
    roleOption: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '12px',
      borderRadius: '8px',
      border: '1px solid #E5E7EB',
      cursor: 'pointer',
      fontWeight: '600',
      fontSize: '0.95rem',
      transition: 'all 0.2s',
      userSelect: 'none',
    },
    roleOptionActive: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '12px',
      borderRadius: '8px',
      border: '2px solid #0B6E69',
      backgroundColor: '#DFF4EF',
      color: '#0B6E69',
      cursor: 'pointer',
      fontWeight: '700',
      fontSize: '0.95rem',
      userSelect: 'none',
    },
    formRow: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '16px',
      marginBottom: '16px',
    },
    formGroup: {
      marginBottom: '16px',
    },
    label: {
      display: 'block',
      fontSize: '0.875rem',
      fontWeight: '500',
      color: '#374151',
      marginBottom: '6px',
    },
    inputWrapper: {
      position: 'relative',
    },
    inputIcon: {
      position: 'absolute',
      top: '50%',
      left: '12px',
      transform: 'translateY(-50%)',
      color: '#9CA3AF',
      pointerEvents: 'none',
    },
    input: {
      width: '100%',
      padding: '10px 12px 10px 40px',
      border: '1px solid #E5E7EB',
      borderRadius: '8px',
      fontSize: '0.95rem',
      outline: 'none',
      boxSizing: 'border-box',
      fontFamily: 'inherit',
    },
    select: {
      width: '100%',
      padding: '10px 12px 10px 40px',
      border: '1px solid #E5E7EB',
      borderRadius: '8px',
      fontSize: '0.95rem',
      outline: 'none',
      boxSizing: 'border-box',
      fontFamily: 'inherit',
      backgroundColor: '#FFFFFF',
    },
    button: {
      width: '100%',
      padding: '12px',
      background: '#0B6E69',
      color: '#FFFFFF',
      border: 'none',
      borderRadius: '8px',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'background 0.2s',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      marginTop: '12px',
      fontFamily: 'inherit',
    },
    linkSection: {
      marginTop: '20px',
      textAlign: 'center',
    },
    linkText: {
      fontSize: '0.9rem',
      color: '#6B7280',
    },
    link: {
      color: '#0B6E69',
      fontWeight: '600',
      textDecoration: 'none',
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.cardBody}>
          <div style={styles.logoContainer}>
            <Link to="/" style={styles.logoLink}>
              <Heart size={28} fill="#0B6E69" />
              SehatSetu
            </Link>
          </div>
          
          <div style={styles.headerSection}>
            <h1 style={styles.heading}>Create your account</h1>
            <p style={styles.subheading}>Join SehatSetu to access remote telehealth</p>
          </div>

          {error && (
            <div style={styles.errorBox}>
              <AlertCircle size={18} style={{ shrink: 0 }} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Role Selection */}
            <div style={styles.roleSelector}>
              <div 
                style={formData.role === 'patient' ? styles.roleOptionActive : styles.roleOption}
                onClick={() => setFormData({ ...formData, role: 'patient' })}
              >
                I'm a Patient
              </div>
              <div 
                style={formData.role === 'doctor' ? styles.roleOptionActive : styles.roleOption}
                onClick={() => setFormData({ ...formData, role: 'doctor' })}
              >
                I'm a Doctor
              </div>
            </div>

            {/* Common Fields */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Full Name *</label>
              <div style={styles.inputWrapper}>
                <div style={styles.inputIcon}><User size={18} /></div>
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  style={styles.input}
                  placeholder={formData.role === 'doctor' ? "Dr. Ananya Rao" : "Priya Sharma"}
                />
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Email Address *</label>
              <div style={styles.inputWrapper}>
                <div style={styles.inputIcon}><Mail size={18} /></div>
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  style={styles.input}
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div style={styles.formRow}>
              <div>
                <label style={styles.label}>Phone Number</label>
                <div style={styles.inputWrapper}>
                  <div style={styles.inputIcon}><Phone size={18} /></div>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    style={styles.input}
                    placeholder="+91-9876543210"
                  />
                </div>
              </div>
              <div>
                <label style={styles.label}>Location / Village</label>
                <div style={styles.inputWrapper}>
                  <div style={styles.inputIcon}><MapPin size={18} /></div>
                  <input
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    style={styles.input}
                    placeholder={formData.role === 'patient' ? "Rampur Village" : "Bengaluru"}
                  />
                </div>
              </div>
            </div>

            {/* Patient Specific Fields */}
            {formData.role === 'patient' && (
              <div style={styles.formRow}>
                <div>
                  <label style={styles.label}>Age</label>
                  <div style={styles.inputWrapper}>
                    <div style={styles.inputIcon}><Calendar size={18} /></div>
                    <input
                      type="number"
                      name="age"
                      min="1"
                      max="120"
                      value={formData.age}
                      onChange={handleChange}
                      style={styles.input}
                      placeholder="32"
                    />
                  </div>
                </div>
                <div>
                  <label style={styles.label}>Gender</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    style={{ ...styles.select, paddingLeft: '12px' }}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            )}

            {/* Doctor Specific Fields */}
            {formData.role === 'doctor' && (
              <div style={styles.formRow}>
                <div>
                  <label style={styles.label}>Specialization *</label>
                  <div style={styles.inputWrapper}>
                    <div style={styles.inputIcon}><Briefcase size={18} /></div>
                    <select
                      name="specialization"
                      required
                      value={formData.specialization}
                      onChange={handleChange}
                      style={styles.select}
                    >
                      <option value="General Physician">General Physician</option>
                      <option value="Cardiologist">Cardiologist</option>
                      <option value="Dermatologist">Dermatologist</option>
                      <option value="Pediatrician">Pediatrician</option>
                      <option value="Orthopedist">Orthopedist</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={styles.label}>Years of Experience *</label>
                  <input
                    type="number"
                    name="experience"
                    required
                    min="0"
                    value={formData.experience}
                    onChange={handleChange}
                    style={{ ...styles.input, paddingLeft: '12px' }}
                    placeholder="e.g. 8"
                  />
                </div>
              </div>
            )}

            {/* Password Fields */}
            <div style={styles.formRow}>
              <div>
                <label style={styles.label}>Password *</label>
                <div style={styles.inputWrapper}>
                  <div style={styles.inputIcon}><Lock size={18} /></div>
                  <input
                    type="password"
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    style={styles.input}
                    placeholder="••••••••"
                    minLength={6}
                  />
                </div>
              </div>
              <div>
                <label style={styles.label}>Confirm Password *</label>
                <div style={styles.inputWrapper}>
                  <div style={styles.inputIcon}><Lock size={18} /></div>
                  <input
                    type="password"
                    name="confirmPassword"
                    required
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    style={styles.input}
                    placeholder="••••••••"
                    minLength={6}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.button,
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? <><Loader size={18} className="spin" /> Creating Account...</> : 'Create Account'}
            </button>
          </form>

          <div style={styles.linkSection}>
            <p style={styles.linkText}>
              Already have an account?{' '}
              <Link to="/login" style={styles.link}>
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
};

export default Register;
