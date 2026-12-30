import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_TOKEN_KEY,
  applySessionToken,
  clearSessionTokenIfCurrent,
  getSessionToken,
  readStoredToken,
  setSessionToken,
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

describe('tab-scoped auth session tokens', () => {
  it('keeps the active request token and session storage in sync', () => {
    const storage = createStorage();

    assert.equal(applySessionToken('patient-token', storage), 'patient-token');
    assert.equal(getSessionToken(), 'patient-token');
    assert.equal(readStoredToken(storage), 'patient-token');

    assert.equal(applySessionToken('doctor-token', storage), 'doctor-token');
    assert.equal(getSessionToken(), 'doctor-token');
    assert.equal(readStoredToken(storage), 'doctor-token');

    assert.equal(applySessionToken(null, storage), null);
    assert.equal(getSessionToken(), null);
    assert.equal(readStoredToken(storage), null);
    assert.equal(storage.has(AUTH_TOKEN_KEY), false);
  });

  it('uses sessionStorage rather than shared localStorage by default', () => {
    const originalWindow = globalThis.window;
    const sessionStorage = createStorage();
    const localStorage = createStorage();
    globalThis.window = { sessionStorage, localStorage };

    try {
      applySessionToken('tab-token');
      assert.equal(sessionStorage.getItem(AUTH_TOKEN_KEY), 'tab-token');
      assert.equal(localStorage.getItem(AUTH_TOKEN_KEY), null);
      applySessionToken(null);
      assert.equal(sessionStorage.getItem(AUTH_TOKEN_KEY), null);
      assert.equal(localStorage.getItem(AUTH_TOKEN_KEY), null);
    } finally {
      if (originalWindow === undefined) delete globalThis.window;
      else globalThis.window = originalWindow;
    }
  });

  it('isolates login, refresh, logout, and stale 401 handling between tabs', async () => {
    const doctorStorage = createStorage();
    const patientStorage = createStorage();
    const doctorTab = await import('./authSession.js?tab=doctor');
    const patientTab = await import('./authSession.js?tab=patient');

    doctorTab.setSessionToken(doctorTab.readStoredToken(doctorStorage));
    patientTab.setSessionToken(patientTab.readStoredToken(patientStorage));

    assert.equal(doctorTab.applySessionToken('doctor-token', doctorStorage), 'doctor-token');
    assert.equal(patientTab.applySessionToken('patient-token', patientStorage), 'patient-token');
    assert.equal(doctorTab.getSessionToken(), 'doctor-token');
    assert.equal(patientTab.getSessionToken(), 'patient-token');

    const refreshedDoctorTab = await import('./authSession.js?tab=doctor-refresh');
    refreshedDoctorTab.setSessionToken(refreshedDoctorTab.readStoredToken(doctorStorage));
    assert.equal(refreshedDoctorTab.getSessionToken(), 'doctor-token');
    assert.equal(patientTab.getSessionToken(), 'patient-token');

    assert.equal(doctorTab.clearSessionTokenIfCurrent('doctor-token', doctorStorage), true);
    assert.equal(doctorTab.getSessionToken(), null);
    assert.equal(doctorStorage.getItem(AUTH_TOKEN_KEY), null);
    assert.equal(patientTab.getSessionToken(), 'patient-token');
    assert.equal(patientStorage.getItem(AUTH_TOKEN_KEY), 'patient-token');

    assert.equal(patientTab.applySessionToken('patient-token-v2', patientStorage), 'patient-token-v2');
    assert.equal(patientTab.clearSessionTokenIfCurrent('patient-token', patientStorage), false);
    assert.equal(patientTab.getSessionToken(), 'patient-token-v2');
    assert.equal(doctorTab.applySessionToken('doctor-token-v2', doctorStorage), 'doctor-token-v2');
    assert.equal(patientTab.getSessionToken(), 'patient-token-v2');

    assert.equal(patientTab.clearSessionTokenIfCurrent('patient-token-v2', patientStorage), true);
    assert.equal(doctorTab.getSessionToken(), 'doctor-token-v2');
    assert.equal(doctorStorage.getItem(AUTH_TOKEN_KEY), 'doctor-token-v2');

    setSessionToken(null);
  });

  it('fails closed when session storage cannot persist a token', () => {
    const unavailableStorage = {
      getItem: () => { throw new Error('storage unavailable'); },
      setItem: () => { throw new Error('storage unavailable'); },
      removeItem: () => { throw new Error('storage unavailable'); },
    };

    assert.equal(readStoredToken(unavailableStorage), null);
    assert.equal(applySessionToken('patient-token', unavailableStorage), null);
    assert.equal(getSessionToken(), null);

    setSessionToken(null);
  });
});
