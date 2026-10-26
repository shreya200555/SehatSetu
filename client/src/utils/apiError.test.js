import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getApiErrorMessage } from './apiError.js';

describe('API error messages', () => {
  it('shows authorization errors returned while loading saved reports', () => {
    const error = {
      response: {
        status: 403,
        data: { message: 'Role doctor is not authorized to access this route' },
      },
    };

    assert.equal(
      getApiErrorMessage(error, 'Saved reports could not be loaded.'),
      'Role doctor is not authorized to access this route'
    );
  });

  it('falls back for network errors or malformed error payloads', () => {
    assert.equal(getApiErrorMessage(null, 'Saved reports could not be loaded.'), 'Saved reports could not be loaded.');
    assert.equal(getApiErrorMessage({ response: { data: {} } }, 'Fallback'), 'Fallback');
    assert.equal(getApiErrorMessage({ response: { data: { message: '  ' } } }, 'Fallback'), 'Fallback');
  });
});
