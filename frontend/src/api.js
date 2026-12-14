const isLocalDevServer =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
  ['3000', '3001', '5173'].includes(window.location.port);
const API_BASE =
  import.meta.env.DEV || isLocalDevServer
    ? ''
    : (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const AUTH_TOKEN_KEY = 'aapka_clinic_auth_token';

export function getApiUrl(path) {
  return `${API_BASE}${path}`;
}

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token, persist = true) {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    if (!token) return;
    if (persist) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else sessionStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra = {}) {
  const token = getAuthToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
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
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Token update failed');
}

export async function advanceDoctorQueue(doctorId, action = 'next') {
  const res = await fetch(getApiUrl('/api/doctor/next'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ doctorId, action }),
  });
  return parseJsonResponse(res, 'Failed to advance queue');
}

export async function addPatientVisit(patientId, payload) {
  const res = await fetch(getApiUrl(`/api/patients/${patientId}/visits`), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to add visit');
}

export async function updateSettings(payload) {
  const res = await fetch(getApiUrl('/api/settings'), {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to update settings');
}

export async function deleteClinic(clinicId) {
  const res = await fetch(getApiUrl(`/api/clinics/${clinicId}`), { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) return parseJsonResponse(res, 'Clinic deletion failed');
  return true;
}

export async function saveClinic(payload) {
  const res = await fetch(getApiUrl('/api/clinics'), { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(payload) });
  return parseJsonResponse(res, 'Clinic save failed');
}

export async function updateClinic(clinicId, payload) {
  const res = await fetch(getApiUrl(`/api/clinics/${clinicId}`), { method: 'PATCH', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(payload) });
  return parseJsonResponse(res, 'Clinic update failed');
}

export async function addDoctor(payload) {
  const res = await fetch(getApiUrl('/api/doctors'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to add doctor');
}

export async function updateDoctor(id, payload) {
  const res = await fetch(getApiUrl(`/api/doctors/${id}`), {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to update doctor');
}

export async function setDoctorBreak(id, payload) {
  const res = await fetch(getApiUrl(`/api/doctors/${id}/break`), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to update break status');
}

export async function removeDoctor(id) {
  const res = await fetch(getApiUrl(`/api/doctors/${id}`), {
    method: 'DELETE',
    headers: authHeaders(),
  });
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

export async function changePassword(currentPassword, newPassword) {
  const res = await fetch(getApiUrl('/api/auth/change-password'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJsonResponse(res, 'Failed to change password');
}

export async function fetchStaff() {
  const res = await fetch(getApiUrl('/api/staff'), {
    headers: authHeaders(),
  });
  return parseJsonResponse(res, 'Failed to load staff accounts');
}

export async function createStaffAccount(payload) {
  const res = await fetch(getApiUrl('/api/staff'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to create staff account');
}

export async function resetStaffPassword(staffId, newPassword) {
  const res = await fetch(getApiUrl(`/api/staff/${staffId}/reset-password`), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ newPassword }),
  });
  return parseJsonResponse(res, 'Failed to reset password');
}

export async function deleteStaffAccount(staffId) {
  const res = await fetch(getApiUrl(`/api/staff/${staffId}`), {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return parseJsonResponse(res, 'Failed to delete staff account');
}

export async function updateStaffAccount(staffId, payload) {
  const res = await fetch(getApiUrl(`/api/staff/${staffId}`), {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Failed to update staff account');
}

export async function simulateCallBooking(payload) {
  const res = await fetch(getApiUrl('/api/call-bookings/simulate'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Call booking simulation failed');
}

export async function fetchCallBookings() {
  const res = await fetch(getApiUrl('/api/call-bookings'), {
    headers: authHeaders(),
  });
  return parseJsonResponse(res, 'Failed to load call bookings');
}

export async function sendPatientAiVoiceTurn(payload) {
  const res = await fetch(getApiUrl('/api/ai-voice/patient'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'AI voice assistant failed');
}
