process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const symptomCheckerRoutes = require('../routes/symptomCheckerRoutes');
const User = require('../models/User');
const { JWT_SECRET } = require('../config/jwt');
const {
  EMERGENCY_REPLY,
  containsEmergencySymptoms,
  containsUnsafeAdvice,
  getSymptomGuidance,
  validateSymptomRequest,
} = require('./symptomChecker');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));
  app.use('/api/symptom-checker', symptomCheckerRoutes);
  return app;
}

async function withServer(run) {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}/api/symptom-checker`);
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

function tokenFor(id, role) {
  return jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '1m' });
}

function setProviderEnv(t, values) {
  const original = {
    AI_BASE_URL: process.env.AI_BASE_URL,
    AI_MODEL: process.env.AI_MODEL,
    AI_API_KEY: process.env.AI_API_KEY,
  };
  Object.assign(process.env, values);
  for (const key of Object.keys(original)) {
    if (values[key] === undefined) delete process.env[key];
  }
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

describe('symptom checker validation and emergency screening', () => {
  it('requires a non-empty bounded message and valid bounded history', () => {
    assert.equal(validateSymptomRequest({ message: '  ' }).valid, false);
    assert.equal(validateSymptomRequest({ message: 'x'.repeat(2001) }).valid, false);
    assert.equal(validateSymptomRequest({ message: 'headache', history: [{ role: 'system', content: 'bad' }] }).valid, false);
    assert.equal(validateSymptomRequest({ message: 'headache', history: [] }).valid, true);
  });

  it('recognizes urgent symptoms and supplies immediate care guidance', () => {
    assert.equal(containsEmergencySymptoms('I have severe chest pain'), true);
    assert.equal(containsEmergencySymptoms("I can't catch my breath"), true);
    assert.equal(containsEmergencySymptoms('I may have taken an overdose'), true);
    assert.match(EMERGENCY_REPLY, /emergency department/i);
  });

  it('identifies overt diagnosis and medication instructions as unsafe model output', () => {
    assert.equal(containsUnsafeAdvice('You definitely have pneumonia.'), true);
    assert.equal(containsUnsafeAdvice('Take ibuprofen twice daily.'), true);
    assert.equal(containsUnsafeAdvice('Symptoms can have many causes.'), false);
  });
});

describe('symptom checker API', () => {
  it('requires authentication and only permits patient accounts', async (t) => {
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'doctor' }),
    }));

    await withServer(async (baseUrl) => {
      assert.equal((await fetch(baseUrl, { method: 'POST' })).status, 401);
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor('doctor-1', 'doctor')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'headache' }),
      });
      assert.equal(response.status, 403);
    });
  });

  it('rejects invalid and expired tokens', async () => {
    await withServer(async (baseUrl) => {
      for (const token of [
        'not-a-valid-token',
        jwt.sign({ id: 'patient-expired', role: 'patient' }, JWT_SECRET, { expiresIn: -1 }),
      ]) {
        const response = await fetch(baseUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message: 'headache' }),
        });
        assert.equal(response.status, 401);
      }
    });
  });

  it('returns emergency guidance without calling a configured provider', async (t) => {
    setProviderEnv(t, { AI_BASE_URL: undefined, AI_MODEL: undefined, AI_API_KEY: undefined });
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'patient' }),
    }));

    await withServer(async (baseUrl) => {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor('patient-1', 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'I have severe chest pain' }),
      });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.emergency, true);
      assert.match(body.reply, /emergency department/i);
    });
  });

  it('returns safe validation and missing-configuration errors', async (t) => {
    setProviderEnv(t, { AI_BASE_URL: undefined, AI_MODEL: undefined, AI_API_KEY: undefined });
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'patient' }),
    }));

    await withServer(async (baseUrl) => {
      const headers = {
        Authorization: `Bearer ${tokenFor('patient-2', 'patient')}`,
        'Content-Type': 'application/json',
      };
      const invalid = await fetch(baseUrl, {
        method: 'POST', headers, body: JSON.stringify({ message: '  ' }),
      });
      assert.equal(invalid.status, 400);

      const missingConfig = await fetch(baseUrl, {
        method: 'POST', headers, body: JSON.stringify({ message: 'A mild headache' }),
      });
      const body = await missingConfig.json();
      assert.equal(missingConfig.status, 503);
      assert.match(body.message, /not configured/i);
    });
  });

  it('does not expose upstream error details', async (t) => {
    const upstream = await new Promise((resolve) => {
      const server = require('http').createServer((req, res) => {
        req.resume();
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'private provider detail' }));
      }).listen(0, '127.0.0.1', () => resolve(server));
    });
    const { port } = upstream.address();
    setProviderEnv(t, {
      AI_BASE_URL: `http://127.0.0.1:${port}`,
      AI_MODEL: 'test-model',
      AI_API_KEY: 'test-only-key',
    });
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'patient' }),
    }));
    t.after(() => new Promise((resolve) => upstream.close(resolve)));

    await withServer(async (baseUrl) => {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor('patient-3', 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'A mild headache' }),
      });
      const body = await response.json();
      assert.equal(response.status, 502);
      assert.doesNotMatch(body.message, /private provider detail|test-only-key/i);
    });
  });

  it('uses the configured model and non-diagnostic instruction without forwarding unrelated data', async () => {
    let requestOptions;
    const reply = await require('./symptomChecker').getSymptomGuidance({
      message: 'I have had a mild headache since morning.',
      history: [{ role: 'assistant', content: 'When did it start?' }],
    }, {
      env: {
        AI_BASE_URL: 'https://ai.example.test/v1',
        AI_MODEL: 'health-model',
        AI_API_KEY: 'server-only-key',
      },
      fetchImpl: async (url, options) => {
        requestOptions = { url, options };
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'Could you share whether you have other symptoms?' } }] }),
        };
      },
    });

    const payload = JSON.parse(requestOptions.options.body);
    assert.equal(reply, 'Could you share whether you have other symptoms?');
    assert.equal(requestOptions.url, 'https://ai.example.test/v1/chat/completions');
    assert.equal(payload.model, 'health-model');
    assert.match(payload.messages[0].content, /never diagnose/i);
    assert.equal(payload.messages.at(-1).content, 'I have had a mild headache since morning.');
    assert.equal(requestOptions.options.headers.Authorization, 'Bearer server-only-key');
    assert.equal(Object.hasOwn(payload, 'user'), false);
  });

  it('replaces overt diagnosis or medication instructions from the provider', async () => {
    const safeReply = await require('./symptomChecker').getSymptomGuidance({ message: 'I have a headache.' }, {
      env: {
        AI_BASE_URL: 'https://ai.example.test/v1',
        AI_MODEL: 'health-model',
      },
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'You definitely have migraine. Take sumatriptan.' } }] }),
      }),
    });

    assert.match(safeReply, /cannot diagnose or recommend medication/i);
    assert.doesNotMatch(safeReply, /sumatriptan|definitely have migraine/i);
  });

  it('maps provider quota, authentication, timeout, and temporary failures safely', async () => {
    const env = { AI_BASE_URL: 'https://ai.example.test/v1', AI_MODEL: 'health-model', AI_API_KEY: 'server-only-key' };
    const request = () => ({ message: 'A mild headache' });

    await assert.rejects(
      () => getSymptomGuidance(request(), {
        env,
        retryDelayMs: 0,
        fetchImpl: async () => ({ ok: false, status: 429 }),
      }),
      (error) => error.status === 429 && error.code === 'rate_limited'
    );

    await assert.rejects(
      () => getSymptomGuidance(request(), {
        env,
        retryDelayMs: 0,
        fetchImpl: async () => ({ ok: false, status: 401 }),
      }),
      (error) => error.status === 503 && error.code === 'provider_auth'
    );

    await assert.rejects(
      () => getSymptomGuidance(request(), {
        env,
        retryDelayMs: 0,
        fetchImpl: async () => {
          const error = new Error('private timeout details');
          error.name = 'TimeoutError';
          throw error;
        },
      }),
      (error) => error.status === 504 && error.code === 'timeout' && !/private timeout details/.test(error.message)
    );
  });

  it('retries a temporary provider failure once and does not retry authentication failures', async () => {
    const env = { AI_BASE_URL: 'https://ai.example.test/v1', AI_MODEL: 'health-model', AI_API_KEY: 'server-only-key' };
    let temporaryAttempts = 0;
    const reply = await getSymptomGuidance({ message: 'A mild headache' }, {
      env,
      retryDelayMs: 0,
      fetchImpl: async () => {
        temporaryAttempts += 1;
        if (temporaryAttempts === 1) return { ok: false, status: 503 };
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'Please monitor your symptoms.' } }] }),
        };
      },
    });
    assert.equal(temporaryAttempts, 2);
    assert.equal(reply, 'Please monitor your symptoms.');

    let authAttempts = 0;
    await assert.rejects(
      () => getSymptomGuidance({ message: 'A mild headache' }, {
        env,
        retryDelayMs: 0,
        fetchImpl: async () => {
          authAttempts += 1;
          return { ok: false, status: 403 };
        },
      }),
      (error) => error.code === 'provider_auth'
    );
    assert.equal(authAttempts, 1);
  });

  it('uses bounded exponential backoff with jitter for retryable provider failures', async () => {
    const delays = [];
    let attempts = 0;
    const env = { AI_BASE_URL: 'https://ai.example.test/v1', AI_MODEL: 'health-model', AI_API_KEY: 'server-only-key' };

    await assert.rejects(
      () => getSymptomGuidance({ message: 'A mild headache' }, {
        env,
        retryDelayMs: 100,
        maxRetryDurationMs: 10_000,
        random: () => 0.5,
        sleepImpl: async (delay) => { delays.push(delay); },
        fetchImpl: async () => {
          attempts += 1;
          return { ok: false, status: 503 };
        },
      }),
      (error) => error.status === 502 && error.code === 'provider_unavailable'
    );

    assert.equal(attempts, 4);
    assert.deepEqual(delays, [100, 200, 400]);
  });

  it('respects Retry-After for transient provider responses', async () => {
    const delays = [];
    let attempts = 0;
    const env = { AI_BASE_URL: 'https://ai.example.test/v1', AI_MODEL: 'health-model', AI_API_KEY: 'server-only-key' };

    const reply = await getSymptomGuidance({ message: 'A mild headache' }, {
      env,
      retryDelayMs: 1,
      maxRetryDurationMs: 10_000,
      sleepImpl: async (delay) => { delays.push(delay); },
      fetchImpl: async () => {
        attempts += 1;
        if (attempts === 1) {
          return {
            ok: false,
            status: 503,
            headers: { get: (name) => (name.toLowerCase() === 'retry-after' ? '2' : null) },
          };
        }
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'Please monitor your symptoms.' } }] }),
        };
      },
    });

    assert.equal(attempts, 2);
    assert.deepEqual(delays, [2000]);
    assert.equal(reply, 'Please monitor your symptoms.');
  });

  it('stops retrying when Retry-After exceeds the retry budget', async () => {
    let attempts = 0;
    let slept = false;
    const env = { AI_BASE_URL: 'https://ai.example.test/v1', AI_MODEL: 'health-model', AI_API_KEY: 'server-only-key' };

    await assert.rejects(
      () => getSymptomGuidance({ message: 'A mild headache' }, {
        env,
        retryDelayMs: 1,
        maxRetryDurationMs: 1000,
        sleepImpl: async () => { slept = true; },
        fetchImpl: async () => {
          attempts += 1;
          return {
            ok: false,
            status: 429,
            headers: { get: (name) => (name.toLowerCase() === 'retry-after' ? '5' : null) },
          };
        },
      }),
      (error) => error.status === 429 && error.code === 'rate_limited'
    );

    assert.equal(attempts, 1);
    assert.equal(slept, false);
  });

  it('does not retry permanent client errors', async () => {
    let attempts = 0;
    const env = { AI_BASE_URL: 'https://ai.example.test/v1', AI_MODEL: 'health-model', AI_API_KEY: 'server-only-key' };

    await assert.rejects(
      () => getSymptomGuidance({ message: 'A mild headache' }, {
        env,
        retryDelayMs: 0,
        sleepImpl: async () => assert.fail('Permanent errors must not be retried'),
        fetchImpl: async () => {
          attempts += 1;
          return { ok: false, status: 400 };
        },
      }),
      (error) => error.status === 503 && error.code === 'provider_rejected'
    );

    assert.equal(attempts, 1);
  });

  it('rate limits repeated requests per authenticated account', async (t) => {
    setProviderEnv(t, { AI_BASE_URL: undefined, AI_MODEL: undefined, AI_API_KEY: undefined });
    setMock(t, User, 'findById', (id) => ({
      select: async () => ({ _id: id, role: 'patient' }),
    }));

    await withServer(async (baseUrl) => {
      const request = () => fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenFor('patient-rate-limit', 'patient')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'A mild headache' }),
      });

      for (let index = 0; index < 8; index += 1) {
        assert.equal((await request()).status, 503);
      }
      assert.equal((await request()).status, 429);
    });
  });
});