const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createRegisterHandler } = require('../controllers/registrationHandler');
const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { seedDatabase } = require('./seed');

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe('public registration role security', () => {
  it('rejects doctor and administrator roles without creating accounts', async () => {
    for (const role of ['doctor', 'admin']) {
      let userCreated = false;
      const handler = createRegisterHandler({
        User: {
          findOne: async () => null,
          create: async () => {
            userCreated = true;
          },
        },
        Patient: { create: async () => assert.fail('Patient profile must not be created') },
        generateToken: () => assert.fail('Token must not be issued'),
      });
      const res = createResponse();

      await handler({
        body: { name: 'New Account', email: 'new@example.test', password: 'not-a-secret', role },
      }, res, assert.fail);

      assert.equal(res.statusCode, 403);
      assert.equal(userCreated, false);
    }
  });

  it('registers a patient when the patient role is explicitly selected', async () => {
    const createdUsers = [];
    const createdPatients = [];
    const handler = createRegisterHandler({
      User: {
        findOne: async () => null,
        create: async (values) => {
          const user = { _id: 'patient-id', ...values };
          createdUsers.push(user);
          return user;
        },
      },
      Patient: { create: async (values) => createdPatients.push(values) },
      generateToken: (id, role) => `${role}:${id}`,
    });
    const res = createResponse();

    await handler({
      body: {
        name: ' Patient Name ',
        email: ' PATIENT@EXAMPLE.TEST ',
        password: 'password',
        role: 'patient',
      },
    }, res, assert.fail);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.role, 'patient');
    assert.equal(createdUsers[0].role, 'patient');
    assert.equal(createdUsers[0].name, 'Patient Name');
    assert.equal(createdUsers[0].email, 'patient@example.test');
    assert.equal(createdPatients.length, 1);
    assert.equal(createdPatients[0].user, 'patient-id');
  });

  it('continues trusted seed provisioning for doctor and administrator accounts', async (t) => {
    const originalFindOne = User.findOne;
    const originalUserCreate = User.create;
    const originalPatientCreate = Patient.create;
    const originalDoctorCreate = Doctor.create;
    const provisionedRoles = [];
    let nextId = 0;

    t.after(() => {
      User.findOne = originalFindOne;
      User.create = originalUserCreate;
      Patient.create = originalPatientCreate;
      Doctor.create = originalDoctorCreate;
    });

    User.findOne = async () => null;
    User.create = async (values) => {
      provisionedRoles.push(values.role);
      return { _id: `seed-user-${++nextId}`, ...values };
    };
    Patient.create = async () => ({});
    Doctor.create = async () => ({});

    await seedDatabase();

    assert.ok(provisionedRoles.includes('admin'));
    assert.equal(provisionedRoles.filter((role) => role === 'doctor').length, 3);
  });
});