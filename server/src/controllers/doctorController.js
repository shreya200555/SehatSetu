const Doctor = require('../models/Doctor');

exports.getDoctors = async (req, res, next) => {
  try {
    const { specialization, search } = req.query;
    
    let query = {};
    if (specialization) {
      query.specialization = { $regex: specialization, $options: 'i' };
    }

    let doctors = await Doctor.find(query).populate('user', 'name email');

    if (search) {
      doctors = doctors.filter(doc => doc.user.name.toLowerCase().includes(search.toLowerCase()));
    }

    res.json(doctors);
  } catch (error) {
    next(error);
  }
};

exports.getDoctorById = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('user', 'name email');
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    res.json(doctor);
  } catch (error) {
    next(error);
  }
};
