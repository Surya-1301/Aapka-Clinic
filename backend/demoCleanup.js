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
      String(member.email || '').toLowerCase() === 'admin@aapkaclinic.com'
    )),
  };
}
