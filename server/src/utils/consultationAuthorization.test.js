process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const consultationRoutes = require('../routes/consultationRoutes');
const appointmentRoutes = require('../routes/appointmentRoutes');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Consultation = require('../models/Consultation');
const MedicalRecord = require('../models/MedicalRecord');
const { JWT_SECRET } = require('../config/jwt');

const PATIENT_ID = '507f1f77bcf86cd799439011';
const DOCTOR_ID = '507f1f77bcf86cd799439012';
const OTHER_DOCTOR_ID = '507f1f77bcf86cd799439013';
const APPOINTMENT_ID = '507f1f77bcf86cd799439014';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/consultations', consultationRoutes);
  app.use('/api/appointments', appointmentRoutes);
  return app;
}

async function withServer(run) {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));

  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}`);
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

function mockUser(t, roleFor) {
  setMock(t, User, 'findById', (id) => ({
    select: async () => ({
      _id: id,
      role: typeof roleFor === 'function' ? roleFor(id) : roleFor,
    }),
  }));
}

function tokenFor(id, role) {
  return jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1m' });
}

function request(base, path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body) {
    headers['Content-Type'] = 'application/json';
  }

  return fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function appointmentFor(overrides = {}) {
  return {
    _id: APPOINTMENT_ID,
    patient: PATIENT_ID,
    doctor: DOCTOR_ID,
    status: 'confirmed',
    save: async function () {
      this.saved = true;
    },
    ...overrides,
  };
}

describe('consultation authorization', () => {
  it('rejects unauthenticated consultation creation', async () => {
    await withServer(async (base) => {
      const res = await request(base, '/api/consultations', {
        method: 'POST',
        body: { appointmentId: APPOINTMENT_ID },
      });

      assert.equal(res.status, 401);
    });
  });

  it('rejects a patient creating a consultation', async (t) => {
    mockUser(t, 'patient');
    setMock(t, Appointment, 'findById', async () => appointmentFor());
    setMock(t, Consultation, 'create', async () => assert.fail('Consultation must not be created'));
    setMock(t, MedicalRecord, 'create', async () => assert.fail('Medical record must not be created'));
    const token = tokenFor(PATIENT_ID, 'patient');

    await withServer(async (base) => {
      const res = await request(base, '/api/consultations', {
        method: 'POST',
        token,
        body: { appointmentId: APPOINTMENT_ID },
      });

      assert.equal(res.status, 403);
    });
  });

  it('rejects a doctor using another doctor\'s appointment', async (t) => {
    mockUser(t, 'doctor');
    setMock(t, Appointment, 'findById', async () => appointmentFor({ doctor: OTHER_DOCTOR_ID }));
    setMock(t, Consultation, 'create', async () => assert.fail('Consultation must not be created'));
    setMock(t, MedicalRecord, 'create', async () => assert.fail('Medical record must not be created'));
    const token = tokenFor(DOCTOR_ID, 'doctor');

    await withServer(async (base) => {
      const res = await request(base, '/api/consultations', {
        method: 'POST',
        token,
        body: { appointmentId: APPOINTMENT_ID },
      });

      assert.equal(res.status, 403);
    });
  });

  it('returns 404 for a missing or invalid appointment', async (t) => {
    mockUser(t, 'doctor');
    setMock(t, Appointment, 'findById', async () => null);
    setMock(t, Appointment, 'findOne', async () => null);
    setMock(t, Consultation, 'create', async () => assert.fail('Consultation must not be created'));
    const token = tokenFor(DOCTOR_ID, 'doctor');

    await withServer(async (base) => {
      const missing = await request(base, '/api/consultations', {
        method: 'POST',
        token,
        body: { appointmentId: APPOINTMENT_ID },
      });
      const invalid = await request(base, '/api/consultations', {
        method: 'POST',
        token,
        body: { appointmentId: 'not-an-appointment-id' },
      });

      assert.equal(missing.status, 404);
      assert.equal(invalid.status, 404);
    });
  });

  it('rejects an appointment with missing participant associations', async (t) => {
    mockUser(t, 'doctor');
    setMock(t, Appointment, 'findById', async () => appointmentFor({ patient: null }));
    setMock(t, Consultation, 'create', async () => assert.fail('Consultation must not be created'));
    const token = tokenFor(DOCTOR_ID, 'doctor');

    await withServer(async (base) => {
      const res = await request(base, '/api/consultations', {
        method: 'POST',
        token,
        body: { appointmentId: APPOINTMENT_ID },
      });

      assert.equal(res.status, 409);
    });
  });

  it('rejects an appointment that is not confirmed', async (t) => {
    mockUser(t, 'doctor');
    let status = 'pending';
    setMock(t, Appointment, 'findById', async () => appointmentFor({ status }));
    setMock(t, Consultation, 'create', async () => assert.fail('Consultation must not be created'));
    const token = tokenFor(DOCTOR_ID, 'doctor');

    await withServer(async (base) => {
      for (const value of ['pending', 'completed', 'cancelled']) {
        status = value;
        const res = await request(base, '/api/consultations', {
          method: 'POST',
          token,
          body: { appointmentId: APPOINTMENT_ID },
        });

        assert.equal(res.status, 409);
      }
    });
  });

  it('allows the assigned doctor and derives patient/doctor from the database and token', async (t) => {
    mockUser(t, 'doctor');
    const appointment = appointmentFor();
    let consultationInput;
    let medicalRecordInput;
    setMock(t, Appointment, 'findById', async () => appointment);
    setMock(t, Consultation, 'create', async (input) => {
      consultationInput = input;
      return { _id: 'consultation-1', ...input };
    });
    setMock(t, MedicalRecord, 'create', async (input) => {
      medicalRecordInput = input;
      return { _id: 'record-1', ...input };
    });
    const token = tokenFor(DOCTOR_ID, 'doctor');

    await withServer(async (base) => {
      const res = await request(base, '/api/consultations', {
        method: 'POST',
        token,
        body: {
          appointmentId: APPOINTMENT_ID,
          patient: OTHER_DOCTOR_ID,
          doctor: OTHER_DOCTOR_ID,
          symptoms: 'Fever',
          diagnosis: 'Viral infection',
          notes: 'Rest and fluids',
          prescription: 'Paracetamol',
        },
      });

      assert.equal(res.status, 201);
      assert.equal(consultationInput.appointment, APPOINTMENT_ID);
      assert.equal(consultationInput.doctor, DOCTOR_ID);
      assert.equal(consultationInput.patient, PATIENT_ID);
      assert.equal(medicalRecordInput.doctor, DOCTOR_ID);
      assert.equal(medicalRecordInput.patient, PATIENT_ID);
      assert.equal(appointment.status, 'completed');
      assert.equal(appointment.saved, true);
    });
  });

  it('rejects direct appointment updates that try to mark it completed', async (t) => {
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({
        _id: id,
        role: id === PATIENT_ID ? 'patient' : 'doctor',
      }),
    }));
    setMock(t, Appointment, 'findById', async () => appointmentFor());
    let updateCalled = false;
    setMock(t, Appointment, 'findOneAndUpdate', async () => {
      updateCalled = true;
      return null;
    });

    await withServer(async (base) => {
      const attempts = [
        { token: tokenFor(PATIENT_ID, 'patient'), expectedStatus: 409 },
        { token: tokenFor(OTHER_DOCTOR_ID, 'doctor'), expectedStatus: 403 },
        { token: tokenFor(DOCTOR_ID, 'doctor'), expectedStatus: 409 },
      ];

      for (const attempt of attempts) {
        const res = await request(base, `/api/appointments/${APPOINTMENT_ID}`, {
          method: 'PATCH',
          token: attempt.token,
          body: { status: 'completed' },
        });

        assert.equal(res.status, attempt.expectedStatus);
      }

      assert.equal(updateCalled, false);
    });
  });
});
