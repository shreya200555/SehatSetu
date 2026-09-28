const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');

exports.seedDatabase = async () => {
  try {
    const adminExists = await User.findOne({ email: 'admin@sehatsetu.demo' });
    if (adminExists) {
      console.log('Database already seeded');
      return;
    }

    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@sehatsetu.demo',
      password: 'password',
      role: 'admin',
    });

    const patientUser = await User.create({
      name: 'Priya Sharma',
      email: 'patient@sehatsetu.demo',
      password: 'password',
      role: 'patient',
    });

    const doctorUser = await User.create({
      name: 'Dr. Ananya Rao',
      email: 'doctor@sehatsetu.demo',
      password: 'password',
      role: 'doctor',
    });

    await Patient.create({
      user: patientUser._id,
      patientId: 'PAT-1001',
      age: 32,
      gender: 'Female',
      location: 'Rampur Village, Karnataka',
      bloodGroup: 'B+',
      allergies: ['Penicillin'],
      existingConditions: ['Mild hypertension'],
      currentMedications: ['Amlodipine 5mg'],
      emergencyContact: {
        name: 'Raj Sharma',
        phone: '+91-9876543210',
        relation: 'Husband',
      },
    });

    await Doctor.create({
      user: doctorUser._id,
      specialization: 'General Physician',
      experience: 8,
      location: 'Bengaluru, Karnataka',
      about: 'Experienced general physician with a focus on rural healthcare. Passionate about making quality healthcare accessible to all.',
      availability: {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        startTime: '09:00',
        endTime: '17:00',
      },
      consultationType: ['video', 'audio'],
      rating: 4.8,
    });

    const doctorUser2 = await User.create({
      name: 'Dr. Rahul Mehta',
      email: 'rahul@sehatsetu.demo',
      password: 'password',
      role: 'doctor',
    });
    
    await Doctor.create({
      user: doctorUser2._id,
      specialization: 'Cardiologist',
      experience: 12,
      location: 'Mumbai, Maharashtra',
      about: 'Senior cardiologist specializing in preventive cardiac care.',
      availability: {
        days: ['Monday', 'Wednesday', 'Friday'],
        startTime: '10:00',
        endTime: '16:00',
      },
      consultationType: ['video'],
      rating: 4.9,
    });

    const doctorUser3 = await User.create({
      name: 'Dr. Sneha Iyer',
      email: 'sneha@sehatsetu.demo',
      password: 'password',
      role: 'doctor',
    });

    await Doctor.create({
      user: doctorUser3._id,
      specialization: 'Dermatologist',
      experience: 7,
      location: 'Chennai, Tamil Nadu',
      about: 'Dermatologist experienced in teledermatology consultations.',
      availability: {
        days: ['Tuesday', 'Thursday', 'Saturday'],
        startTime: '11:00',
        endTime: '18:00',
      },
      consultationType: ['video', 'audio'],
      rating: 4.7,
    });

    console.log('Database seeded successfully');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
};
