export function getConsultationReportView(report) {
  const content = report?.content || {};
  const patientId = report?.patientProfile?.patientId || 'Not available';

  return {
    metadata: [
      { label: 'Report ID', value: report?._id || 'Not available' },
      { label: 'Patient ID', value: patientId },
      { label: 'Generated', value: report?.generatedAt || report?.createdAt ? new Date(report.generatedAt || report.createdAt).toLocaleString() : 'Not available' },
      { label: 'Last edited by patient', value: report?.editedAt ? new Date(report.editedAt).toLocaleString() : 'Not edited' },
      { label: 'Shared', value: report?.sharedAt ? new Date(report.sharedAt).toLocaleString() : 'Not shared' },
      { label: 'Reviewed', value: report?.reviewedAt ? new Date(report.reviewedAt).toLocaleString() : 'Not reviewed' },
      { label: 'Report status', value: `${report?.sharingStatus || 'draft'} · ${report?.reviewStatus || 'not_shared'}` },
    ],
    sections: [
      { title: 'Chief complaint · patient-reported', value: content.chiefComplaint || 'Not provided' },
      { title: 'Symptoms reported by patient', value: content.symptomsReported },
      { title: 'Onset and duration · patient-reported', value: content.onsetAndDuration || 'Not provided' },
      { title: 'Location · patient-reported', value: content.symptomLocation || 'Not provided' },
      { title: 'Severity · patient-reported', value: content.patientReportedSeverity || 'Not provided' },
      { title: 'Associated symptoms · patient-reported', value: content.associatedSymptoms },
      { title: 'Relevant medical history · patient profile', value: content.relevantMedicalHistory },
      { title: 'Current medications · patient profile', value: content.currentMedications },
      { title: 'Allergies · patient profile', value: content.allergies },
      { title: 'Questions or concerns raised by patient', value: content.patientQuestions },
      { title: 'Missing information · questions needing clarification', value: content.unansweredQuestions },
      {
        title: `Conversation summary · ${content.summarySource === 'ai_generated' ? 'AI-generated, not a diagnosis' : 'transcript-based'}`,
        value: content.conversationSummary || 'Not provided',
      },
      ...(report?.patientEdits ? [{ title: 'Patient edits and additional notes · patient-authored', value: report.patientEdits }] : []),
      { title: 'Safety warnings', value: content.safetyWarnings },
    ],
  };
}