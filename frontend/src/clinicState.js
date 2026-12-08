// The retired demo clinic must not appear in any live clinic selector.
export function normalizeClinicState(state) {
  return { ...state, clinics: (state.clinics || []).filter((clinic) => clinic.id !== 'clinic-1') };
}

export function updateClinicList(clinics, clinic, deleted = false) {
  if (deleted) return clinics.filter((item) => item.id !== clinic.id);
  const exists = clinics.some((item) => item.id === clinic.id);
  return exists ? clinics.map((item) => item.id === clinic.id ? { ...item, ...clinic } : item) : [...clinics, clinic];
}
