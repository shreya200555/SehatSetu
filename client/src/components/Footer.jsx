import React from 'react';
import { Activity } from 'lucide-react';

const Footer = () => {
  return (
    <footer style={{ backgroundColor: 'var(--dark)', color: 'var(--white)', paddingTop: '4rem', paddingBottom: '2rem' }}>
      <div className="container">
        <div className="grid-4 mb-4" style={{ gap: '2rem' }}>
          <div>
            <div className="logo-container mb-2" style={{ color: 'var(--white)' }}>
              <Activity color="var(--primary)" size={28} />
              <span className="logo-text" style={{ fontSize: '1.5rem' }}>SehatSetu</span>
            </div>
            <p style={{ color: 'var(--gray-400)', fontSize: '0.9rem' }}>
              Bridging the healthcare gap for rural communities through accessible telehealth solutions.
            </p>
          </div>
          
          <div>
            <h4 style={{ color: 'var(--white)', marginBottom: '1rem' }}>Platform</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <li><a href="#" style={{ color: 'var(--gray-400)' }}>Find Doctors</a></li>
              <li><a href="#" style={{ color: 'var(--gray-400)' }}>Book Appointment</a></li>
              <li><a href="#" style={{ color: 'var(--gray-400)' }}>Consultations</a></li>
            </ul>
          </div>
          
          <div>
            <h4 style={{ color: 'var(--white)', marginBottom: '1rem' }}>Resources</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <li><a href="#how-it-works" style={{ color: 'var(--gray-400)' }}>How it Works</a></li>
              <li><a href="#security" style={{ color: 'var(--gray-400)' }}>Security</a></li>
              <li><a href="#" style={{ color: 'var(--gray-400)' }}>Rural Connectivity</a></li>
            </ul>
          </div>
          
          <div>
            <h4 style={{ color: 'var(--white)', marginBottom: '1rem' }}>Legal & Contact</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <li><a href="#" style={{ color: 'var(--gray-400)' }}>Privacy Policy</a></li>
              <li><a href="#" style={{ color: 'var(--gray-400)' }}>Terms of Service</a></li>
              <li><a href="mailto:contact@sehatsetu.org" style={{ color: 'var(--gray-400)' }}>contact@sehatsetu.org</a></li>
              <li style={{ marginTop: '0.5rem' }}>
                <span className="badge badge-info" style={{ backgroundColor: 'rgba(37, 99, 235, 0.2)' }}>SDG 3 Initiative</span>
              </li>
            </ul>
          </div>
        </div>
        
        <div style={{ borderTop: '1px solid var(--gray-700)', paddingTop: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <p style={{ margin: 0, color: 'var(--gray-500)', fontSize: '0.85rem' }}>
            &copy; {new Date().getFullYear()} SehatSetu. All rights reserved. | Built for SDG 3
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
