import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createIceCandidateQueue } from './iceCandidateQueue.js';

function createPeerConnection({ remoteDescription = null, addIceCandidate } = {}) {
  const added = [];
  return {
    remoteDescription,
    added,
    async addIceCandidate(candidate) {
      if (addIceCandidate) {
        await addIceCandidate(candidate, added);
        return;
      }
      added.push(candidate);
    },
  };
}

describe('ICE candidate queue', () => {
  it('queues candidates before the remote description and drains them in order', async () => {
    const pc = createPeerConnection();
    const queue = createIceCandidateQueue(pc);

    assert.equal(await queue.add('candidate-1'), false);
    assert.equal(await queue.add('candidate-2'), false);
    assert.equal(queue.size(), 2);
    assert.deepEqual(pc.added, []);

    pc.remoteDescription = { type: 'offer', sdp: 'remote' };
    assert.equal(await queue.flush(), 2);
    assert.deepEqual(pc.added, ['candidate-1', 'candidate-2']);
    assert.equal(queue.size(), 0);
  });

  it('adds candidates immediately after the remote description exists', async () => {
    const pc = createPeerConnection({ remoteDescription: { type: 'answer', sdp: 'remote' } });
    const queue = createIceCandidateQueue(pc);

    assert.equal(await queue.add('candidate-1'), true);
    assert.deepEqual(pc.added, ['candidate-1']);
    assert.equal(queue.size(), 0);
  });

  it('continues processing candidates when one fails', async () => {
    const errors = [];
    const pc = createPeerConnection({
      remoteDescription: { type: 'offer', sdp: 'remote' },
      addIceCandidate: async (candidate, added) => {
        if (candidate === 'bad') {
          throw new Error('candidate rejected');
        }
        added.push(candidate);
      },
    });
    const queue = createIceCandidateQueue(pc, { onError: (error) => errors.push(error) });

    assert.equal(await queue.add('bad'), false);
    assert.equal(await queue.add('good'), true);
    assert.deepEqual(pc.added, ['good']);
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /candidate rejected/);
  });

  it('does not lose ordering if candidates arrive while queued candidates are draining', async () => {
    let releaseFirst;
    const firstCandidate = new Promise((resolve) => {
      releaseFirst = resolve;
    });
    const pc = createPeerConnection({
      addIceCandidate: async (candidate, added) => {
        added.push(candidate);
        if (candidate === 'candidate-1') {
          await firstCandidate;
        }
      },
    });
    const queue = createIceCandidateQueue(pc);

    await queue.add('candidate-1');
    await queue.add('candidate-2');
    pc.remoteDescription = { type: 'offer', sdp: 'remote' };

    const flushPromise = queue.flush();
    await Promise.resolve();
    await queue.add('candidate-3');
    releaseFirst();
    await flushPromise;

    assert.deepEqual(pc.added, ['candidate-1', 'candidate-2', 'candidate-3']);
    assert.equal(queue.size(), 0);
  });

  it('clears pending candidates and ignores new ones after close', async () => {
    const pc = createPeerConnection();
    const queue = createIceCandidateQueue(pc);

    await queue.add('candidate-1');
    await queue.add('candidate-2');
    queue.close();

    assert.equal(queue.size(), 0);
    assert.equal(queue.isClosed(), true);
    assert.equal(await queue.add('candidate-3'), false);

    pc.remoteDescription = { type: 'offer', sdp: 'remote' };
    assert.equal(await queue.flush(), 0);
    assert.deepEqual(pc.added, []);
  });

  it('keeps candidates isolated between separate peer connection queues', async () => {
    const first = createPeerConnection();
    const second = createPeerConnection();
    const firstQueue = createIceCandidateQueue(first);
    const secondQueue = createIceCandidateQueue(second);

    await firstQueue.add('first-candidate');
    await secondQueue.add('second-candidate');

    first.remoteDescription = { type: 'offer', sdp: 'first' };
    second.remoteDescription = { type: 'offer', sdp: 'second' };

    await firstQueue.flush();
    await secondQueue.flush();

    assert.deepEqual(first.added, ['first-candidate']);
    assert.deepEqual(second.added, ['second-candidate']);
  });
});
