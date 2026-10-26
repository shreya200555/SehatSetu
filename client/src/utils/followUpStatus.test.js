import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  countAwaitingResponses,
  countFollowUpUpdates,
  getFollowUpAppointmentId,
  getFollowUpGroups,
  getFollowUpStatusMeta,
} from './followUpStatus.js';

const reminders = [
  { _id: '1', status: 'scheduled' },
  { _id: '2', status: 'delivered' },
  { _id: '3', status: 'delivered' },
  { _id: '4', status: 'responded' },
  { _id: '5', status: 'cancelled' },
];

describe('follow-up status helpers', () => {
  it('separates future reminders from check-ins awaiting a response', () => {
    const groups = getFollowUpGroups(reminders);
    assert.deepEqual(groups.upcoming.map((item) => item._id), ['1']);
    assert.deepEqual(groups.awaitingResponse.map((item) => item._id), ['2', '3']);
    assert.deepEqual(groups.responded.map((item) => item._id), ['4']);
    assert.deepEqual(groups.cancelled.map((item) => item._id), ['5']);
  });

  it('counts only delivered check-ins as awaiting a response', () => {
    assert.equal(countAwaitingResponses(reminders), 2);
    assert.equal(countAwaitingResponses([{ status: 'scheduled' }]), 0);
    assert.equal(countAwaitingResponses(null), 0);
  });

  it('counts delivered check-ins and unread doctor replies once per reminder', () => {
    assert.equal(countFollowUpUpdates([
      { _id: '1', status: 'delivered' },
      { _id: '2', status: 'responded', unreadForPatient: 1 },
      { _id: '3', status: 'scheduled' },
      { _id: '4', status: 'cancelled' },
    ]), 2);
    assert.equal(countFollowUpUpdates([
      { _id: '5', status: 'delivered', unreadForPatient: 1 },
    ]), 1);
    assert.equal(countFollowUpUpdates(null), 0);
  });

  it('does not describe a future reminder as due or awaiting a response', () => {
    assert.equal(getFollowUpStatusMeta('scheduled').label, 'Scheduled');
    assert.doesNotMatch(getFollowUpStatusMeta('scheduled').label, /due|awaiting/i);
    assert.equal(getFollowUpStatusMeta('delivered').doctorLabel, 'Follow-up due');
  });

  it('extracts an appointment id from populated and unpopulated reminders', () => {
    assert.equal(getFollowUpAppointmentId({ appointment: { _id: 'apt-1' } }), 'apt-1');
    assert.equal(getFollowUpAppointmentId({ appointment: 'apt-2' }), 'apt-2');
    assert.equal(getFollowUpAppointmentId({}), null);
  });
});
