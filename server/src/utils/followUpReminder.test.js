process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const followUpRoutes = require('../routes/followUpRoutes');
const User = require('../models/User');
const Consultation = require('../models/Consultation');
const Appointment = require('../models/Appointment');
const FollowUpReminder = require('../models/FollowUpReminder');
const FollowUpMessage = require('../models/FollowUpMessage');
const { JWT_SECRET } = require('../config/jwt');
const {
  createFollowUpScheduler,
  validateFollowUpSchedule,
  DEMO_DELAY_MS,
} = require('./followUpReminder');

const PATIENT_ID = '507f1f77bcf86cd799439011';
const DOCTOR_ID = '507f1f77bcf86cd799439012';
const OTHER_DOCTOR_ID = '507f1f77bcf86cd799439013';
const APPOINTMENT_ID = '507f1f77bcf86cd799439014';
const CONSULTATION_ID = '507f1f77bcf86cd799439015';
const REMINDER_ID = '507f1f77bcf86cd799439016';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/follow-ups', followUpRoutes);
  return app;
}

async function withServer(run) {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}/api/follow-ups`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

function setMock(t, model, method, replacement) {
  const original = model[method];
  model[method] = replacement;
  t.after(() => { model[method] = original; });
}

function tokenFor(id, role) {
  return jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1m' });
}

function chain(result) {
  return {
    populate() { return this; },
    sort() { return this; },
    select() { return this; },
    limit() { return this; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
}

function mockUser(t) {
  setMock(t, User, 'findById', (id) => ({
    select: async () => ({ _id: id, role: id === PATIENT_ID ? 'patient' : 'doctor' }),
  }));
}

function consultationFor(overrides = {}) {
  return {
    _id: CONSULTATION_ID,
    doctor: DOCTOR_ID,
    patient: PATIENT_ID,
    appointment: APPOINTMENT_ID,
    ...overrides,
  };
}

function appointmentFor(overrides = {}) {
  return {
    _id: APPOINTMENT_ID,
    doctor: DOCTOR_ID,
    patient: PATIENT_ID,
    status: 'completed',
    ...overrides,
  };
}

function futureDate(days = 2) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

describe('follow-up validation and scheduling', () => {
  it('requires authentication and a doctor account to schedule', async (t) => {
    mockUser(t);

    await withServer(async (base) => {
      const unauthenticated = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: futureDate() }),
      });
      assert.equal(unauthenticated.status, 401);

      const patient = await fetch(base, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: futureDate() }),
      });
      assert.equal(patient.status, 403);
    });
  });

  it('schedules a persistent reminder for the assigned doctor', async (t) => {
    mockUser(t);
    setMock(t, Consultation, 'findById', async () => consultationFor());
    setMock(t, Appointment, 'findById', async () => appointmentFor());
    setMock(t, FollowUpReminder, 'findOne', async () => null);
    let captured;
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update, options) => {
      captured = { query, update, options };
      return { _id: REMINDER_ID, ...update.$set };
    });

    await withServer(async (base) => {
      const response = await fetch(base, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          consultationId: CONSULTATION_ID,
          dueAt: futureDate(3),
          note: 'Please reply with your blood pressure readings.',
          intervalDays: 3,
        }),
      });

      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.doctor, DOCTOR_ID);
      assert.equal(body.patient, PATIENT_ID);
      assert.equal(body.status, 'scheduled');
    });

    assert.deepEqual(captured.query, { consultation: CONSULTATION_ID });
    assert.equal(captured.options.upsert, true);
    assert.equal(captured.update.$set.doctor, DOCTOR_ID);
    assert.equal(captured.update.$set.patient, PATIENT_ID);
    assert.equal(captured.update.$set.appointment, APPOINTMENT_ID);
    assert.equal(captured.update.$set.suggestedIntervalDays, 3);
    assert.equal(captured.update.$set.status, 'scheduled');
  });

  it('rejects another doctor and invalid associations', async (t) => {
    mockUser(t);
    let consultation = consultationFor({ doctor: OTHER_DOCTOR_ID });
    let appointment = appointmentFor();
    setMock(t, Consultation, 'findById', async () => consultation);
    setMock(t, Appointment, 'findById', async () => appointment);
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => assert.fail('Must not schedule'));

    await withServer(async (base) => {
      const headers = {
        Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
        'Content-Type': 'application/json',
      };
      const otherDoctor = await fetch(base, {
        method: 'POST',
        headers,
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: futureDate() }),
      });
      assert.equal(otherDoctor.status, 403);

      consultation = consultationFor();
      appointment = appointmentFor({ patient: OTHER_DOCTOR_ID });
      const invalidAssociation = await fetch(base, {
        method: 'POST',
        headers,
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: futureDate() }),
      });
      assert.equal(invalidAssociation.status, 409);
    });
  });

  it('rejects invalid and past dates', async (t) => {
    mockUser(t);
    setMock(t, Consultation, 'findById', async () => consultationFor());
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => assert.fail('Must not schedule'));

    await withServer(async (base) => {
      const headers = {
        Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
        'Content-Type': 'application/json',
      };
      const invalid = await fetch(base, {
        method: 'POST', headers,
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: 'not-a-date' }),
      });
      assert.equal(invalid.status, 400);

      const past = await fetch(base, {
        method: 'POST', headers,
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: '2020-01-01T09:00:00.000Z' }),
      });
      assert.equal(past.status, 400);

      const missing = await fetch(base, {
        method: 'POST', headers,
        body: JSON.stringify({ consultationId: CONSULTATION_ID }),
      });
      assert.equal(missing.status, 400);
    });
  });

  it('uses one unique reminder per consultation to prevent duplicate scheduling', () => {
    const indexes = FollowUpReminder.schema.indexes();
    assert.ok(indexes.some(([fields, options]) => fields.consultation === 1 && options.unique === true));
  });

  it('cancels and reschedules only the doctor-owned reminder', async (t) => {
    mockUser(t);
    const updates = [];
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => {
      updates.push({ query, update });
      return { _id: REMINDER_ID, ...update.$set };
    });

    await withServer(async (base) => {
      const headers = {
        Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
        'Content-Type': 'application/json',
      };
      const cancelled = await fetch(`${base}/${REMINDER_ID}`, {
        method: 'PATCH', headers, body: JSON.stringify({ status: 'cancelled' }),
      });
      assert.equal(cancelled.status, 200);

      const rescheduled = await fetch(`${base}/${REMINDER_ID}`, {
        method: 'PATCH', headers,
        body: JSON.stringify({ dueAt: futureDate(7), note: 'Updated check-in', intervalDays: 7 }),
      });
      assert.equal(rescheduled.status, 200);
    });

    assert.deepEqual(updates[0].query, {
      _id: REMINDER_ID,
      doctor: DOCTOR_ID,
      status: { $ne: 'cancelled' },
    });
    assert.equal(updates[0].update.$set.status, 'cancelled');
    assert.deepEqual(updates[1].query, {
      _id: REMINDER_ID,
      doctor: DOCTOR_ID,
      $or: [
        { patientResponse: '' },
        { patientResponse: null },
        { patientResponse: { $exists: false } },
      ],
    });
    assert.equal(updates[1].update.$set.status, 'scheduled');
    assert.equal(updates[1].update.$set.suggestedIntervalDays, 7);
    assert.equal(Object.hasOwn(updates[1].update.$set, 'patientResponse'), false);
    assert.equal(Object.hasOwn(updates[1].update.$set, 'respondedAt'), false);
  });

  it('refuses to replace an existing patient response when scheduling again', async (t) => {
    mockUser(t);
    setMock(t, Consultation, 'findById', async () => consultationFor());
    setMock(t, Appointment, 'findById', async () => appointmentFor());
    setMock(t, FollowUpReminder, 'findOne', async () => ({
      _id: REMINDER_ID,
      patientResponse: 'My symptoms are improving.',
    }));
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => assert.fail('Must not replace the response'));

    await withServer(async (base) => {
      const response = await fetch(base, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ consultationId: CONSULTATION_ID, dueAt: futureDate(3) }),
      });
      assert.equal(response.status, 409);
      const body = await response.json();
      assert.match(body.message, /already has a patient response/i);
    });
  });

  it('refuses to reschedule a reminder after the patient has responded', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => null);
    setMock(t, FollowUpReminder, 'findOne', async () => ({
      _id: REMINDER_ID,
      doctor: DOCTOR_ID,
      patientResponse: 'Blood pressure is stable.',
    }));

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ dueAt: futureDate(7), note: 'New check-in' }),
      });
      assert.equal(response.status, 409);
      const body = await response.json();
      assert.match(body.message, /already has a patient response/i);
    });
  });

  it('cancels a responded reminder without deleting the response', async (t) => {
    mockUser(t);
    let captured;
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => {
      captured = { query, update };
      return { _id: REMINDER_ID, patientResponse: 'Still improving.', ...update.$set };
    });

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.patientResponse, 'Still improving.');
    });

    assert.equal(captured.update.$set.status, 'cancelled');
    assert.equal(Object.hasOwn(captured.update.$set, 'patientResponse'), false);
    assert.equal(Object.hasOwn(captured.update.$set, 'respondedAt'), false);
  });

  it('rejects rescheduling from another doctor and another patient cannot access doctor lists', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => null);
    setMock(t, FollowUpReminder, 'findOne', async () => null);

    await withServer(async (base) => {
      const otherDoctor = await fetch(`${base}/${REMINDER_ID}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenFor(OTHER_DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ dueAt: futureDate(7) }),
      });
      assert.equal(otherDoctor.status, 404);

      const patientDoctorList = await fetch(`${base}/doctor`, {
        headers: { Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}` },
      });
      assert.equal(patientDoctorList.status, 403);
    });
  });

  it('scopes patient and doctor follow-up lists to the authenticated account', async (t) => {
    mockUser(t);
    const queries = [];
    setMock(t, FollowUpReminder, 'find', (query) => {
      queries.push(query);
      return chain([]);
    });

    await withServer(async (base) => {
      const patientList = await fetch(`${base}/mine`, {
        headers: { Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}` },
      });
      assert.equal(patientList.status, 200);

      const doctorList = await fetch(`${base}/doctor`, {
        headers: { Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}` },
      });
      assert.equal(doctorList.status, 200);
    });

    assert.deepEqual(queries[0], {
      patient: PATIENT_ID,
      status: { $ne: 'cancelled' },
    });
    assert.deepEqual(queries[1], { doctor: DOCTOR_ID });
  });

  it('accepts a patient response after delivery and exposes it to the assigned doctor', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async () => ({ _id: REMINDER_ID, patient: PATIENT_ID, status: 'delivered' }));
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => ({
      _id: REMINDER_ID,
      ...update.$set,
    }));
    setMock(t, FollowUpReminder, 'find', () => chain([{
      _id: REMINDER_ID,
      patient: { name: 'Test Patient' },
      patientResponse: 'Blood pressure is 120/80.',
      status: 'responded',
    }]));

    await withServer(async (base) => {
      const headers = {
        Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
        'Content-Type': 'application/json',
      };
      const response = await fetch(`${base}/${REMINDER_ID}/respond`, {
        method: 'POST', headers, body: JSON.stringify({ response: 'Blood pressure is 120/80.' }),
      });
      assert.equal(response.status, 200);

      const doctorView = await fetch(`${base}/doctor`, {
        headers: { Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}` },
      });
      assert.equal(doctorView.status, 200);
      const reminders = await doctorView.json();
      assert.equal(reminders[0].patientResponse, 'Blood pressure is 120/80.');
    });
  });

  it('rejects a response before the check-in is delivered', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async () => ({ _id: REMINDER_ID, patient: PATIENT_ID, status: 'scheduled' }));
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => assert.fail('Must not save early response'));

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/respond`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ response: 'Feeling better.' }),
      });
      assert.equal(response.status, 409);
    });
  });
});

describe('follow-up scheduler', () => {
  it('persists delivery atomically and does not deliver the same reminder twice', async (t) => {
    let findCalls = 0;
    const updateCalls = [];
    setMock(t, FollowUpReminder, 'find', () => {
      findCalls += 1;
      return chain(findCalls === 1 ? [{ _id: 'reminder-1' }, { _id: 'reminder-2' }] : []);
    });
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => {
      updateCalls.push({ query, update });
      if (query._id === 'reminder-1') {
        return { _id: 'reminder-1', ...update.$set };
      }
      return null;
    });

    const current = new Date('2030-01-01T09:00:00.000Z');
    const scheduler = createFollowUpScheduler({
      Reminder: FollowUpReminder,
      now: () => current,
      logger: { warn() {} },
    });

    const first = await scheduler.runOnce();
    const second = await scheduler.runOnce();

    assert.equal(first.delivered, 1);
    assert.equal(second.delivered, 0);
    assert.equal(updateCalls.length, 2);
    assert.deepEqual(updateCalls[0].query, {
      _id: 'reminder-1',
      status: 'scheduled',
      dueAt: { $lte: current },
    });
    assert.equal(updateCalls[0].update.$set.status, 'delivered');
    assert.equal(updateCalls[0].update.$set.deliveredAt, current);
  });

  it('notifies the scheduler callback exactly once with the claimed reminder', async (t) => {
    let findCalls = 0;
    setMock(t, FollowUpReminder, 'find', () => {
      findCalls += 1;
      return chain(findCalls === 1 ? [{ _id: 'reminder-1' }] : []);
    });
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => ({
      _id: query._id,
      patient: PATIENT_ID,
      ...update.$set,
    }));

    const delivered = [];
    const scheduler = createFollowUpScheduler({
      Reminder: FollowUpReminder,
      now: () => new Date('2030-01-01T09:00:00.000Z'),
      logger: { warn() {} },
      onDelivered: async (reminder) => { delivered.push(reminder); },
    });

    await scheduler.runOnce();
    await scheduler.runOnce();

    assert.equal(delivered.length, 1);
    assert.equal(delivered[0]._id, 'reminder-1');
    assert.equal(delivered[0].patient, PATIENT_ID);
    assert.equal(delivered[0].status, 'delivered');
  });
});

describe('demo follow-up mode', () => {
  it('computes a server-side 30-second due time and preserves real intervals', () => {
    const now = new Date('2030-01-01T09:00:00.000Z');

    const demo = validateFollowUpSchedule({ demo: true, note: 'Demo check-in' }, now);
    assert.equal(demo.valid, true);
    assert.equal(demo.demo, true);
    assert.equal(demo.dueAt.getTime(), now.getTime() + DEMO_DELAY_MS);
    assert.equal(demo.suggestedIntervalDays, null);

    const oneDay = validateFollowUpSchedule({
      dueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      intervalDays: 1,
    }, now);
    assert.equal(oneDay.valid, true);
    assert.equal(oneDay.demo, false);
    assert.equal(oneDay.suggestedIntervalDays, 1);

    const twoDays = validateFollowUpSchedule({
      dueAt: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      intervalDays: 2,
    }, now);
    assert.equal(twoDays.valid, true);
    assert.equal(twoDays.demo, false);
    assert.equal(twoDays.suggestedIntervalDays, 2);
  });

  it('persists demo scheduling through the existing doctor endpoint', async (t) => {
    mockUser(t);
    setMock(t, Consultation, 'findById', async () => consultationFor());
    setMock(t, Appointment, 'findById', async () => appointmentFor());
    setMock(t, FollowUpReminder, 'findOne', async () => null);
    let captured;
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update, options) => {
      captured = { query, update, options };
      return { _id: REMINDER_ID, ...update.$set };
    });

    const before = Date.now();
    await withServer(async (base) => {
      const response = await fetch(base, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          consultationId: CONSULTATION_ID,
          demo: true,
          dueAt: futureDate(10),
          note: 'Demo follow-up message.',
        }),
      });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.demo, true);
      assert.equal(body.patient, PATIENT_ID);
      assert.equal(body.doctor, DOCTOR_ID);
    });

    assert.equal(captured.update.$set.demo, true);
    assert.equal(captured.update.$set.suggestedIntervalDays, null);
    assert.equal(captured.update.$set.status, 'scheduled');
    const scheduledAt = new Date(captured.update.$set.dueAt).getTime();
    assert.ok(scheduledAt >= before + DEMO_DELAY_MS - 1000);
    assert.ok(scheduledAt <= Date.now() + DEMO_DELAY_MS + 1000);
  });

  it('acknowledges only the patient-owned delivered notification', async (t) => {
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({
        _id: id,
        role: id === DOCTOR_ID ? 'doctor' : 'patient',
      }),
    }));
    let updateQuery;
    setMock(t, FollowUpReminder, 'findOne', async (query) => (
      query.patient === PATIENT_ID
        ? { _id: REMINDER_ID, patient: PATIENT_ID, status: 'delivered' }
        : null
    ));
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => {
      updateQuery = query;
      return { _id: REMINDER_ID, ...update.$set, status: 'delivered' };
    });

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}` },
      });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.ok(body.acknowledgedAt);

      const otherPatient = await fetch(`${base}/${REMINDER_ID}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenFor(OTHER_DOCTOR_ID, 'patient')}` },
      });
      assert.equal(otherPatient.status, 404);

      const doctorAttempt = await fetch(`${base}/${REMINDER_ID}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}` },
      });
      assert.equal(doctorAttempt.status, 403);
    });

    assert.deepEqual(updateQuery, {
      _id: REMINDER_ID,
      patient: PATIENT_ID,
      status: { $in: ['delivered', 'responded'] },
    });
  });

  it('refuses to acknowledge a follow-up that is not delivered yet', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async () => ({
      _id: REMINDER_ID,
      patient: PATIENT_ID,
      status: 'scheduled',
    }));
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async () => assert.fail('Must not acknowledge early'));

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}` },
      });
      assert.equal(response.status, 409);
    });
  });
});

describe('follow-up conversation messaging', () => {
  const reminderFor = (overrides = {}) => ({
    _id: REMINDER_ID,
    consultation: CONSULTATION_ID,
    appointment: APPOINTMENT_ID,
    patient: PATIENT_ID,
    doctor: DOCTOR_ID,
    status: 'delivered',
    ...overrides,
  });

  it('stores a patient message in MongoDB and increments the doctor unread count', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async (query) => (
      query.patient === PATIENT_ID ? reminderFor() : null
    ));
    let capturedUpdate;
    setMock(t, FollowUpReminder, 'updateOne', async (query, update) => {
      capturedUpdate = { query, update };
    });
    let capturedMessage;
    setMock(t, FollowUpMessage, 'create', async (payload) => {
      capturedMessage = payload;
      return { _id: 'message-1', ...payload, createdAt: new Date() };
    });

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: '  I still have a headache in the evening.  ' }),
      });
      assert.equal(response.status, 201);
      const body = await response.json();
      assert.equal(body.senderRole, 'patient');
      assert.equal(body.text, 'I still have a headache in the evening.');
    });

    assert.equal(capturedMessage.reminder, REMINDER_ID);
    assert.equal(capturedMessage.consultation, CONSULTATION_ID);
    assert.equal(capturedMessage.patient, PATIENT_ID);
    assert.equal(capturedMessage.doctor, DOCTOR_ID);
    assert.equal(capturedMessage.sender, PATIENT_ID);
    assert.deepEqual(capturedUpdate.query, { _id: REMINDER_ID });
    assert.equal(capturedUpdate.update.$set.status, 'responded');
    assert.equal(capturedUpdate.update.$set.lastMessageBy, 'patient');
    assert.equal(capturedUpdate.update.$set.lastMessageText, 'I still have a headache in the evening.');
    assert.equal(capturedUpdate.update.$inc.unreadForDoctor, 1);
  });

  it('stores a doctor reply and increments only the patient unread count', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async (query) => (
      query.doctor === DOCTOR_ID ? reminderFor({ status: 'responded' }) : null
    ));
    let capturedUpdate;
    setMock(t, FollowUpReminder, 'updateOne', async (query, update) => {
      capturedUpdate = { query, update };
    });
    let capturedMessage;
    setMock(t, FollowUpMessage, 'create', async (payload) => {
      capturedMessage = payload;
      return { _id: 'message-2', ...payload };
    });

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(DOCTOR_ID, 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: 'Please check your blood pressure again tomorrow.' }),
      });
      assert.equal(response.status, 201);
      const body = await response.json();
      assert.equal(body.senderRole, 'doctor');
    });

    assert.equal(capturedMessage.sender, DOCTOR_ID);
    assert.deepEqual(capturedUpdate.query, { _id: REMINDER_ID });
    assert.equal(capturedUpdate.update.$set.lastMessageBy, 'doctor');
    assert.equal(capturedUpdate.update.$inc.unreadForPatient, 1);
    assert.equal(Object.hasOwn(capturedUpdate.update.$set, 'status'), false);
  });

  it('rejects blank messages and messages over the length limit', async (t) => {
    mockUser(t);
    setMock(t, FollowUpMessage, 'create', async () => assert.fail('Must not store invalid messages'));

    await withServer(async (base) => {
      const headers = {
        Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
        'Content-Type': 'application/json',
      };
      const blank = await fetch(`${base}/${REMINDER_ID}/messages`, {
        method: 'POST', headers, body: JSON.stringify({ text: '   ' }),
      });
      assert.equal(blank.status, 400);

      const tooLong = await fetch(`${base}/${REMINDER_ID}/messages`, {
        method: 'POST', headers, body: JSON.stringify({ text: 'x'.repeat(2001) }),
      });
      assert.equal(tooLong.status, 400);
    });
  });

  it('does not open conversations that are scheduled or owned by someone else', async (t) => {
    mockUser(t);
    setMock(t, FollowUpMessage, 'create', async () => assert.fail('Must not store messages'));
    let reminder = reminderFor({ status: 'scheduled' });
    setMock(t, FollowUpReminder, 'findOne', async (query) => (
      query.patient === PATIENT_ID ? reminder : null
    ));

    await withServer(async (base) => {
      const headers = {
        Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
        'Content-Type': 'application/json',
      };
      const early = await fetch(`${base}/${REMINDER_ID}/messages`, {
        method: 'POST', headers, body: JSON.stringify({ text: 'Too early.' }),
      });
      assert.equal(early.status, 409);

      reminder = reminderFor();
      const otherPatient = await fetch(`${base}/${REMINDER_ID}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(OTHER_DOCTOR_ID, 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: 'Not my follow-up.' }),
      });
      assert.equal(otherPatient.status, 404);
    });
  });

  it('returns only messages from the authenticated conversation and marks them read', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async (query) => (
      query.patient === PATIENT_ID ? reminderFor() : null
    ));
    let readFilter;
    setMock(t, FollowUpMessage, 'updateMany', async (filter, update) => {
      readFilter = { filter, update };
    });
    setMock(t, FollowUpReminder, 'updateOne', async () => {});
    let messageFilter;
    setMock(t, FollowUpMessage, 'find', (filter) => {
      messageFilter = filter;
      return chain([
        { _id: 'message-1', senderRole: 'patient', text: 'Hello' },
        { _id: 'message-2', senderRole: 'doctor', text: 'Please monitor it.' },
      ]);
    });

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/messages`, {
        headers: { Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}` },
      });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.deepEqual(body.map((message) => message._id), ['message-1', 'message-2']);
    });

    assert.deepEqual(messageFilter, { reminder: REMINDER_ID });
    assert.deepEqual(readFilter.filter, {
      reminder: REMINDER_ID,
      senderRole: { $ne: 'patient' },
      readAt: null,
    });
  });

  it('marks doctor messages read when the patient acknowledges a message notification', async (t) => {
    mockUser(t);
    setMock(t, FollowUpReminder, 'findOne', async () => ({
      _id: REMINDER_ID,
      patient: PATIENT_ID,
      status: 'responded',
      acknowledgedAt: null,
    }));
    let reminderUpdate;
    setMock(t, FollowUpReminder, 'findOneAndUpdate', async (query, update) => {
      reminderUpdate = update;
      return { _id: REMINDER_ID, status: 'responded', ...update.$set };
    });
    let messageFilter;
    setMock(t, FollowUpMessage, 'updateMany', async (filter) => {
      messageFilter = filter;
    });

    await withServer(async (base) => {
      const response = await fetch(`${base}/${REMINDER_ID}/acknowledge`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor(PATIENT_ID, 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ markMessagesRead: true }),
      });
      assert.equal(response.status, 200);
    });

    assert.equal(reminderUpdate.$set.unreadForPatient, 0);
    assert.deepEqual(messageFilter, {
      reminder: REMINDER_ID,
      senderRole: 'doctor',
      readAt: null,
    });
  });
});
