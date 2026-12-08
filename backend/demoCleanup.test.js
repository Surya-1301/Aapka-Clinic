import test from 'node:test';
import assert from 'node:assert/strict';
import { removeDemoData } from './demoCleanup.js';

test('removes demo-linked records and preserves real clinics and owner accounts', () => {
  const data = {
    clinics: [{ id: 'clinic-1' }, { id: '50538' }],
    doctors: [{ id: 'demo-doctor', clinicId: 'clinic-1' }, { id: 'real-doctor', clinicId: '50538' }],
    tokens: [{ id: 'demo-token', doctorId: 'demo-doctor' }, { id: 'real-token', clinicId: '50538' }],
    staff: [
      { id: 'owner', role: 'owner', email: 'admin@aapkaclinic.com' },
      { id: 'demo-admin', role: 'clinic_admin', clinicId: 'clinic-1' },
      { id: 'demo-doctor', role: 'doctor', doctorId: 'demo-doctor' },
      { id: 'real-admin', role: 'clinic_admin', clinicId: '50538' },
    ],
    patients: [{ id: 'patient' }],
  };
  const result = removeDemoData(data);
  assert.deepEqual(result.clinics, [{ id: '50538' }]);
  assert.deepEqual(result.doctors.map((d) => d.id), ['real-doctor']);
  assert.deepEqual(result.tokens.map((t) => t.id), ['real-token']);
  assert.deepEqual(result.staff.map((s) => s.id), ['owner', 'real-admin']);
  assert.deepEqual(result.patients, data.patients);
  assert.deepEqual(removeDemoData(result), result);
  assert.equal(data.clinics.length, 2);
});
