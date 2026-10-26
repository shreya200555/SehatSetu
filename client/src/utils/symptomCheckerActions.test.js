import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSymptomCheckerActions } from './symptomCheckerActions.js';

describe('symptom checker response actions', () => {
  it('uses the existing patient routes and makes booking the primary action', () => {
    const actions = getSymptomCheckerActions(() => {});

    assert.deepEqual(actions.map(({ label }) => label), [
      'Book an Appointment',
      'Find a Specialist',
      'My Appointments',
      'Ask Another Question',
    ]);
    assert.equal(actions[0].to, '/patient/doctors');
    assert.equal(actions[0].primary, true);
    assert.equal(actions[1].to, '/patient/doctors');
    assert.equal(actions[1].primary, false);
    assert.equal(actions[2].to, '/patient/appointments');
    assert.equal(actions[2].primary, false);
    assert.equal(actions[3].to, undefined);
    assert.equal(actions[3].primary, false);
  });

  it('invokes the supplied input-focus action and disables it for emergency responses', () => {
    let focused = false;
    const focusInput = () => { focused = true; };
    const actions = getSymptomCheckerActions(focusInput);
    actions[3].onClick();
    assert.equal(focused, true);
    assert.equal(actions[3].disabled, false);
    assert.equal(getSymptomCheckerActions(focusInput, { emergency: true })[3].disabled, true);
  });
});