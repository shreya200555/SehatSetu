import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  appointmentRoomId,
  isCurrentPeerEvent,
  shouldEndCallFromRemote,
} from './consultationSession.js';

describe('appointmentRoomId', () => {
  it('prefers the persisted room ID and falls back to the appointment ID', () => {
    assert.equal(appointmentRoomId({ _id: 'appointment-1', roomId: 'room_abc' }), 'room_abc');
    assert.equal(appointmentRoomId({ _id: 'appointment-1' }), 'appointment-1');
    assert.equal(appointmentRoomId(null), '');
  });
});

describe('consultation session peer matching', () => {
  it('matches only the current remote socket', () => {
    assert.equal(isCurrentPeerEvent('socket-1', 'socket-1'), true);
    assert.equal(isCurrentPeerEvent('socket-2', 'socket-1'), false);
    assert.equal(isCurrentPeerEvent(undefined, 'socket-1'), true);
    assert.equal(isCurrentPeerEvent('socket-1', null), false);
  });

  it('ignores a call-ended event when no remote participant is active', () => {
    assert.equal(
      shouldEndCallFromRemote({
        eventSocketId: 'stale-patient',
        remoteSocketId: null,
        hasRemoteParticipant: false,
        hasConnectedPeer: false,
      }),
      false
    );
  });

  it('ignores a call-ended event before media is connected', () => {
    assert.equal(
      shouldEndCallFromRemote({
        eventSocketId: 'current-patient',
        remoteSocketId: 'current-patient',
        hasRemoteParticipant: true,
        hasConnectedPeer: false,
      }),
      false
    );
  });

  it('ignores a stale participant and honors the connected active peer', () => {
    assert.equal(
      shouldEndCallFromRemote({
        eventSocketId: 'stale-patient',
        remoteSocketId: 'current-patient',
        hasRemoteParticipant: true,
        hasConnectedPeer: true,
      }),
      false
    );
    assert.equal(
      shouldEndCallFromRemote({
        eventSocketId: 'current-patient',
        remoteSocketId: 'current-patient',
        hasRemoteParticipant: true,
        hasConnectedPeer: true,
      }),
      true
    );
  });
});
