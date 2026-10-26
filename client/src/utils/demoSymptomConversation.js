export const DEMO_MODE_LABEL = 'DEMO MODE — Simulated Conversation';
export const DEMO_REPORT_LABEL = 'Demonstration Report — AI analysis not performed.';
export const DEMO_REPORT_NOTE = 'This report was created from scripted demonstration messages. No AI analysis was performed, and no diagnosis, medication, or treatment recommendation has been generated.';

const SCRIPTED_PREFIX = 'Scripted demo response: ';

export const DEMO_SYMPTOM_CONVERSATION = Object.freeze([
  {
    role: 'user',
    content: 'I have had a headache since yesterday and I feel feverish.',
    demo: true,
  },
  {
    role: 'assistant',
    content: `${SCRIPTED_PREFIX}Thanks for sharing. I cannot diagnose you. Can you describe where the headache is and how severe it feels?`,
    demo: true,
    scripted: true,
  },
  {
    role: 'user',
    content: 'The headache is on both sides and feels about 5 out of 10. I also feel warm and tired.',
    demo: true,
  },
  {
    role: 'assistant',
    content: `${SCRIPTED_PREFIX}I cannot confirm a fever without a thermometer. If your symptoms become severe or suddenly worse, seek urgent medical care. You can create a demonstration report for a doctor to review.`,
    demo: true,
    scripted: true,
  },
  {
    role: 'user',
    content: 'I would like to share this conversation with a doctor.',
    demo: true,
  },
  {
    role: 'assistant',
    content: `${SCRIPTED_PREFIX}Review the demonstration report below, then choose an eligible appointment if you want to send it to the assigned doctor.`,
    demo: true,
    scripted: true,
  },
]);

export function getDemoSymptomConversation() {
  return DEMO_SYMPTOM_CONVERSATION.map((message) => ({ ...message }));
}

export function buildSymptomReportRequest(messages, { demo = false } = {}) {
  const transcript = (Array.isArray(messages) ? messages : [])
    .map(({ role, content }) => ({ role, content }));
  return demo ? { transcript, demo: true } : { transcript };
}

export function isDemoReport(report) {
  return Boolean(report?.isDemo);
}
