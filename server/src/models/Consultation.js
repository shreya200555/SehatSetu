const mongoose = require('mongoose');

const consultationSchema = new mongoose.Schema({
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  symptoms: String,
  diagnosis: String,
  notes: String,
  prescription: [{
    medicine: String,
    dosage: String,
    frequency: String,
    duration: String,
    instructions: String,
  }],
  followUpDate: Date,
  duration: Number,
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Consultation', consultationSchema);
