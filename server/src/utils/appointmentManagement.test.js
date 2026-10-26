process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const appointmentRoutes = require('../routes/appointmentRoutes');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const { JWT_SECRET } = require('../config/jwt');
const { canUpdateAppointmentStatus } = require('./appointmentAccess');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/appointments', appointmentRoutes);
  return app;
}

async function withServer(run) {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));

  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}/api/appointments`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function setMock(t, model, method, replacement) {
  const original = model[method];
  model[method] = replacement;
  t.after(() => {
    model[method] = original;
  });
}

function queryChain(result) {
  return {
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

function tokenFor(id, role) {
  return jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1m' });
}

describe('appointment status permissions', () => {
  const patient = { _id: 'patient-1', role: 'patient' };
  const doctor = { _id: 'doctor-1', role: 'doctor' };
  const appointment = (status) => ({
    patient: patient._id,
    doctor: doctor._id,
    status,
  });

  it('allows only the transitions already offered by the product UI', () => {
    assert.equal(canUpdateAppointmentStatus(patient, appointment('pending'), 'cancelled').allowed, true);
    assert.equal(canUpdateAppointmentStatus(doctor, appointment('pending'), 'confirmed').allowed, true);
    assert.equal(canUpdateAppointmentStatus(doctor, appointment('pending'), 'cancelled').allowed, true);
    assert.equal(canUpdateAppointmentStatus(doctor, appointment('confirmed'), 'cancelled').allowed, true);
    assert.equal(canUpdateAppointmentStatus(doctor, appointment('confirmed'), 'completed').allowed, false);
  });

  it('rejects non-owner, invalid, and role-inappropriate transitions', () => {
    assert.equal(canUpdateAppointmentStatus({ _id: 'other', role: 'patient' }, appointment('pending'), 'cancelled').status, 403);
    assert.equal(canUpdateAppointmentStatus(patient, appointment('pending'), 'confirmed').status, 409);
    assert.equal(canUpdateAppointmentStatus(doctor, appointment('pending'), 'completed').status, 409);
    assert.equal(canUpdateAppointmentStatus(doctor, appointment('pending'), 'unknown').status, 400);
  });
});

describe('appointment routes', () => {
  it('requires authentication and scopes patient and doctor lists by identity', async (t) => {
    const receivedQueries = [];
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: id.startsWith('doctor') ? 'doctor' : 'patient' }),
    }));
    setMock(t, Appointment, 'find', (query) => {
      receivedQueries.push(query);
      return queryChain([]);
    });

    await withServer(async (baseUrl) => {
      const unauthenticated = await fetch(baseUrl);
      assert.equal(unauthenticated.status, 401);

      const patientResponse = await fetch(baseUrl, {
        headers: { Authorization: `Bearer ${tokenFor('patient-42', 'patient')}` },
      });
      assert.equal(patientResponse.status, 200);

      const doctorResponse = await fetch(baseUrl, {
        headers: { Authorization: `Bearer ${tokenFor('doctor-42', 'doctor')}` },
      });
      assert.equal(doctorResponse.status, 200);
    });

    assert.deepEqual(receivedQueries, [
      { patient: 'patient-42' },
      { doctor: 'doctor-42' },
    ]);
  });

  it('scopes detail lookup to the caller and does not update another patient appointment', async (t) => {
    const detailQueries = [];
    let updateCalls = 0;
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'patient' }),
    }));
    setMock(t, Appointment, 'findOne', (query) => {
      detailQueries.push(query);
      return queryChain(null);
    });
    setMock(t, Appointment, 'findById', async () => ({
      _id: 'appointment-1',
      patient: 'owner-patient',
      doctor: 'assigned-doctor',
      status: 'pending',
    }));
    setMock(t, Appointment, 'findOneAndUpdate', async () => {
      updateCalls += 1;
      return null;
    });

    await withServer(async (baseUrl) => {
      const headers = { Authorization: `Bearer ${tokenFor('other-patient', 'patient')}` };
      const detailResponse = await fetch(`${baseUrl}/appointment-1`, { headers });
      assert.equal(detailResponse.status, 404);

      const cancelResponse = await fetch(`${baseUrl}/appointment-1`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      assert.equal(cancelResponse.status, 403);
      assert.equal(updateCalls, 0);
    });

    assert.deepEqual(detailQueries, [{ _id: 'appointment-1', patient: 'other-patient' }]);
  });

  it('conditions permitted doctor confirmation on assigned identity and current status', async (t) => {
    let updateQuery;
    let updateValues;
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'doctor' }),
    }));
    setMock(t, Appointment, 'findById', async () => ({
      _id: 'appointment-2',
      patient: 'patient-1',
      doctor: 'doctor-7',
      status: 'pending',
    }));
    setMock(t, Appointment, 'findOneAndUpdate', (query, values) => {
      updateQuery = query;
      updateValues = values;
      return queryChain({ _id: 'appointment-2', status: 'confirmed' });
    });

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/appointment-2`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenFor('doctor-7', 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'confirmed' }),
      });
      assert.equal(response.status, 200);
    });

    assert.deepEqual(updateQuery, {
      _id: 'appointment-2',
      doctor: 'doctor-7',
      status: 'pending',
    });
    assert.deepEqual(updateValues, { $set: { status: 'confirmed' } });
  });

  it('allows a patient to cancel only their own pending appointment', async (t) => {
    let updateQuery;
    let updateValues;
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'patient' }),
    }));
    setMock(t, Appointment, 'findById', async () => ({
      _id: 'appointment-3',
      patient: 'patient-9',
      doctor: 'doctor-1',
      status: 'pending',
    }));
    setMock(t, Appointment, 'findOneAndUpdate', (query, values) => {
      updateQuery = query;
      updateValues = values;
      return queryChain({ _id: 'appointment-3', status: 'cancelled' });
    });

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/appointment-3`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenFor('patient-9', 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      assert.equal(response.status, 200);
    });

    assert.deepEqual(updateQuery, {
      _id: 'appointment-3',
      patient: 'patient-9',
      status: 'pending',
    });
    assert.deepEqual(updateValues, { $set: { status: 'cancelled' } });
  });
});