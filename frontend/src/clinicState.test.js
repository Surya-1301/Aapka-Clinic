import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClinicState, updateClinicList } from './clinicState.js';

test('retired demo is removed without hiding a real clinic with the same name', () => {
  const state = normalizeClinicState({ clinics: [{ id: 'clinic-1', name: 'Aapka Clinic' }, { id: '50538', name: 'Aapka Clinic' }] });
  assert.deepEqual(state.clinics.map((clinic) => clinic.id), ['50538']);
});
test('shared clinic list handles delete, create and edits without duplicates', () => {
  const original = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const removed = updateClinicList(original, { id: 'a' }, true);
  assert.deepEqual(removed, [{ id: 'b', name: 'B' }]);
  const updated = updateClinicList(removed, { id: 'b', name: 'New B' });
  assert.deepEqual(updated, [{ id: 'b', name: 'New B' }]);
  assert.equal(updateClinicList(updated, { id: 'c' }).length, 2);
  assert.equal(original.length, 2);
});
