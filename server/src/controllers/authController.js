const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const jwt = require('jsonwebtoken');

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

exports.register = async (req, res, next) => {
  try {
    const { 
      name, 
      email, 
      password, 
      role, 
      phone, 
      age, 
      gender, 
      location, 
      specialization, 
      experience,
      about
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const userExists = await User.findOne({ email: email.toLowerCase().trim() });
    if (userExists) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: role || 'patient',
    });

    if (user.role === 'patient') {
      await Patient.create({
        user: user._id,
        age: age ? parseInt(age, 10) : undefined,
        gender: gender || 'Not specified',
        location: location || 'Rural Village',
        emergencyContact: {
          phone: phone || '',
        },
      });
    } else if (user.role === 'doctor') {
      if (!specialization || !experience) {
        return res.status(400).json({ message: 'Specialization and experience are required for doctors' });
      }
      await Doctor.create({
        user: user._id,
        specialization,
        experience: parseInt(experience, 10),
        location: location || 'Online Specialist',
        about: about || `Dr. ${user.name} is a dedicated ${specialization} providing remote tele-consultations for underserved rural areas.`,
        availability: {
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          startTime: '09:00',
          endTime: '17:00',
        },
        consultationType: ['video', 'audio'],
        rating: 4.8,
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token,
    });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = generateToken(user._id, user.role);

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const user = req.user;
    let profile = null;

    if (user.role === 'patient') {
      profile = await Patient.findOne({ user: user._id });
    } else if (user.role === 'doctor') {
      profile = await Doctor.findOne({ user: user._id });
    }

    res.json({
      user,
      profile,
    });
  } catch (error) {
    next(error);
  }
};
