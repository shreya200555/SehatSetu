export const AUTH_TOKEN_KEY = 'sehatsetu_token';

let activeToken = null;

function getStorage(storage) {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  return window.localStorage;
}

export function setSessionToken(token) {
  activeToken = token || null;
}

export function getSessionToken() {
  return activeToken;
}

export function readStoredToken(storage) {
  try {
    return getStorage(storage)?.getItem(AUTH_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function writeStoredToken(token, storage) {
  try {
    const target = getStorage(storage);
    if (!target) return;
    if (token) target.setItem(AUTH_TOKEN_KEY, token);
    else target.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Storage may be unavailable; the in-memory session still stays consistent.
  }
}

export function applySessionToken(token, storage) {
  const nextToken = token || null;
  setSessionToken(nextToken);
  writeStoredToken(nextToken, storage);
  return nextToken;
}

export function tokenFromStorageEvent(event, currentToken) {
  if (!event || event.key !== AUTH_TOKEN_KEY) return currentToken;
  return event.newValue || null;
}
