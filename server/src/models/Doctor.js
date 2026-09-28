const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  specialization: { type: String, required: true },
  experience: { type: Number, required: true },
  location: String,
  about: String,
  availability: {
    days: [String],
    startTime: String,
    endTime: String,
  },
  consultationType: { type: [String], default: ['video'] },
  rating: { type: Number, default: 4.5 },
  isAvailable: { type: Boolean, default: true },
});

module.exports = mongoose.model('Doctor', doctorSchema);
