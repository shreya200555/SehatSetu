const mongoose = require('mongoose');

const medicalRecordSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation' },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  date: { type: Date, default: Date.now },
  diagnosis: String,
  symptoms: String,
  notes: String,
  prescription: [{
    medicine: String,
    dosage: String,
    frequency: String,
    duration: String,
    instructions: String,
  }],
  followUpDate: Date,
});

module.exports = mongoose.model('MedicalRecord', medicalRecordSchema);
