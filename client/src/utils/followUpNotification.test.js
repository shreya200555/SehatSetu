import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FOLLOW_UP_MESSAGE,
  getFollowUpDoctorName,
  getFollowUpMessagePreview,
  getFollowUpNotificationKind,
  getFollowUpNotificationMessage,
  isPendingFollowUpNotification,
  selectPendingFollowUpNotifications,
} from './followUpNotification.js';

describe('follow-up notification helpers', () => {
  it('treats only delivered, unacknowledged reminders as pending', () => {
    assert.equal(isPendingFollowUpNotification({ _id: '1', status: 'scheduled' }), false);
    assert.equal(isPendingFollowUpNotification({ _id: '2', status: 'delivered' }), true);
    assert.equal(isPendingFollowUpNotification({
      _id: '3',
      status: 'delivered',
      acknowledgedAt: '2030-01-01T00:00:00.000Z',
    }), false);
    assert.equal(isPendingFollowUpNotification(null), false);
  });

  it('treats an unread doctor reply as a new pending message even after acknowledgement', () => {
    const replied = {
      _id: 'reply',
      status: 'responded',
      acknowledgedAt: '2030-01-01T00:00:00.000Z',
      unreadForPatient: 1,
      lastMessageText: 'Please monitor your symptoms tonight.',
    };

    assert.equal(getFollowUpNotificationKind(replied), 'message');
    assert.equal(isPendingFollowUpNotification(replied), true);
    assert.equal(getFollowUpMessagePreview(replied), 'Please monitor your symptoms tonight.');
    assert.equal(getFollowUpNotificationKind({ status: 'delivered' }), 'due');
    assert.equal(getFollowUpMessagePreview({}), DEFAULT_FOLLOW_UP_MESSAGE);
  });

  it('filters acknowledged and dismissed notifications and sorts by due time', () => {
    const reminders = [
      { _id: 'later', status: 'delivered', dueAt: '2030-01-02T09:00:00.000Z' },
      { _id: 'soon', status: 'delivered', dueAt: '2030-01-01T09:00:00.000Z' },
      { _id: 'acknowledged', status: 'delivered', dueAt: '2030-01-01T08:00:00.000Z', acknowledgedAt: 'x' },
      { _id: 'future', status: 'scheduled', dueAt: '2030-01-01T08:00:00.000Z' },
      {
        _id: 'reply',
        status: 'responded',
        dueAt: '2030-01-02T10:00:00.000Z',
        acknowledgedAt: 'x',
        unreadForPatient: 2,
      },
    ];

    assert.deepEqual(
      selectPendingFollowUpNotifications(reminders, ['later']).map((item) => item._id),
      ['soon', 'reply']
    );
    assert.deepEqual(
      selectPendingFollowUpNotifications(reminders).map((item) => item._id),
      ['soon', 'later', 'reply']
    );
  });

  it('uses the saved doctor message when present without hardcoding a name', () => {
    assert.equal(
      getFollowUpNotificationMessage({ note: '  Please share your BP readings.  ' }),
      'Please share your BP readings.'
    );
    assert.equal(getFollowUpNotificationMessage({ note: '' }), DEFAULT_FOLLOW_UP_MESSAGE);
    assert.equal(getFollowUpDoctorName({ doctor: { name: 'Dr. Ananya Rao' } }), 'Dr. Ananya Rao');
    assert.equal(getFollowUpDoctorName({}), 'Your doctor');
  });
});
