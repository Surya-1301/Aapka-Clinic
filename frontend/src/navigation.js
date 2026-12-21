export const SCREENS = [
  { id: 1, path: '/patient', label: 'Token Booking', role: 'PATIENT', color: 'emerald' },
  { id: 2, path: '/confirm', label: 'Booking Confirmation', role: 'PATIENT', color: 'emerald' },
  { id: 3, path: '/queue', label: 'Live Queue', role: 'PATIENT', color: 'emerald' },
  { id: 4, path: '/reception', label: "Today's Queue", role: 'RECEPTION', color: 'blue' },
  { id: 5, path: '/walk-in', label: 'Walk-in Entry', role: 'RECEPTION', color: 'blue' },
  { id: 6, path: '/patients', label: 'Patient Search', role: 'RECEPTION', color: 'blue' },
  { id: 7, path: '/doctor', label: 'Patient Queue', role: 'DOCTOR', color: 'violet' },
  { id: 8, path: '/history', label: 'Patient History', role: 'DOCTOR', color: 'violet' },
  { id: 9, path: '/tv', label: 'TV Screen', role: 'WAITING ROOM', color: 'amber' },
  { id: 10, path: '/report', label: 'Daily Report', role: 'CLINIC_ADMIN', color: 'amber' },
  { id: 11, path: '/settings', label: 'Settings', role: 'CLINIC_ADMIN', color: 'amber' },
  { id: 12, path: '/login', label: 'Login', role: 'STAFF', color: 'slate' },
  { id: 13, path: '/', label: 'Choose Portal', role: 'PUBLIC', color: 'emerald' },
  { id: 14, path: '/privacy', label: 'Privacy & Terms', role: 'PUBLIC', color: 'slate' },
];

export const PUBLIC_SCREEN_IDS = [1, 2, 3, 13, 14];
export const PATIENT_SCREEN_IDS = [1, 2, 3];

export function getPatientScreenId(screenId) {
  return [1, 2, 3, 14].includes(screenId) ? screenId : 1;
}

const ROLE_HOME_SCREEN_IDS = {
  reception: 4,
  doctor: 7,
  clinic_admin: 10,
  owner: 10,
};

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/';
}

const ROLE_ROUTE_PATHS = {
  owner: {
    10: '/owner',
    11: '/owner/settings',
  },
  clinic_admin: {
    4: '/admin/reception',
    5: '/admin/walk-in',
    6: '/admin/patients',
    7: '/admin/doctor',
    8: '/admin/history',
    9: '/admin/tv',
    10: '/admin',
    11: '/admin/settings',
  },
  doctor: {
    7: '/doctor',
    8: '/doctor/history',
    9: '/doctor/tv',
    11: '/doctor/settings',
  },
  reception: {
    4: '/reception',
    5: '/reception/walk-in',
    6: '/reception/patients',
    8: '/reception/history',
    9: '/reception/tv',
    11: '/reception/settings',
  },
  patient: {
    1: '/patient',
    2: '/patient/confirm',
    3: '/patient/queue',
  },
};

const EXTRA_PATH_TO_SCREEN_ID = {
  '/owner': 10,
  '/owner/settings': 11,
  '/admin': 10,
  '/admin/report': 10,
  '/admin/settings': 11,
  '/admin/reception': 4,
  '/admin/walk-in': 5,
  '/admin/patients': 6,
  '/admin/doctor': 7,
  '/admin/history': 8,
  '/admin/tv': 9,
  '/doctor/history': 8,
  '/doctor/settings': 11,
  '/doctor/tv': 9,
  '/reception/walk-in': 5,
  '/reception/patients': 6,
  '/reception/history': 8,
  '/reception/settings': 11,
  '/reception/tv': 9,
  '/patient/confirm': 2,
  '/patient/queue': 3,
};

export function getPathForScreen(screenId, role = null) {
  const normalizedRole = String(role || '').toLowerCase();
  if (ROLE_ROUTE_PATHS[normalizedRole]?.[screenId]) {
    return ROLE_ROUTE_PATHS[normalizedRole][screenId];
  }
  if ([1, 2, 3].includes(screenId) && ROLE_ROUTE_PATHS.patient[screenId]) {
    return ROLE_ROUTE_PATHS.patient[screenId];
  }
  return SCREENS.find((screen) => screen.id === screenId)?.path ?? '/login';
}

export function getScreenIdFromPath(pathname) {
  const normalizedPath = normalizePath(pathname);
  if (normalizedPath === '/') return 13;
  if (/^\/owner\/clinic\/[^/]+$/.test(normalizedPath)) return 10;
  if (EXTRA_PATH_TO_SCREEN_ID[normalizedPath] !== undefined) {
    return EXTRA_PATH_TO_SCREEN_ID[normalizedPath];
  }

  const screenMatch = normalizedPath.match(/^\/screen\/(\d+)$/);
  if (screenMatch) {
    const id = Number(screenMatch[1]);
    if (id === 10) return 12;
    if (SCREENS.some((screen) => screen.id === id)) return id;
  }

  return SCREENS.find((screen) => screen.path === normalizedPath)?.id ?? 12;
}

export function getScreenIdForRole(role) {
  return ROLE_HOME_SCREEN_IDS[role] ?? 12;
}

export function getScreensForRole(role) {
  const normalizedRole = String(role || '').toUpperCase();
  if (normalizedRole === 'OWNER') {
    return SCREENS.filter((screen) => [10, 11].includes(screen.id));
  }
  if (normalizedRole === 'CLINIC_ADMIN') {
    return SCREENS.filter((screen) =>
      ['RECEPTION', 'DOCTOR', 'CLINIC_ADMIN'].includes(screen.role) || screen.id === 9
    );
  }
  if (['RECEPTION', 'DOCTOR'].includes(normalizedRole)) {
    return SCREENS.filter((screen) => screen.role === normalizedRole || [9, 11].includes(screen.id));
  }
  return SCREENS.filter((screen) => screen.role === normalizedRole);
}

export function isPublicScreen(screenId) {
  return PUBLIC_SCREEN_IDS.includes(screenId);
}

export function getAccessibleScreenId(screenId, staffUser) {
  if (screenId === 12 || isPublicScreen(screenId)) return screenId;
  if (!staffUser?.role) return 12;

  const role = staffUser.role;
  const allowedScreens = getScreensForRole(role);
  if (allowedScreens.some((screen) => screen.id === screenId)) return screenId;
  if (screenId === 8 && (role === 'reception' || role === 'clinic_admin')) return screenId;
  return getScreenIdForRole(role);
}
