const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  patientId: { type: String, unique: true },
  dateOfBirth: Date,
  age: Number,
  gender: String,
  location: String,
  bloodGroup: String,
  allergies: [String],
  existingConditions: [String],
  currentMedications: [String],
  emergencyContact: {
    name: String,
    phone: String,
    relation: String,
  },
});

patientSchema.pre('save', function (next) {
  if (!this.patientId) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    this.patientId = `PAT-${randomNum}`;
  }
  next();
});

module.exports = mongoose.model('Patient', patientSchema);
