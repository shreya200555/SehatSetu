const mongoose = require('mongoose');
const {
  containsEmergencySymptoms,
  getConsultationReportSummary,
} = require('./symptomChecker');

const MAX_REPORT_MESSAGES = 40;
const MAX_REPORT_MESSAGE_LENGTH = 2000;
const MAX_PATIENT_EDITS_LENGTH = 4000;
const REPORT_FIELDS = [
  'chiefComplaint',
  'symptomsReported',
  'onsetAndDuration',
  'symptomLocation',
  'patientReportedSeverity',
  'associatedSymptoms',
  'relevantMedicalHistory',
  'currentMedications',
  'allergies',
  'relevantFollowUpQuestions',
  'conversationSummary',
];

function validateReportRequest(body) {
  if (!body || !Array.isArray(body.transcript) || body.transcript.length === 0 || body.transcript.length > MAX_REPORT_MESSAGES) {
    return { valid: false, message: 'A conversation is required to generate a report.' };
  }

  const valid = body.transcript.every((message) =>
    message &&
    typeof message === 'object' &&
    ['user', 'assistant'].includes(message.role) &&
    typeof message.content === 'string' &&
    message.content.trim().length > 0 &&
    message.content.length <= MAX_REPORT_MESSAGE_LENGTH
  );

  if (!valid || !body.transcript.some((message) => message.role === 'user')) {
    return { valid: false, message: 'The conversation contains invalid or missing patient messages.' };
  }

  return { valid: true, transcript: body.transcript.map(({ role, content }) => ({ role, content: content.trim() })) };
}

function extractUnansweredQuestions(transcript) {
  const unanswered = [];
  for (let index = 0; index < transcript.length; index += 1) {
    const message = transcript[index];
    if (message.role !== 'assistant' || !message.content.includes('?')) continue;
    const hasLaterPatientAnswer = transcript.slice(index + 1).some((later) => later.role === 'user');
    if (!hasLaterPatientAnswer) unanswered.push(message.content);
  }
  return [...new Set(unanswered)];
}

function extractPatientQuestions(transcript) {
  return [...new Set(
    transcript
      .filter((message) => message.role === 'user' && message.content.includes('?'))
      .map((message) => message.content.trim())
  )];
}

function fallbackSummary(patientMessages) {
  return `Transcript-based summary of patient-reported information: ${patientMessages.join(' ')}. This is not a diagnosis.`;
}

function asReportedList(value, patientTranscript) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === 'string' && item.trim() && patientTranscript.toLowerCase().includes(item.trim().toLowerCase()))
    .map((item) => item.trim());
}

function asReportedText(value, patientTranscript) {
  if (typeof value !== 'string' || !value.trim() || value.trim() === 'Not provided') return 'Not provided';
  return patientTranscript.toLowerCase().includes(value.trim().toLowerCase()) ? value.trim() : 'Not provided';
}

function isExtractiveSummary(value, patientTranscript) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const sentences = value.split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.length > 0 && sentences.every((sentence) =>
    patientTranscript.toLowerCase().includes(sentence.trim().toLowerCase())
  );
}

function buildFallbackContent(transcript, patientProfile) {
  const patientMessages = transcript.filter((message) => message.role === 'user').map((message) => message.content);
  const patientTranscript = patientMessages.join('\n');
  const warnings = patientMessages.some(containsEmergencySymptoms)
    ? ['Potential emergency symptoms were flagged by the symptom checker. This report is not an emergency assessment; seek urgent medical care.']
    : [];
  const profileItems = (values) => (Array.isArray(values) ? values.filter((value) => typeof value === 'string' && value.trim()) : []);

  return {
    chiefComplaint: patientMessages[0] || 'Not provided',
    symptomsReported: patientMessages,
    onsetAndDuration: 'Not provided',
    symptomLocation: 'Not provided',
    patientReportedSeverity: 'Not provided',
    associatedSymptoms: [],
    relevantMedicalHistory: [
      ...profileItems(patientProfile?.existingConditions),
      ...(patientProfile?.age ? [`Age: ${patientProfile.age}`] : []),
      ...(patientProfile?.gender && patientProfile.gender !== 'Not specified' ? [`Gender: ${patientProfile.gender}`] : []),
      ...(patientProfile?.bloodGroup ? [`Blood group: ${patientProfile.bloodGroup}`] : []),
    ],
    currentMedications: profileItems(patientProfile?.currentMedications),
    allergies: profileItems(patientProfile?.allergies),
    patientQuestions: extractPatientQuestions(transcript),
    unansweredQuestions: extractUnansweredQuestions(transcript),
    conversationSummary: fallbackSummary(patientMessages),
    summarySource: 'transcript_fallback',
    safetyWarnings: warnings,
  };
}

async function buildConsultationReportContent(transcript, patientProfile, getSummary = getConsultationReportSummary) {
  const fallback = buildFallbackContent(transcript, patientProfile);
  const patientMessages = transcript.filter((message) => message.role === 'user').map((message) => message.content);
  const patientTranscript = patientMessages.join('\n');
  if (fallback.safetyWarnings.length > 0) return fallback;

  try {
    const generated = await getSummary({
      message: JSON.stringify({ patientMessages, assistantMessages: transcript.filter((message) => message.role === 'assistant').map((message) => message.content) }),
      history: [],
    });
    if (!generated || REPORT_FIELDS.some((field) => generated[field] === undefined)) return fallback;

    return {
      ...fallback,
      chiefComplaint: asReportedText(generated.chiefComplaint, patientTranscript),
      symptomsReported: asReportedList(generated.symptomsReported, patientTranscript),
      onsetAndDuration: asReportedText(generated.onsetAndDuration, patientTranscript),
      symptomLocation: asReportedText(generated.symptomLocation, patientTranscript),
      patientReportedSeverity: asReportedText(generated.patientReportedSeverity, patientTranscript),
      associatedSymptoms: asReportedList(generated.associatedSymptoms, patientTranscript),
      relevantMedicalHistory: [...new Set([
        ...fallback.relevantMedicalHistory,
        ...asReportedList(generated.relevantMedicalHistory, patientTranscript),
      ])],
      currentMedications: [...new Set([
        ...fallback.currentMedications,
        ...asReportedList(generated.currentMedications, patientTranscript),
      ])],
      allergies: [...new Set([
        ...fallback.allergies,
        ...asReportedList(generated.allergies, patientTranscript),
      ])],
      unansweredQuestions: extractUnansweredQuestions(transcript),
      conversationSummary: isExtractiveSummary(generated.conversationSummary, patientTranscript)
        ? `AI-generated extractive summary, based on patient statements; not a diagnosis: ${generated.conversationSummary.trim()}`
        : fallback.conversationSummary,
      summarySource: isExtractiveSummary(generated.conversationSummary, patientTranscript) ? 'ai_generated' : 'transcript_fallback',
    };
  } catch {
    return fallback;
  }
}

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

module.exports = {
  MAX_PATIENT_EDITS_LENGTH,
  validateReportRequest,
  extractUnansweredQuestions,
  buildFallbackContent,
  buildConsultationReportContent,
  isValidObjectId,
};