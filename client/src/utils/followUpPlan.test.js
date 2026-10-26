import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  combineFollowUpDateTime,
  formatFollowUpDateTime,
  suggestFollowUpDate,
  toDateInputValue,
} from './followUpPlan.js';

describe('follow-up plan date helpers', () => {
  it('suggests a future date from an interval and handles local date inputs', () => {
    const now = new Date(2030, 0, 1, 12, 0, 0);
    assert.equal(toDateInputValue(now), '2030-01-01');
    assert.equal(suggestFollowUpDate(3, now), '2030-01-04');
    assert.equal(suggestFollowUpDate(7, now), '2030-01-08');
  });

  it('combines date and time and rejects invalid values', () => {
    const combined = combineFollowUpDateTime('2030-01-05', '14:30');
    assert.equal(combined.getFullYear(), 2030);
    assert.equal(combined.getMonth(), 0);
    assert.equal(combined.getDate(), 5);
    assert.equal(combined.getHours(), 14);
    assert.equal(combined.getMinutes(), 30);
    assert.equal(combineFollowUpDateTime(''), null);
    assert.equal(combineFollowUpDateTime('not-a-date', '09:00'), null);
  });

  it('formats missing or invalid reminder dates safely', () => {
    assert.equal(formatFollowUpDateTime(null), 'Not set');
    assert.equal(formatFollowUpDateTime('not-a-date'), 'Not set');
    assert.notEqual(formatFollowUpDateTime('2030-01-05T14:30:00.000Z'), 'Not set');
  });
});
