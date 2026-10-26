const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');
const {
  validateBookingPayload,
  findDoctorScheduleConflict,
} = require('../utils/appointmentBooking');
const { canUpdateAppointmentStatus } = require('../utils/appointmentAccess');

exports.createAppointment = async (req, res, next) => {
  try {
    const { doctorId, date, time, reason } = req.body;

    if (!doctorId) {
      return res.status(400).json({ message: 'Doctor is required' });
    }

    const bookingValidation = validateBookingPayload({ date, time });
    if (!bookingValidation.ok) {
      return res.status(400).json({ message: bookingValidation.message });
    }

    const doctorProfile = await Doctor.findById(doctorId).populate('user');
    if (!doctorProfile) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    const patientProfile = await Patient.findOne({ user: req.user._id });
    if (!patientProfile) {
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    const scheduleCheck = await findDoctorScheduleConflict(
      doctorProfile.user._id,
      bookingValidation.date,
      bookingValidation.time
    );

    if (scheduleCheck.invalidTime) {
      return res.status(400).json({ message: 'Invalid appointment time. Expected format HH:MM (24-hour).' });
    }

    if (scheduleCheck.conflict) {
      return res.status(409).json({ message: 'This time slot is no longer available for the selected doctor.' });
    }

    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctorProfile.user._id,
      doctorProfile: doctorId,
      patientProfile: patientProfile._id,
      date: bookingValidation.date,
      time: bookingValidation.time,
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
    } else {
      return res.status(403).json({ message: 'Not authorized to view appointments' });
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

exports.getAppointmentById = async (req, res, next) => {
  try {
    const ownerField = req.user.role === 'patient'
      ? 'patient'
      : req.user.role === 'doctor'
        ? 'doctor'
        : null;

    if (!ownerField) {
      return res.status(403).json({ message: 'Not authorized to view appointments' });
    }

    const appointment = await Appointment.findOne({
      _id: req.params.id,
      [ownerField]: req.user._id,
    })
      .populate('patient', 'name email')
      .populate('doctor', 'name email')
      .populate('doctorProfile', 'specialization')
      .populate('patientProfile');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.json(appointment);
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

    const access = canUpdateAppointmentStatus(req.user, appointment, status);
    if (!access.allowed) {
      return res.status(access.status).json({ message: access.message });
    }

    const ownerField = req.user.role === 'patient' ? 'patient' : 'doctor';
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointment._id,
        [ownerField]: req.user._id,
        status: appointment.status,
      },
      { $set: { status } },
      { new: true, runValidators: true }
    )
      .populate('patient', 'name email')
      .populate('doctor', 'name email')
      .populate('doctorProfile', 'specialization');

    if (!updatedAppointment) {
      return res.status(409).json({ message: 'Appointment status changed; refresh and try again.' });
    }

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
