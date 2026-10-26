import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Search, 
  Calendar, 
  FileText, 
  Users, 
  User, 
  LogOut, 
  Menu,
  X,
  Activity,
  MessageCircleHeart,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import FollowUpNotificationBell from '../components/FollowUpNotificationBell';

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const getLinks = () => {
    if (!user) return [];
    
    switch (user.role) {
      case 'patient':
        return [
          { to: '/patient/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
          { to: '/patient/doctors', icon: <Search size={20} />, label: 'Find Doctors' },
          { to: '/patient/appointments', icon: <Calendar size={20} />, label: 'Appointments' },
          { to: '/patient/records', icon: <FileText size={20} />, label: 'Medical Records' },
          { to: '/patient/symptom-checker', icon: <MessageCircleHeart size={20} />, label: 'Symptom Checker' },
        ];
      case 'doctor':
        return [
          { to: '/doctor/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
          { to: '/doctor/appointments', icon: <Calendar size={20} />, label: 'Appointments' },
          { to: '/doctor/patients', icon: <Users size={20} />, label: 'My Patients' },
          { to: '/doctor/profile', icon: <User size={20} />, label: 'Profile' }
        ];
      case 'admin':
        return [
          { to: '/admin/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard' }
        ];
      default:
        return [];
    }
  };

  const links = getLinks();

  return (
    <div className="dashboard-layout">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div 
          className="sidebar-overlay" 
          onClick={toggleSidebar}
        ></div>
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo-container">
            <Activity color="var(--primary)" size={28} />
            <span className="logo-text">SehatSetu</span>
          </div>
          <button className="close-btn mobile-only" onClick={toggleSidebar}>
            <X size={24} />
          </button>
        </div>

        <div className="sidebar-user">
          <div className="avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <div className="user-info">
            <p className="user-name">{user?.name}</p>
            <p className="user-role">{user?.role}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {links.map((link) => (
            <NavLink 
              key={link.to} 
              to={link.to} 
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              {link.icon}
              <span>{link.label}</span>
            </NavLink>
          ))}
          <button className="nav-item logout-btn" onClick={handleLogout}>
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="dashboard-main">
        <header className="dashboard-header">
          <button className="menu-btn mobile-only" onClick={toggleSidebar}>
            <Menu size={24} />
          </button>
          <div className="header-context">
            <h2>Welcome, {user?.name?.split(' ')[0]}</h2>
          </div>
          {user?.role === 'patient' && <FollowUpNotificationBell />}
        </header>
        <div className="dashboard-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
