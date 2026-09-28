const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const appointmentSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  patientProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
  date: { type: Date, required: true },
  time: { type: String, required: true },
  reason: String,
  status: { type: String, enum: ['pending', 'confirmed', 'completed', 'cancelled'], default: 'pending' },
  roomId: { type: String, unique: true },
  consultationType: { type: String, default: 'video' },
  createdAt: { type: Date, default: Date.now },
});

appointmentSchema.pre('save', function (next) {
  if (!this.roomId) {
    this.roomId = `room_${uuidv4().slice(0, 8)}`;
  }
  next();
});

module.exports = mongoose.model('Appointment', appointmentSchema);
