export function getClinicStaff(staff, doctors, clinicId, clinics = []) {
  if (!clinicId) return [];
  const doctorIds = new Set(doctors.filter((doctor) => doctor.clinicId === clinicId).map((doctor) => doctor.id));
  return staff.filter((member) => {
    if (member.role === 'owner') return false;
    if (member.clinicId) return member.clinicId === clinicId;
    // Legacy clinic registration stored the generated admin name and clinic phone,
    // but no clinic ID. Only accept an unambiguous match to both fields.
    if (member.role === 'clinic_admin') {
      const phone = String(member.phone || '').replace(/\D/g, '').slice(-10);
      const matches = clinics.filter((clinic) =>
        phone.length === 10 &&
        String(clinic.phone || '').replace(/\D/g, '').slice(-10) === phone &&
        member.name === `${clinic.name} Admin`
      );
      return matches.length === 1 && matches[0].id === clinicId;
    }
    return member.role === 'doctor' && doctorIds.has(member.doctorId);
  });
}

export function getClinicReportState(state, clinicId) {
  return {
    ...state,
    clinics: (state.clinics || []).filter((clinic) => clinic.id === clinicId),
    doctors: state.doctors.filter((doctor) => doctor.clinicId === clinicId),
    tokens: state.tokens.filter((token) => token.clinicId === clinicId),
  };
}
