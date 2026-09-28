import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Heart, Shield, Video, Calendar, MapPin, 
  Users, ChevronRight, Activity, ArrowRight,
  Stethoscope, Globe, Lock, Wifi, WifiOff,
  Cloud, Smartphone, Database, CheckCircle
} from 'lucide-react';

const Landing = () => {
  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', color: '#111827', overflowX: 'hidden' }}>
      <style>{`
        .btn-primary {
          background-color: #0B6E69;
          color: #FFFFFF;
          padding: 12px 24px;
          border-radius: 8px;
          text-decoration: none;
          font-weight: 500;
          display: inline-flex;
          align-items: center;
          transition: background-color 0.2s;
          border: none;
          cursor: pointer;
        }
        .btn-primary:hover { background-color: #0E8A83; }
        
        .btn-secondary {
          background-color: #FFFFFF;
          color: #0B6E69;
          padding: 12px 24px;
          border-radius: 8px;
          text-decoration: none;
          font-weight: 500;
          display: inline-flex;
          align-items: center;
          border: 1px solid #0B6E69;
          transition: all 0.2s;
          cursor: pointer;
        }
        .btn-secondary:hover { background-color: #DFF4EF; }
        
        .section-padding { padding: 80px 20px; }
        .container { max-width: 1200px; margin: 0 auto; }
        
        .card {
          background: #FFFFFF;
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          transition: transform 0.2s, box-shadow 0.2s;
          border: 1px solid #E5E7EB;
        }
        .card:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }

        .grid-2 { display: grid; grid-template-columns: 1fr; gap: 32px; }
        .grid-3 { display: grid; grid-template-columns: 1fr; gap: 32px; }
        .grid-4 { display: grid; grid-template-columns: 1fr; gap: 24px; }
        
        @media (min-width: 768px) {
          .grid-2 { grid-template-columns: repeat(2, 1fr); }
          .grid-3 { grid-template-columns: repeat(3, 1fr); }
          .grid-4 { grid-template-columns: repeat(2, 1fr); }
        }
        @media (min-width: 1024px) {
          .grid-4 { grid-template-columns: repeat(4, 1fr); }
        }

        .icon-container {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          background-color: #DFF4EF;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #0B6E69;
          margin-bottom: 16px;
        }
      `}</style>

      {/* Navbar (Simplified for Landing) */}
      <header style={{ padding: '20px', background: '#FFFFFF', borderBottom: '1px solid #E5E7EB', position: 'sticky', top: 0, zIndex: 100 }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0B6E69', fontWeight: 'bold', fontSize: '24px' }}>
            <Heart size={28} fill="#0B6E69" />
            SehatSetu
          </div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <Link to="/login" className="btn-secondary" style={{ padding: '8px 16px' }}>Sign In</Link>
            <Link to="/register" className="btn-primary" style={{ padding: '8px 16px' }}>Get Started</Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="section-padding" style={{ background: 'linear-gradient(135deg, #F7FAF9 0%, #DFF4EF 100%)', minHeight: '80vh', display: 'flex', alignItems: 'center' }}>
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '48px', fontWeight: '800', lineHeight: 1.2, marginBottom: '24px', color: '#111827' }}>
              Healthcare, <span style={{ color: '#0B6E69' }}>closer to home.</span>
            </h1>
            <p style={{ fontSize: '18px', color: '#6B7280', marginBottom: '32px', lineHeight: 1.6 }}>
              An affordable telehealth platform designed to connect rural communities with healthcare professionals through secure online consultations.
            </p>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <Link to="/register" className="btn-primary">
                Get Started <ArrowRight size={20} style={{ marginLeft: '8px' }} />
              </Link>
              <a href="#how-it-works" className="btn-secondary">
                How it works
              </a>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            {/* Abstract Illustration */}
            <div style={{ position: 'relative', width: '100%', maxWidth: '400px', aspectRatio: '1/1' }}>
              <div style={{ position: 'absolute', top: '10%', left: '10%', width: '80%', height: '80%', background: '#0B6E69', borderRadius: '50%', opacity: 0.1 }}></div>
              <div style={{ position: 'absolute', top: '20%', left: '20%', width: '60%', height: '60%', background: '#0B6E69', borderRadius: '50%', opacity: 0.2 }}></div>
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: '#FFFFFF', padding: '32px', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                <Stethoscope size={64} color="#0B6E69" />
              </div>
              <div style={{ position: 'absolute', top: '20%', right: '10%', background: '#FFFFFF', padding: '16px', borderRadius: '16px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
                <Video size={32} color="#0E8A83" />
              </div>
              <div style={{ position: 'absolute', bottom: '20%', left: '10%', background: '#FFFFFF', padding: '16px', borderRadius: '16px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
                <Activity size={32} color="#0E8A83" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEM SECTION */}
      <section id="problem" className="section-padding" style={{ background: '#FFFFFF' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '16px' }}>The Healthcare Gap</h2>
            <p style={{ fontSize: '18px', color: '#6B7280', maxWidth: '600px', margin: '0 auto' }}>
              Millions of people in rural India face significant barriers to accessing quality healthcare.
            </p>
          </div>
          <div className="grid-4">
            <div className="card" style={{ textAlign: 'center' }}>
              <div className="icon-container" style={{ margin: '0 auto 16px auto', background: '#FEE2E2', color: '#DC2626' }}>
                <Users size={24} />
              </div>
              <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>70%</h3>
              <p style={{ color: '#6B7280', fontSize: '14px' }}>of India's population lives in rural areas</p>
            </div>
            <div className="card" style={{ textAlign: 'center' }}>
              <div className="icon-container" style={{ margin: '0 auto 16px auto', background: '#FEF3C7', color: '#D97706' }}>
                <Stethoscope size={24} />
              </div>
              <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>Limited</h3>
              <p style={{ color: '#6B7280', fontSize: '14px' }}>access to medical specialists</p>
            </div>
            <div className="card" style={{ textAlign: 'center' }}>
              <div className="icon-container" style={{ margin: '0 auto 16px auto', background: '#E0E7FF', color: '#4F46E5' }}>
                <MapPin size={24} />
              </div>
              <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>Long</h3>
              <p style={{ color: '#6B7280', fontSize: '14px' }}>travel distances to healthcare facilities</p>
            </div>
            <div className="card" style={{ textAlign: 'center' }}>
              <div className="icon-container" style={{ margin: '0 auto 16px auto', background: '#D1FAE5', color: '#059669' }}>
                <Activity size={24} />
              </div>
              <h3 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>High</h3>
              <p style={{ color: '#6B7280', fontSize: '14px' }}>transportation costs for simple visits</p>
            </div>
          </div>
        </div>
      </section>

      {/* SOLUTION SECTION */}
      <section className="section-padding" style={{ background: '#F7FAF9' }}>
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '24px' }}>Our Solution</h2>
            <p style={{ fontSize: '18px', color: '#6B7280', marginBottom: '32px', lineHeight: 1.6 }}>
              SehatSetu bridges the urban-rural healthcare divide by bringing expert medical consultation directly to patients' homes through their smartphones.
            </p>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {[
                { icon: <Video size={20} />, text: 'Connect with doctors remotely via video or audio' },
                { icon: <Activity size={20} />, text: 'Affordable, transparent consultation fees' },
                { icon: <Database size={20} />, text: 'Secure digital prescriptions and health records' },
                { icon: <Wifi size={20} />, text: 'Optimized for low-bandwidth cellular networks' },
              ].map((item, index) => (
                <li key={index} style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '16px' }}>
                  <div style={{ background: '#DFF4EF', color: '#0B6E69', padding: '8px', borderRadius: '50%' }}>
                    {item.icon}
                  </div>
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: '100%', maxWidth: '400px', background: '#FFFFFF', borderRadius: '24px', padding: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
              <div style={{ width: '100%', height: '240px', background: '#E5E7EB', borderRadius: '12px', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Video size={48} color="#9CA3AF" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '24px', background: '#0B6E69', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF' }}>
                  <Stethoscope size={24} />
                </div>
                <div>
                  <div style={{ fontWeight: 'bold' }}>Dr. Sharma</div>
                  <div style={{ fontSize: '14px', color: '#6B7280' }}>General Physician</div>
                </div>
                <div style={{ marginLeft: 'auto', background: '#10B981', color: '#FFF', padding: '4px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}>
                  04:32
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section id="how-it-works" className="section-padding" style={{ background: '#FFFFFF' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '16px' }}>How It Works</h2>
            <p style={{ fontSize: '18px', color: '#6B7280', maxWidth: '600px', margin: '0 auto' }}>
              Getting medical help should be simple. We've streamlined the process to three easy steps.
            </p>
          </div>
          <div className="grid-3">
            {[
              { icon: <Users size={32} />, title: '1. Find a Doctor', desc: 'Browse available specialists based on your symptoms and check their availability.' },
              { icon: <Calendar size={32} />, title: '2. Book Appointment', desc: 'Choose a convenient date and time for your consultation and confirm the booking.' },
              { icon: <Video size={32} />, title: '3. Start Consultation', desc: 'Join the secure video or audio call at the scheduled time from your device.' },
            ].map((step, index) => (
              <div key={index} style={{ textAlign: 'center', padding: '24px' }}>
                <div className="icon-container" style={{ width: '80px', height: '80px', borderRadius: '40px', margin: '0 auto 24px auto' }}>
                  {step.icon}
                </div>
                <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '12px' }}>{step.title}</h3>
                <p style={{ color: '#6B7280', lineHeight: 1.6 }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* KEY FEATURES SECTION */}
      <section className="section-padding" style={{ background: '#F7FAF9' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '16px' }}>Key Features</h2>
          </div>
          <div className="grid-3">
            {[
              { icon: <Video />, title: 'Video Consultations', desc: 'Real-time, secure WebRTC-based video and audio calls with doctors.' },
              { icon: <Calendar />, title: 'Appointment Management', desc: 'Easy scheduling, rescheduling, and cancellation of appointments.' },
              { icon: <CheckCircle />, title: 'Digital Prescriptions', desc: 'Receive and download valid digital prescriptions immediately after consultation.' },
              { icon: <Database />, title: 'Medical Records', desc: 'Securely store and access your consultation history and health records.' },
              { icon: <Users />, title: 'Doctor Discovery', desc: 'Find the right specialist with detailed profiles and reviews.' },
              { icon: <Shield />, title: 'Secure Platform', desc: 'Your data is protected with enterprise-grade security and encryption.' },
            ].map((feature, index) => (
              <div key={index} className="card">
                <div className="icon-container">{feature.icon}</div>
                <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>{feature.title}</h3>
                <p style={{ color: '#6B7280', fontSize: '14px', lineHeight: 1.5 }}>{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RURAL CONNECTIVITY SECTION */}
      <section className="section-padding" style={{ background: '#FFFFFF' }}>
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <div className="icon-container" style={{ background: '#F3F4F6', color: '#4B5563' }}>
              <WifiOff size={24} />
            </div>
            <h2 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '24px' }}>Built for Rural India</h2>
            <p style={{ fontSize: '18px', color: '#6B7280', marginBottom: '24px', lineHeight: 1.6 }}>
              We understand that high-speed internet isn't always available. SehatSetu is engineered to work reliably even on poor connections.
            </p>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '12px' }}><CheckCircle size={20} color="#0B6E69" /> Network quality monitoring</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '12px' }}><CheckCircle size={20} color="#0B6E69" /> Seamless fallback to audio-priority mode</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '12px' }}><CheckCircle size={20} color="#0B6E69" /> Simple, lightweight user interface</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '12px' }}><CheckCircle size={20} color="#0B6E69" /> Low bandwidth optimization</li>
            </ul>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ position: 'relative', width: '280px', height: '560px', background: '#111827', borderRadius: '40px', padding: '16px', border: '8px solid #374151' }}>
              <div style={{ width: '100%', height: '100%', background: '#F7FAF9', borderRadius: '24px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '16px', background: '#0B6E69', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Wifi size={16} /> <span>Audio Call</span> <Activity size={16} />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center' }}>
                  <div style={{ width: '80px', height: '80px', borderRadius: '40px', background: '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
                    <Stethoscope size={40} color="#9CA3AF" />
                  </div>
                  <h3 style={{ fontSize: '18px', fontWeight: 'bold' }}>Dr. Sharma</h3>
                  <p style={{ color: '#6B7280', fontSize: '14px', marginBottom: '24px' }}>04:32</p>
                  
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '24px', background: '#FEE2E2', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Video size={24} />
                      <div style={{ position: 'absolute', width: '24px', height: '2px', background: '#DC2626', transform: 'rotate(45deg)' }}></div>
                    </div>
                    <div style={{ width: '48px', height: '48px', borderRadius: '24px', background: '#DC2626', color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Smartphone size={24} />
                    </div>
                  </div>
                  <p style={{ marginTop: '32px', fontSize: '12px', color: '#0B6E69', background: '#DFF4EF', padding: '8px 12px', borderRadius: '16px' }}>
                    Low bandwidth detected. Video disabled to ensure clear audio.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECURITY SECTION */}
      <section id="security" className="section-padding" style={{ background: '#111827', color: '#FFFFFF' }}>
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', order: 2 }}>
              <Shield size={200} color="#0B6E69" strokeWidth={1} style={{ opacity: 0.8 }} />
            </div>
            <div style={{ order: 1 }}>
              <h2 style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '24px' }}>Your Health Data is Secure</h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                  <Lock size={24} color="#0E8A83" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <h4 style={{ fontWeight: 'bold', fontSize: '18px', marginBottom: '4px' }}>End-to-End Encrypted Calls</h4>
                    <p style={{ color: '#9CA3AF', fontSize: '14px' }}>All video and audio consultations use standard WebRTC encryption.</p>
                  </div>
                </li>
                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                  <Users size={24} color="#0E8A83" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <h4 style={{ fontWeight: 'bold', fontSize: '18px', marginBottom: '4px' }}>Role-Based Access Control</h4>
                    <p style={{ color: '#9CA3AF', fontSize: '14px' }}>Strict separation of patient, doctor, and admin data.</p>
                  </div>
                </li>
                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                  <Cloud size={24} color="#0E8A83" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <h4 style={{ fontWeight: 'bold', fontSize: '18px', marginBottom: '4px' }}>Protected Records</h4>
                    <p style={{ color: '#9CA3AF', fontSize: '14px' }}>Medical history and prescriptions are securely stored following privacy best practices.</p>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SDG 3 SECTION */}
      <section className="section-padding" style={{ background: '#FFFFFF' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', background: '#F0F9FF', color: '#0369A1', padding: '12px 24px', borderRadius: '32px', marginBottom: '24px' }}>
            <Globe size={24} />
            <span style={{ fontWeight: 'bold' }}>Supporting UN SDG 3</span>
          </div>
          <h2 style={{ fontSize: '32px', fontWeight: 'bold', marginBottom: '16px' }}>Good Health and Well-being</h2>
          <p style={{ fontSize: '18px', color: '#6B7280', maxWidth: '800px', margin: '0 auto' }}>
            SehatSetu directly supports the United Nations Sustainable Development Goal 3 by working to ensure healthy lives and promote well-being for all at all ages, specifically focusing on achieving universal health coverage and access to quality essential health-care services for rural populations.
          </p>
        </div>
      </section>

      {/* CTA SECTION */}
      <section className="section-padding" style={{ background: '#0B6E69', color: '#FFFFFF', textAlign: 'center' }}>
        <div className="container">
          <h2 style={{ fontSize: '40px', fontWeight: 'bold', marginBottom: '16px' }}>Ready to Get Started?</h2>
          <p style={{ fontSize: '18px', opacity: 0.9, maxWidth: '600px', margin: '0 auto 32px auto' }}>
            Join SehatSetu and access quality healthcare from anywhere.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" style={{ background: '#FFFFFF', color: '#0B6E69', padding: '14px 28px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold', fontSize: '16px', transition: 'transform 0.2s' }} onMouseOver={e => e.currentTarget.style.transform = 'scale(1.05)'} onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}>
              Create Free Account
            </Link>
            <Link to="/login" style={{ background: 'transparent', color: '#FFFFFF', border: '2px solid #FFFFFF', padding: '14px 28px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold', fontSize: '16px', transition: 'background 0.2s' }} onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'} onMouseOut={e => e.currentTarget.style.background = 'transparent'}>
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ background: '#111827', color: '#9CA3AF', padding: '40px 20px', borderTop: '1px solid #374151', textAlign: 'center' }}>
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginBottom: '16px', color: '#FFFFFF', fontWeight: 'bold', fontSize: '20px' }}>
            <Heart size={24} fill="#0B6E69" color="#0B6E69" />
            SehatSetu
          </div>
          <p>© {new Date().getFullYear()} SehatSetu. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
