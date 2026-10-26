const FollowUpReminder = require('../models/FollowUpReminder');

const MAX_NOTE_LENGTH = 500;
const MAX_RESPONSE_LENGTH = 2000;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_FUTURE_DAYS = 365;
const MAX_INTERVAL_DAYS = 30;
const DEMO_DELAY_MS = 30_000;

function validateFollowUpSchedule(body, now = new Date()) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Follow-up details are required.' };
  }

  const note = body.note === undefined ? '' : body.note;
  if (typeof note !== 'string' || note.length > MAX_NOTE_LENGTH) {
    return { valid: false, message: `Follow-up note must be under ${MAX_NOTE_LENGTH} characters.` };
  }

  const demo = body.demo === true || body.mode === 'demo';

  let suggestedIntervalDays = null;
  if (!demo && body.intervalDays !== undefined && body.intervalDays !== null && body.intervalDays !== '') {
    suggestedIntervalDays = Number(body.intervalDays);
    if (!Number.isInteger(suggestedIntervalDays) || suggestedIntervalDays < 1 || suggestedIntervalDays > MAX_INTERVAL_DAYS) {
      return { valid: false, message: `Suggested interval must be between 1 and ${MAX_INTERVAL_DAYS} days.` };
    }
  }

  if (demo) {
    return {
      valid: true,
      dueAt: new Date(now.getTime() + DEMO_DELAY_MS),
      note: note.trim(),
      suggestedIntervalDays: null,
      demo: true,
    };
  }

  if (typeof body.dueAt !== 'string' && !(body.dueAt instanceof Date)) {
    return { valid: false, message: 'A valid follow-up date and time is required.' };
  }

  const dueAt = new Date(body.dueAt);
  if (Number.isNaN(dueAt.getTime())) {
    return { valid: false, message: 'A valid follow-up date and time is required.' };
  }
  if (dueAt.getTime() <= now.getTime()) {
    return { valid: false, message: 'Follow-up date and time must be in the future.' };
  }
  if (dueAt.getTime() > now.getTime() + MAX_FUTURE_DAYS * 24 * 60 * 60 * 1000) {
    return { valid: false, message: `Follow-up date must be within ${MAX_FUTURE_DAYS} days.` };
  }

  return {
    valid: true,
    dueAt,
    note: note.trim(),
    suggestedIntervalDays,
    demo: false,
  };
}

function validatePatientResponse(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Enter a response to the follow-up check-in.' };
  }
  if (typeof body.response !== 'string' || !body.response.trim()) {
    return { valid: false, message: 'Enter a response to the follow-up check-in.' };
  }
  if (body.response.length > MAX_RESPONSE_LENGTH) {
    return { valid: false, message: `Response must be under ${MAX_RESPONSE_LENGTH} characters.` };
  }
  return { valid: true, response: body.response.trim() };
}

function validateFollowUpMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Enter a message to send.' };
  }
  if (typeof body.text !== 'string' || !body.text.trim()) {
    return { valid: false, message: 'Enter a message to send.' };
  }
  if (body.text.length > MAX_MESSAGE_LENGTH) {
    return { valid: false, message: `Message must be under ${MAX_MESSAGE_LENGTH} characters.` };
  }
  return { valid: true, text: body.text.trim() };
}

function createFollowUpScheduler({
  Reminder = FollowUpReminder,
  intervalMs = 60_000,
  limit = 100,
  now = () => new Date(),
  logger = console,
  onDelivered = null,
} = {}) {
  let timer = null;
  let running = false;

  async function runOnce() {
    if (running) {
      return { delivered: 0, skipped: true };
    }

    running = true;
    try {
      const currentTime = now();
      const dueReminders = await Reminder.find({
        status: 'scheduled',
        dueAt: { $lte: currentTime },
      })
        .select('_id')
        .limit(limit);

      let delivered = 0;
      for (const reminder of dueReminders) {
        const claimed = await Reminder.findOneAndUpdate(
          {
            _id: reminder._id,
            status: 'scheduled',
            dueAt: { $lte: currentTime },
          },
          {
            $set: {
              status: 'delivered',
              deliveredAt: currentTime,
            },
          },
          { new: true }
        );
        if (claimed) {
          delivered += 1;
          if (onDelivered) {
            try {
              await onDelivered(claimed);
            } catch (error) {
              logger.warn('Follow-up notification delivery failed:', error.message);
            }
          }
        }
      }

      return { delivered, skipped: false };
    } finally {
      running = false;
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => {
      runOnce().catch((error) => logger.warn('Follow-up scheduler failed:', error.message));
    }, intervalMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    runOnce().catch((error) => logger.warn('Follow-up scheduler failed:', error.message));
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return { start, stop, runOnce };
}

module.exports = {
  MAX_NOTE_LENGTH,
  MAX_RESPONSE_LENGTH,
  MAX_MESSAGE_LENGTH,
  DEMO_DELAY_MS,
  validateFollowUpSchedule,
  validatePatientResponse,
  validateFollowUpMessage,
  createFollowUpScheduler,
};
