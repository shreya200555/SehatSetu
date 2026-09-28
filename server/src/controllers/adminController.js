const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Consultation = require('../models/Consultation');

exports.getStats = async (req, res, next) => {
  try {
    const totalPatients = await User.countDocuments({ role: 'patient' });
    const totalDoctors = await User.countDocuments({ role: 'doctor' });
    
    const appointments = await Appointment.find();
    const totalAppointments = appointments.length;
    const pendingAppointments = appointments.filter(a => a.status === 'pending').length;
    const confirmedAppointments = appointments.filter(a => a.status === 'confirmed').length;
    
    const completedConsultations = await Consultation.countDocuments();

    res.json({
      totalPatients,
      totalDoctors,
      totalAppointments,
      completedConsultations,
      pendingAppointments,
      confirmedAppointments
    });
  } catch (error) {
    next(error);
  }
};

exports.getRecentActivity = async (req, res, next) => {
  try {
    const recentAppointments = await Appointment.find()
      .populate('patient', 'name email')
      .populate('doctor', 'name email')
      .sort({ createdAt: -1 })
      .limit(10);
      
    res.json(recentAppointments);
  } catch (error) {
    next(error);
  }
};
