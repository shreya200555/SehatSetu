import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const toggleMenu = () => {
    setIsOpen(!isOpen);
  };

  return (
    <nav style={{
      position: 'sticky',
      top: 0,
      backgroundColor: 'var(--white)',
      borderBottom: '1px solid var(--border)',
      zIndex: 100,
      padding: '16px 0'
    }}>
      <div className="container flex-between">
        <Link to="/" className="logo-container" style={{ color: 'var(--text)' }}>
          <Activity color="var(--primary)" size={32} />
          <span className="logo-text" style={{ fontSize: '1.5rem', marginLeft: '8px' }}>SehatSetu</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-4" style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <a href="#how-it-works" style={{ fontWeight: 500 }}>How it works</a>
          <a href="#our-approach" style={{ fontWeight: 500 }}>Our approach</a>
          <a href="#security" style={{ fontWeight: 500 }}>Security</a>
          
          <div style={{ display: 'flex', gap: '1rem', marginLeft: '1rem' }}>
            {user ? (
              <Link to={`/${user.role}/dashboard`} className="btn btn-primary">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline">Sign In</Link>
                <Link to="/register" className="btn btn-primary">Get Started</Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile menu button */}
        <button className="mobile-only" onClick={toggleMenu} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          {isOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {/* Mobile Nav */}
      {isOpen && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          backgroundColor: 'var(--white)',
          padding: '1rem',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          boxShadow: 'var(--shadow)'
        }}>
          <a href="#how-it-works" onClick={toggleMenu}>How it works</a>
          <a href="#our-approach" onClick={toggleMenu}>Our approach</a>
          <a href="#security" onClick={toggleMenu}>Security</a>
          <hr style={{ borderColor: 'var(--border)' }} />
          {user ? (
            <Link to={`/${user.role}/dashboard`} className="btn btn-primary w-full" style={{ justifyContent: 'center' }} onClick={toggleMenu}>
              Dashboard
            </Link>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <Link to="/login" className="btn btn-outline w-full" style={{ justifyContent: 'center' }} onClick={toggleMenu}>Sign In</Link>
              <Link to="/register" className="btn btn-primary w-full" style={{ justifyContent: 'center' }} onClick={toggleMenu}>Get Started</Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
