import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClinicData } from '../shared/dataNormalization.js';

test('normalizes legacy day, status, role, and weekly-stat values', () => {
  const source = {
    staff: [{ role: 'malik' }],
    tokens: [
      { day: 'aaj', status: 'CHAL RAHA' },
      { day: 'kal', status: 'AAYA NAHI' },
    ],
    weeklyStats: [{ day: 'Aaj' }, { day: 'Mangal' }],
  };

  assert.deepEqual(normalizeClinicData(source), {
    staff: [{ role: 'clinic_admin' }],
    tokens: [
      { day: 'today', status: 'IN_PROGRESS' },
      { day: 'tomorrow', status: 'NO_SHOW' },
    ],
    weeklyStats: [{ day: 'Today' }, { day: 'Tue' }],
  });
  assert.equal(source.tokens[0].status, 'CHAL RAHA');
});

test('preserves canonical and unknown values during normalization', () => {
  const source = {
    staff: [{ role: 'doctor' }],
    tokens: [{ day: 'today', status: 'WAITING' }],
    weeklyStats: [{ day: 'Fri' }],
  };

  assert.deepEqual(normalizeClinicData(source), source);
});
