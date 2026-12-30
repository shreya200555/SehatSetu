import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getConsultationReportView } from './consultationReportView.js';

describe('consultation report display model', () => {
  it('labels patient facts, model summary, report status, and profile identifier distinctly', () => {
    const view = getConsultationReportView({
      _id: 'report-1',
      patient: 'internal-user-id',
      patientProfile: { patientId: 'PAT-1002' },
      createdAt: '2030-01-01T00:00:00.000Z',
      generatedAt: '2030-01-01T00:00:00.000Z',
      editedAt: '2030-01-02T00:00:00.000Z',
      sharedAt: '2030-01-03T00:00:00.000Z',
      reviewedAt: '2030-01-04T00:00:00.000Z',
      sharingStatus: 'shared',
      reviewStatus: 'pending',
      patientEdits: 'The pain is on the right.',
      content: {
        chiefComplaint: 'Headache',
        summarySource: 'ai_generated',
        conversationSummary: 'AI-generated extractive summary.',
      },
    });

    assert.equal(view.metadata.find((item) => item.label === 'Patient ID').value, 'PAT-1002');
    assert.equal(view.metadata.find((item) => item.label === 'Report status').value, 'shared · pending');
    assert.equal(view.metadata.find((item) => item.label === 'Last edited by patient').value, new Date('2030-01-02T00:00:00.000Z').toLocaleString());
    assert.equal(view.sections[0].title, 'Chief complaint · patient-reported');
    assert.equal(view.sections.find((section) => section.title === 'Questions or concerns raised by patient').value, undefined);
    assert.match(view.sections.find((section) => section.title.startsWith('Conversation summary')).title, /AI-generated, not a diagnosis/);
    assert.equal(view.sections.find((section) => section.title === 'Patient edits and additional notes · patient-authored').value, 'The pain is on the right.');
  });

  it('uses explicit missing-information values in the preview model', () => {
    const view = getConsultationReportView({ patient: 'internal-user-id', content: {} });
    assert.equal(view.metadata.find((item) => item.label === 'Patient ID').value, 'Not available');
    assert.equal(view.sections[0].value, 'Not provided');
    assert.deepEqual(view.sections[1].value, undefined);
    assert.equal(view.sections[2].value, 'Not provided');
    assert.deepEqual(view.sections[5].value, undefined);
  });
});