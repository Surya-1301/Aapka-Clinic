import test from 'node:test';
import assert from 'node:assert/strict';
import { getClinicStaff, getClinicReportState } from './clinicScope.js';

const doctors = [{ id: 'd1', clinicId: 'a' }, { id: 'd2', clinicId: 'b' }];
test('clinic staff excludes owners, other clinics, and unassigned accounts', () => {
  const staff = [
    { id: 'owner', role: 'owner', clinicId: 'a' },
    { id: 'admin', role: 'clinic_admin', clinicId: 'a' },
    { id: 'unassigned', role: 'reception' },
    { id: 'doctor', role: 'doctor', doctorId: 'd1' },
    { id: 'other', role: 'doctor', doctorId: 'd2' },
    { id: 'explicit-other', role: 'doctor', doctorId: 'd1', clinicId: 'b' },
  ];
  assert.deepEqual(getClinicStaff(staff, doctors, 'a').map(({ id }) => id), ['admin', 'doctor']);
  assert.deepEqual(getClinicStaff(staff, doctors, 'missing'), []);
});
test('report and export data contain only the selected clinic', () => {
  const state = { doctors, clinics: [{ id: 'a' }, { id: 'b' }], tokens: [{ id: 't1', clinicId: 'a' }, { id: 't2', clinicId: 'b' }] };
  const result = getClinicReportState(state, 'b');
  assert.deepEqual(result.tokens.map(({ id }) => id), ['t2']);
  assert.deepEqual(result.doctors.map(({ id }) => id), ['d2']);
  assert.deepEqual(result.clinics, [{ id: 'b' }]);
  assert.equal(state.tokens.length, 2);
});

test('legacy clinic admins require a unique generated name and phone match', () => {
  const admin = { id: 'admin', role: 'clinic_admin', name: 'Clinic A Admin', phone: '9876543210' };
  const clinics = [{ id: 'a', name: 'Clinic A', phone: '+91 9876543210' }, { id: 'b', name: 'Clinic B', phone: '9876543211' }];
  assert.deepEqual(getClinicStaff([admin], [], 'a', clinics), [admin]);
  assert.deepEqual(getClinicStaff([admin], [], 'b', clinics), []);
  assert.deepEqual(getClinicStaff([admin], [], 'a', [...clinics, { ...clinics[0], id: 'c' }]), []);
  assert.deepEqual(getClinicStaff([{ ...admin, role: 'owner' }], [], 'a', clinics), []);
});
