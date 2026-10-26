import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_TOKEN_KEY,
  applySessionToken,
  getSessionToken,
  readStoredToken,
  setSessionToken,
  tokenFromStorageEvent,
} from './authSession.js';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    has: (key) => values.has(key),
  };
}

describe('auth session token consistency', () => {
  it('keeps the request token and stored token in sync when switching accounts', () => {
    const storage = createStorage();

    applySessionToken('patient-token', storage);
    assert.equal(getSessionToken(), 'patient-token');
    assert.equal(readStoredToken(storage), 'patient-token');

    applySessionToken('doctor-token', storage);
    assert.equal(getSessionToken(), 'doctor-token');
    assert.equal(readStoredToken(storage), 'doctor-token');

    applySessionToken(null, storage);
    assert.equal(getSessionToken(), null);
    assert.equal(readStoredToken(storage), null);
    assert.equal(storage.has(AUTH_TOKEN_KEY), false);
  });

  it('adopts token changes made by another tab and ignores unrelated storage events', () => {
    setSessionToken('patient-token');

    assert.equal(
      tokenFromStorageEvent({ key: AUTH_TOKEN_KEY, newValue: 'doctor-token' }, getSessionToken()),
      'doctor-token'
    );
    assert.equal(
      tokenFromStorageEvent({ key: AUTH_TOKEN_KEY, newValue: null }, 'doctor-token'),
      null
    );
    assert.equal(
      tokenFromStorageEvent({ key: 'unrelated-key', newValue: 'other-value' }, 'patient-token'),
      'patient-token'
    );

    setSessionToken(null);
  });

  it('handles unavailable storage without losing the in-memory session', () => {
    const unavailableStorage = {
      getItem: () => { throw new Error('storage unavailable'); },
      setItem: () => { throw new Error('storage unavailable'); },
      removeItem: () => { throw new Error('storage unavailable'); },
    };

    assert.equal(readStoredToken(unavailableStorage), null);
    assert.equal(applySessionToken('patient-token', unavailableStorage), 'patient-token');
    assert.equal(getSessionToken(), 'patient-token');

    setSessionToken(null);
  });
});
