import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapJoinRoomError,
  mapMediaAccessError,
  mapWebRtcSessionError,
  mapBookingError,
} from './consultationMessages.js';

describe('mapJoinRoomError', () => {
  it('maps authorization failures without leaking details', () => {
    assert.match(
      mapJoinRoomError('Not authorized for this consultation'),
      /do not have permission/i
    );
  });

  it('maps pending appointment status', () => {
    assert.match(
      mapJoinRoomError('Consultation is not available for appointment status "pending"'),
      /not been confirmed/i
    );
  });

  it('maps invalid links generically', () => {
    assert.match(mapJoinRoomError('Appointment not found'), /invalid or no longer available/i);
  });
});

describe('mapMediaAccessError', () => {
  it('maps permission denied', () => {
    assert.match(mapMediaAccessError({ name: 'NotAllowedError' }), /denied/i);
  });
});

describe('mapWebRtcSessionError', () => {
  it('maps join timeout', () => {
    assert.match(mapWebRtcSessionError('JOIN_TIMEOUT'), /timed out/i);
  });
});

describe('mapBookingError', () => {
  it('maps conflict responses', () => {
    assert.match(
      mapBookingError(409, 'This time slot is no longer available for the selected doctor.'),
      /no longer available/i
    );
  });
});
