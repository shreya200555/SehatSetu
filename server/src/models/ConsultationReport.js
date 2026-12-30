const mongoose = require('mongoose');

const reportContentSchema = new mongoose.Schema({
  chiefComplaint: { type: String, required: true },
  symptomsReported: { type: [String], default: [] },
  onsetAndDuration: { type: String, default: 'Not provided' },
  symptomLocation: { type: String, default: 'Not provided' },
  patientReportedSeverity: { type: String, default: 'Not provided' },
  associatedSymptoms: { type: [String], default: [] },
  relevantMedicalHistory: { type: [String], default: [] },
  currentMedications: { type: [String], default: [] },
  allergies: { type: [String], default: [] },
  patientQuestions: { type: [String], default: [] },
  unansweredQuestions: { type: [String], default: [] },
  conversationSummary: { type: String, required: true },
  summarySource: { type: String, enum: ['ai_generated', 'transcript_fallback'], required: true },
  safetyWarnings: { type: [String], default: [] },
}, { _id: false });

const transcriptMessageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
}, { _id: false });

const consultationReportSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  patientProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', default: null },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  content: { type: reportContentSchema, required: true },
  patientEdits: { type: String, default: '', maxlength: 4000 },
  transcript: { type: [transcriptMessageSchema], default: undefined },
  isDemo: { type: Boolean, default: false },
  sharingStatus: { type: String, enum: ['draft', 'shared'], default: 'draft', index: true },
  reviewStatus: { type: String, enum: ['not_shared', 'pending', 'reviewed'], default: 'not_shared' },
  generatedAt: { type: Date, default: Date.now },
  editedAt: Date,
  sharedAt: Date,
  reviewedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('ConsultationReport', consultationReportSchema);