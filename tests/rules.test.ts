import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validReattempt } from '../lib/rules.ts';

test('reattempt uses IST calendar and rejects invalid dates, Sundays and slots', () => {
  const now = new Date('2026-12-26T20:00:00Z'); // Sunday in India
  assert.equal(validReattempt('2026-12-27', 'morning', now), false);
  assert.equal(validReattempt('2026-12-28', 'morning', now), true);
  assert.equal(validReattempt('2026-12-30', 'evening', now), true);
  assert.equal(validReattempt('2026-12-31', 'evening', now), false);
  assert.equal(validReattempt('2026-02-30', 'morning', now), false);
  assert.equal(validReattempt('2026-12-28', 'night', now), false);
});
