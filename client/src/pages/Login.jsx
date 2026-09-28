import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Heart, Mail, Lock, AlertCircle, Loader } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    const result = await login(email, password);
    if (result.success) {
      if (result.role === 'patient') navigate('/patient/dashboard');
      else if (result.role === 'doctor') navigate('/doctor/dashboard');
      else if (result.role === 'admin') navigate('/admin/dashboard');
      else navigate('/');
    } else {
      setError(result.error || 'Failed to login. Please check your credentials.');
    }
    setLoading(false);
  };

  const handleDemoFill = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('password');
  };

  const demoAccounts = [
    { label: 'Patient (Priya Sharma)', email: 'patient@sehatsetu.demo' },
    { label: 'Doctor 1 (Dr. Ananya Rao - General Physician)', email: 'doctor@sehatsetu.demo' },
    { label: 'Doctor 2 (Dr. Rahul Mehta - Cardiologist)', email: 'rahul@sehatsetu.demo' },
    { label: 'Doctor 3 (Dr. Sneha Iyer - Dermatologist)', email: 'sneha@sehatsetu.demo' },
    { label: 'Admin User', email: 'admin@sehatsetu.demo' },
  ];

  const styles = {
    page: {
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      background: 'linear-gradient(135deg, #F7FAF9 0%, #DFF4EF 100%)',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    },
    card: {
      width: '100%',
      maxWidth: '480px',
      background: '#FFFFFF',
      borderRadius: '16px',
      boxShadow: '0 20px 60px rgba(0,0,0,0.08)',
      overflow: 'hidden',
    },
    cardBody: {
      padding: '40px 36px 32px',
    },
    logoContainer: {
      display: 'flex',
      justifyContent: 'center',
      marginBottom: '24px',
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
      marginBottom: '28px',
    },
    heading: {
      fontSize: '1.5rem',
      fontWeight: '700',
      color: '#111827',
      margin: '0 0 8px 0',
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
    formGroup: {
      marginBottom: '20px',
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
      left: '14px',
      transform: 'translateY(-50%)',
      color: '#9CA3AF',
      pointerEvents: 'none',
    },
    input: {
      width: '100%',
      padding: '12px 14px 12px 44px',
      border: '1px solid #E5E7EB',
      borderRadius: '8px',
      fontSize: '0.95rem',
      outline: 'none',
      boxSizing: 'border-box',
      fontFamily: 'inherit',
    },
    button: {
      width: '100%',
      padding: '12px',
      background: '#0B6E69',
      color: '#FFFFFF',
      border: 'none',
      borderRadius: '8px',
      fontSize: '0.95rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'background 0.2s',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      fontFamily: 'inherit',
      marginTop: '8px',
    },
    linkSection: {
      marginTop: '24px',
      textAlign: 'center',
    },
    linkText: {
      fontSize: '0.9rem',
      color: '#6B7280',
    },
    link: {
      color: '#0B6E69',
      fontWeight: '500',
      textDecoration: 'none',
    },
    demoSection: {
      background: '#F9FAFB',
      padding: '20px 36px 24px',
      borderTop: '1px solid #F3F4F6',
    },
    demoTitle: {
      fontSize: '0.75rem',
      fontWeight: '700',
      color: '#6B7280',
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
      marginBottom: '12px',
      textAlign: 'center',
    },
    demoButton: {
      width: '100%',
      padding: '10px 12px',
      background: '#FFFFFF',
      border: '1px solid #E5E7EB',
      borderRadius: '6px',
      color: '#374151',
      cursor: 'pointer',
      transition: 'all 0.2s',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: '0.825rem',
      marginBottom: '6px',
      fontFamily: 'inherit',
    },
    demoLabel: {
      fontWeight: '600',
    },
    demoCredentials: {
      color: '#6B7280',
      fontSize: '0.75rem',
      fontFamily: 'monospace',
    },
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
            <h1 style={styles.heading}>Welcome back</h1>
            <p style={styles.subheading}>Sign in to your account to continue</p>
          </div>

          {error && (
            <div style={styles.errorBox}>
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Email Address</label>
              <div style={styles.inputWrapper}>
                <div style={styles.inputIcon}>
                  <Mail size={18} />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={styles.input}
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Password</label>
              <div style={styles.inputWrapper}>
                <div style={styles.inputIcon}>
                  <Lock size={18} />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={styles.input}
                  placeholder="••••••••"
                />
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
              {loading ? <><Loader size={18} className="spin" /> Signing in...</> : 'Sign In'}
            </button>
          </form>

          <div style={styles.linkSection}>
            <p style={styles.linkText}>
              Don't have an account?{' '}
              <Link to="/register" style={styles.link}>
                Sign up
              </Link>
            </p>
          </div>
        </div>
        
        {/* Demo Credentials */}
        <div style={styles.demoSection}>
          <div style={styles.demoTitle}>
            Demo Accounts (Click to Autofill)
          </div>
          {demoAccounts.map((acc) => (
            <button 
              key={acc.email}
              type="button"
              onClick={() => handleDemoFill(acc.email)}
              style={styles.demoButton}
              onMouseOver={(e) => { e.currentTarget.style.background = '#F3F4F6'; }}
              onMouseOut={(e) => { e.currentTarget.style.background = '#FFFFFF'; }}
            >
              <span style={styles.demoLabel}>{acc.label}</span>
              <span style={styles.demoCredentials}>{acc.email}</span>
            </button>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default Login;
