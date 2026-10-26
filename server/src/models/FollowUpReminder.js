const mongoose = require('mongoose');

const followUpReminderSchema = new mongoose.Schema({
  consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation', required: true, unique: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  dueAt: { type: Date, required: true, index: true },
  note: { type: String, default: '', maxlength: 500 },
  suggestedIntervalDays: { type: Number, min: 1, max: 30, default: null },
  demo: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['scheduled', 'delivered', 'responded', 'cancelled'],
    default: 'scheduled',
    index: true,
  },
  deliveredAt: Date,
  acknowledgedAt: Date,
  patientResponse: { type: String, default: '', maxlength: 2000 },
  respondedAt: Date,
  cancelledAt: Date,
  unreadForPatient: { type: Number, default: 0, min: 0 },
  unreadForDoctor: { type: Number, default: 0, min: 0 },
  lastMessageAt: Date,
  lastMessageBy: { type: String, enum: ['', 'patient', 'doctor'], default: '' },
  lastMessageText: { type: String, default: '', maxlength: 2000 },
}, { timestamps: true });

followUpReminderSchema.index({ status: 1, dueAt: 1 });

module.exports = mongoose.model('FollowUpReminder', followUpReminderSchema);
