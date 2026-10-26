process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const authRoutes = require('../routes/authRoutes');
const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { JWT_SECRET } = require('../config/jwt');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  return app;
}

async function withServer(run) {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));

  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}/api/auth`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function restoreModelMethods(t, replacements) {
  for (const [model, methods] of replacements) {
    const originals = Object.fromEntries(
      Object.keys(methods).map((method) => [method, model[method]])
    );
    Object.assign(model, methods);
    t.after(() => Object.assign(model, originals));
  }
}

describe('auth routes', () => {
  it('routes public registration through the patient-only handler', async (t) => {
    let userCreateCalls = 0;
    const createdPatients = [];
    restoreModelMethods(t, [
      [User, {
        findOne: async () => null,
        create: async (values) => {
          userCreateCalls += 1;
          return { _id: 'patient-route-id', ...values };
        },
      }],
      [Patient, {
        create: async (values) => createdPatients.push(values),
      }],
    ]);

    await withServer(async (baseUrl) => {
      for (const role of ['doctor', 'admin']) {
        const response = await fetch(baseUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Role Probe',
            email: `${role}@example.test`,
            password: 'test-password',
            role,
            specialization: 'General Medicine',
            experience: 8,
          }),
        });

        assert.equal(response.status, 403);
      }

      assert.equal(userCreateCalls, 0);

      const patientResponse = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Patient Signup',
          email: 'patient@example.test',
          password: 'test-password',
          role: 'patient',
        }),
      });
      const patientBody = await patientResponse.json();

      assert.equal(patientResponse.status, 201);
      assert.equal(patientBody.role, 'patient');
      assert.equal(userCreateCalls, 1);
      assert.equal(createdPatients.length, 1);
      assert.equal(createdPatients[0].user, 'patient-route-id');
    });
  });

  it('authenticates a doctor and returns the doctor profile from /me', async (t) => {
    const doctorProfile = { specialization: 'General Medicine', experience: 8 };
    let doctorLookupUserId;
    restoreModelMethods(t, [
      [User, {
        findById: (id) => ({
          select: async () => ({ _id: id, role: 'doctor', name: 'Doctor User' }),
        }),
      }],
      [Doctor, {
        findOne: async (query) => {
          doctorLookupUserId = query.user;
          return doctorProfile;
        },
      }],
    ]);

    const token = jwt.sign({ id: 'doctor-route-id', role: 'doctor' }, JWT_SECRET, {
      expiresIn: '1m',
    });

    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.user.role, 'doctor');
      assert.deepEqual(body.profile, doctorProfile);
      assert.equal(doctorLookupUserId, 'doctor-route-id');
    });
  });
});