const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getApiUrl(path) {
  return `${API_BASE}${path}`;
}

async function parseJsonResponse(res, fallbackError) {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      API_BASE
        ? `${fallbackError} (backend returned non-JSON response)`
        : 'Backend API is not connected. Set VITE_API_BASE_URL to your backend URL.'
    );
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || fallbackError);
  return data;
}

export async function fetchState() {
  const res = await fetch(getApiUrl('/api/state'));
  return parseJsonResponse(res, 'Failed to load clinic state');
}

export async function bookToken(payload) {
  const res = await fetch(getApiUrl('/api/tokens'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Token booking failed');
}

export async function updateToken(id, payload) {
  const res = await fetch(getApiUrl(`/api/tokens/${id}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Token update failed');
}

export async function advanceDoctorQueue(doctorId, action = 'next') {
  const res = await fetch(getApiUrl('/api/doctor/next'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ doctorId, action }),
  });
  return parseJsonResponse(res, 'Failed to advance queue');
}

export async function addPatientVisit(patientId, payload) {
  const res = await fetch(getApiUrl(`/api/patients/${patientId}/visits`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to add visit');
}

export async function updateSettings(payload) {
  const res = await fetch(getApiUrl('/api/settings'), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to update settings');
}

export async function addDoctor(payload) {
  const res = await fetch(getApiUrl('/api/doctors'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to add doctor');
}

export async function removeDoctor(id) {
  const res = await fetch(getApiUrl(`/api/doctors/${id}`), { method: 'DELETE' });
  return parseJsonResponse(res, 'Failed to remove doctor');
}

export async function staffLogin(credentials, legacyPassword) {
  const payload =
    typeof credentials === 'string'
      ? { identifier: credentials, password: legacyPassword }
      : credentials;
  const res = await fetch(getApiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Login failed');
}
