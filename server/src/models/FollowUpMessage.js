const mongoose = require('mongoose');

const followUpMessageSchema = new mongoose.Schema({
  reminder: { type: mongoose.Schema.Types.ObjectId, ref: 'FollowUpReminder', required: true, index: true },
  consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation', required: true, index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['patient', 'doctor'], required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  readAt: Date,
}, { timestamps: true });

followUpMessageSchema.index({ reminder: 1, createdAt: 1 });

module.exports = mongoose.model('FollowUpMessage', followUpMessageSchema);
