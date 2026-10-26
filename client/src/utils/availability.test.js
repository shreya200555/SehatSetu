import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAvailability } from './availability.js';

describe('doctor availability normalization', () => {
  it('normalizes the object shape with days and working hours', () => {
    const availability = normalizeAvailability({
      days: ['Monday', 'Wednesday', 'Friday'],
      startTime: '10:00',
      endTime: '16:00',
    });

    assert.deepEqual(availability.days, ['Monday', 'Wednesday', 'Friday']);
    assert.equal(availability.hours, '10:00 - 16:00');
    assert.equal(availability.hasAvailability, true);
  });

  it('supports legacy array-shaped availability', () => {
    const availability = normalizeAvailability(['Mon', 'Tue', 'Tue', 'Wed']);

    assert.deepEqual(availability.days, ['Mon', 'Tue', 'Wed']);
    assert.equal(availability.hours, '');
    assert.equal(availability.hasAvailability, true);
  });

  it('reports missing or empty availability as not provided', () => {
    for (const value of [undefined, null, [], {}, { days: [] }]) {
      const availability = normalizeAvailability(value);
      assert.deepEqual(availability.days, []);
      assert.equal(availability.hours, '');
      assert.equal(availability.hasAvailability, false);
    }
  });

  it('handles malformed availability without throwing or inventing values', () => {
    for (const value of ['Monday', 42, true, { days: 'Monday' }, { days: [null, 7, ''] }]) {
      const availability = normalizeAvailability(value);
      assert.deepEqual(availability.days, []);
      assert.equal(availability.hours, '');
      assert.equal(availability.hasAvailability, false);
    }

    const partialHours = normalizeAvailability({ days: 'Monday', startTime: '09:00' });
    assert.deepEqual(partialHours.days, []);
    assert.equal(partialHours.hours, 'From 09:00');
    assert.equal(partialHours.hasAvailability, true);
  });
});
