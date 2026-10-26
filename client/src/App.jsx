import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import LoadingSpinner from './components/LoadingSpinner';
import FollowUpNotificationPrompt from './components/FollowUpNotificationPrompt';

// Lazy load pages
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Patient pages
const PatientDashboard = lazy(() => import('./pages/patient/PatientDashboard'));
const DoctorDirectory = lazy(() => import('./pages/patient/DoctorDirectory'));
const PatientAppointments = lazy(() => import('./pages/patient/PatientAppointments'));
const MedicalRecords = lazy(() => import('./pages/patient/MedicalRecords'));
const BookAppointment = lazy(() => import('./pages/patient/BookAppointment'));
const SymptomChecker = lazy(() => import('./pages/patient/SymptomChecker'));

// Doctor pages
const DoctorDashboard = lazy(() => import('./pages/doctor/DoctorDashboard'));
const DoctorAppointments = lazy(() => import('./pages/doctor/DoctorAppointments'));
const DoctorPatients = lazy(() => import('./pages/doctor/DoctorPatients'));
const DoctorProfile = lazy(() => import('./pages/doctor/DoctorProfile'));
const ConsultationReportDetails = lazy(() => import('./pages/doctor/ConsultationReportDetails'));

// Admin pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));

// Consultation
const ConsultationRoom = lazy(() => import('./pages/consultation/ConsultationRoom'));
const ConsultationDetails = lazy(() => import('./pages/consultation/ConsultationDetails'));

function App() {
  const { loading, user } = useAuth();
  
  if (loading) return <LoadingSpinner fullScreen />;

  return (
    <>
      {user?.role === 'patient' && <FollowUpNotificationPrompt />}
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        <Routes>
        {/* Public routes with MainLayout */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<Landing />} />
        </Route>
        
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Patient routes */}
        <Route element={<ProtectedRoute allowedRoles={['patient']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/patient/dashboard" element={<PatientDashboard />} />
            <Route path="/patient/doctors" element={<DoctorDirectory />} />
            <Route path="/patient/appointments" element={<PatientAppointments />} />
            <Route path="/patient/records" element={<MedicalRecords />} />
            <Route path="/patient/symptom-checker" element={<SymptomChecker />} />
            <Route path="/patient/book-appointment/:doctorId" element={<BookAppointment />} />
          </Route>
        </Route>

        {/* Doctor routes */}
        <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
            <Route path="/doctor/appointments" element={<DoctorAppointments />} />
            <Route path="/doctor/patients" element={<DoctorPatients />} />
            <Route path="/doctor/profile" element={<DoctorProfile />} />
            <Route path="/doctor/reports/:reportId" element={<ConsultationReportDetails />} />
          </Route>
        </Route>

        {/* Admin routes */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
          </Route>
        </Route>

        {/* Consultation - accessible by patient and doctor */}
        <Route element={<ProtectedRoute allowedRoles={['patient', 'doctor']} />}>
          <Route path="/consultation/details/:appointmentId" element={<ConsultationDetails />} />
          <Route path="/consultation/:roomId" element={<ConsultationRoom />} />
        </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
