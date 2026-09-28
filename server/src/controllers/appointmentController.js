const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');

exports.createAppointment = async (req, res, next) => {
  try {
    const { doctorId, date, time, reason } = req.body;

    const doctorProfile = await Doctor.findById(doctorId).populate('user');
    if (!doctorProfile) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    const patientProfile = await Patient.findOne({ user: req.user._id });
    if (!patientProfile) {
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctorProfile.user._id,
      doctorProfile: doctorId,
      patientProfile: patientProfile._id,
      date,
      time,
      reason,
    });

    res.status(201).json(appointment);
  } catch (error) {
    next(error);
  }
};

exports.getAppointments = async (req, res, next) => {
  try {
    let query = {};
    if (req.user.role === 'patient') {
      query.patient = req.user._id;
    } else if (req.user.role === 'doctor') {
      query.doctor = req.user._id;
    }

    const appointments = await Appointment.find(query)
      .populate('patient', 'name email')
      .populate('doctor', 'name email')
      .populate('doctorProfile', 'specialization')
      .populate('patientProfile')
      .sort({ date: -1 });

    res.json(appointments);
  } catch (error) {
    next(error);
  }
};

exports.updateAppointment = async (req, res, next) => {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Only doctor can confirm, both can cancel
    if (status === 'confirmed' && req.user.role !== 'doctor') {
      return res.status(403).json({ message: 'Not authorized to confirm appointment' });
    }

    appointment.status = status;
    await appointment.save();

    const updatedAppointment = await Appointment.findById(req.params.id)
      .populate('patient', 'name email')
      .populate('doctor', 'name email')
      .populate('doctorProfile', 'specialization');

    res.json(updatedAppointment);
  } catch (error) {
    next(error);
  }
};

exports.getAllAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .populate('patient', 'name email')
      .populate('doctor', 'name email')
      .populate('doctorProfile', 'specialization')
      .sort({ createdAt: -1 });
    res.json(appointments);
  } catch (error) {
    next(error);
  }
};
