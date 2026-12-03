import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAccessibleScreenId,
  getPatientScreenId,
  getScreenIdForRole,
  getScreenIdFromPath,
  getScreensForRole,
  isPublicScreen,
} from './navigation.js';

test('resolves root, known paths, legacy screen links, and unknown paths', () => {
  assert.equal(getScreenIdFromPath('/'), 13);
  assert.equal(getScreenIdFromPath('/reception/'), 4);
  assert.equal(getScreenIdFromPath('/screen/9'), 9);
  assert.equal(getScreenIdFromPath('/not-a-screen'), 12);
});

test('keeps patient and staff entry points distinct from the portal chooser', () => {
  assert.equal(getScreenIdFromPath('/'), 13);
  assert.equal(getScreenIdFromPath('/booking'), 1);
  assert.equal(getScreenIdFromPath('/login'), 12);
  assert.equal(getScreenIdFromPath('/tv'), 9);
});

test('maps each staff role to its landing screen and menu', () => {
  assert.equal(getScreenIdForRole('reception'), 4);
  assert.equal(getScreenIdForRole('doctor'), 7);
  assert.equal(getScreenIdForRole('clinic_admin'), 10);
  assert.deepEqual(getScreensForRole('reception').map((screen) => screen.id), [4, 5, 6, 9]);
  assert.deepEqual(getScreensForRole('doctor').map((screen) => screen.id), [7, 8, 9]);
  assert.deepEqual(
    getScreensForRole('clinic_admin').map((screen) => screen.id),
    [4, 5, 6, 7, 8, 9, 10, 11]
  );
  assert.equal(getAccessibleScreenId(4, { role: 'clinic_admin' }), 4);
  assert.equal(getAccessibleScreenId(7, { role: 'clinic_admin' }), 7);
  assert.equal(getScreenIdForRole('malik'), 10);
});

test('keeps the portal chooser and patient routes public, not staff or TV routes', () => {
  for (const screenId of [1, 2, 3, 13]) assert.equal(isPublicScreen(screenId), true);
  assert.equal(isPublicScreen(4), false);
  assert.equal(isPublicScreen(9), false);
  assert.equal(isPublicScreen(12), false);
  assert.equal(getAccessibleScreenId(9, null), 12);
  assert.equal(getAccessibleScreenId(13, null), 13);
});

test('allows public routes and redirects staff routes by the active role', () => {
  assert.equal(getAccessibleScreenId(1, null), 1);
  assert.equal(getAccessibleScreenId(4, null), 12);
  assert.equal(getAccessibleScreenId(5, { role: 'reception' }), 5);
  assert.equal(getAccessibleScreenId(8, { role: 'reception' }), 8);
  assert.equal(getAccessibleScreenId(7, { role: 'reception' }), 4);
  assert.equal(getAccessibleScreenId(10, { role: 'unknown' }), 12);
});

test('restricts patient APK mode to booking, confirm, and live queue screens', () => {
  assert.equal(getPatientScreenId(1), 1);
  assert.equal(getPatientScreenId(2), 2);
  assert.equal(getPatientScreenId(3), 3);
  assert.equal(getPatientScreenId(13), 1);
  assert.equal(getPatientScreenId(9), 1);
  assert.equal(getPatientScreenId(12), 1);
  assert.equal(getPatientScreenId(4), 1);
});
