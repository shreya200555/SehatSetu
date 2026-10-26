import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_MODE_LABEL,
  DEMO_REPORT_LABEL,
  DEMO_REPORT_NOTE,
  buildSymptomReportRequest,
  getDemoSymptomConversation,
  isDemoReport,
} from './demoSymptomConversation.js';

describe('demo symptom conversation', () => {
  it('provides scripted patient and assistant messages with an explicit demo marker', () => {
    const messages = getDemoSymptomConversation();
    assert.ok(messages.some((message) => message.role === 'user'));
    assert.ok(messages.some((message) => message.role === 'assistant' && message.scripted));
    assert.ok(messages.every((message) => message.demo === true));
    assert.match(messages.find((message) => message.role === 'user').content, /headache/i);
    assert.match(messages.find((message) => message.role === 'assistant').content, /Scripted demo response/i);
    assert.match(DEMO_MODE_LABEL, /DEMO MODE/);
    assert.match(DEMO_REPORT_LABEL, /AI analysis not performed/);
    assert.match(DEMO_REPORT_NOTE, /No AI analysis was performed/i);
  });

  it('builds a transcript-only request and opts into demo generation', () => {
    const messages = getDemoSymptomConversation();
    const request = buildSymptomReportRequest(messages, { demo: true });

    assert.equal(request.demo, true);
    assert.deepEqual(request.transcript[0], { role: 'user', content: messages[0].content });
    assert.equal(request.transcript[0].demo, undefined);
    assert.equal(request.transcript[1].scripted, undefined);
  });

  it('keeps normal report requests unchanged and detects persisted demo reports', () => {
    const request = buildSymptomReportRequest([{ role: 'user', content: 'Sore throat.' }]);
    assert.deepEqual(request, { transcript: [{ role: 'user', content: 'Sore throat.' }] });
    assert.equal(isDemoReport({ isDemo: true }), true);
    assert.equal(isDemoReport({}), false);
  });
});
