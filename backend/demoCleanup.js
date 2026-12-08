// Keep retired identifiers only in the cleanup migration, never as defaults.
export function removeDemoData(data) {
  const demoDoctorIds = new Set((data.doctors || []).filter((doctor) => doctor.clinicId === 'clinic-1').map((doctor) => doctor.id));
  return {
    ...data,
    clinics: (data.clinics || []).filter((clinic) => clinic.id !== 'clinic-1'),
    doctors: (data.doctors || []).filter((doctor) => doctor.clinicId !== 'clinic-1'),
    tokens: (data.tokens || []).filter((token) => token.clinicId !== 'clinic-1' && !demoDoctorIds.has(token.doctorId)),
    staff: (data.staff || []).filter((member) => member.role === 'owner' || !(
      member.clinicId === 'clinic-1' || demoDoctorIds.has(member.doctorId) ||
      ['admin@aapkaclinic.com', 'vmazedaar@gmail.com'].includes(String(member.email || '').toLowerCase())
    )),
  };
}

export const DEMO_CLEANUP_SQL = `
DELETE FROM dbo.staff WHERE role <> 'owner' AND (
  clinic_id = 'clinic-1' OR doctor_id IN (SELECT id FROM dbo.doctors WHERE clinic_id = 'clinic-1')
  OR LOWER(email) IN ('admin@aapkaclinic.com', 'vmazedaar@gmail.com')
);
DELETE FROM dbo.tokens WHERE clinic_id = 'clinic-1' OR doctor_id IN (SELECT id FROM dbo.doctors WHERE clinic_id = 'clinic-1');
DELETE FROM dbo.doctors WHERE clinic_id = 'clinic-1';
DELETE FROM dbo.clinics WHERE id = 'clinic-1';
`;
