export const AUTH_TOKEN_KEY = 'sehatsetu_token';

let activeToken = null;

function getStorage(storage) {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  return window.sessionStorage;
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
    if (!target) return false;
    if (token) target.setItem(AUTH_TOKEN_KEY, token);
    else target.removeItem(AUTH_TOKEN_KEY);
    return true;
  } catch {
    return false;
  }
}

export function applySessionToken(token, storage) {
  const nextToken = token || null;
  if (!writeStoredToken(nextToken, storage)) {
    setSessionToken(null);
    return null;
  }
  setSessionToken(nextToken);
  return nextToken;
}

export function clearSessionTokenIfCurrent(expectedToken, storage) {
  if (!expectedToken || getSessionToken() !== expectedToken) return false;
  applySessionToken(null, storage);
  return getSessionToken() === null;
}
