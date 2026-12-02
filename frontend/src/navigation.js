export const SCREENS = [
  { id: 1, path: '/booking', label: 'Token Booking', role: 'MAREEZ', color: 'emerald' },
  { id: 2, path: '/confirm', label: 'Booking Confirmation', role: 'MAREEZ', color: 'emerald' },
  { id: 3, path: '/queue', label: 'Live Queue', role: 'MAREEZ', color: 'emerald' },
  { id: 4, path: '/reception', label: "Today's Queue", role: 'RECEPTION', color: 'blue' },
  { id: 5, path: '/walk-in', label: 'Walk-in Entry', role: 'RECEPTION', color: 'blue' },
  { id: 6, path: '/patients', label: 'Patient Search', role: 'RECEPTION', color: 'blue' },
  { id: 7, path: '/doctor', label: 'Next Patient', role: 'DOCTOR', color: 'violet' },
  { id: 8, path: '/history', label: 'Patient History', role: 'DOCTOR', color: 'violet' },
  { id: 9, path: '/tv', label: 'TV Screen', role: 'WAITING ROOM', color: 'amber' },
  { id: 10, path: '/report', label: 'Daily Report', role: 'MALIK', color: 'amber' },
  { id: 11, path: '/settings', label: 'Settings', role: 'MALIK', color: 'amber' },
  { id: 12, path: '/login', label: 'Login', role: 'STAFF', color: 'slate' },
  { id: 13, path: '/', label: 'Choose Portal', role: 'PUBLIC', color: 'emerald' },
];

export const PUBLIC_SCREEN_IDS = [1, 2, 3, 9, 13];

const ROLE_HOME_SCREEN_IDS = {
  reception: 4,
  doctor: 7,
  malik: 10,
};

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/';
}

export function getScreenIdFromPath(pathname) {
  const normalizedPath = normalizePath(pathname);
  if (normalizedPath === '/') return 13;

  const screenMatch = normalizedPath.match(/^\/screen\/(\d+)$/);
  if (screenMatch) {
    const id = Number(screenMatch[1]);
    if (SCREENS.some((screen) => screen.id === id)) return id;
  }

  return SCREENS.find((screen) => screen.path === normalizedPath)?.id ?? 12;
}

export function getScreenIdForRole(role) {
  return ROLE_HOME_SCREEN_IDS[String(role).toLowerCase()] ?? 12;
}

export function getScreensForRole(role) {
  const normalizedRole = String(role).toUpperCase();
  return SCREENS.filter((screen) => screen.role === normalizedRole);
}

export function isPublicScreen(screenId) {
  return PUBLIC_SCREEN_IDS.includes(screenId);
}

export function getAccessibleScreenId(screenId, staffUser) {
  if (screenId === 12 || isPublicScreen(screenId)) return screenId;
  if (!staffUser?.role) return 12;

  const allowedScreens = getScreensForRole(staffUser.role);
  if (allowedScreens.some((screen) => screen.id === screenId)) return screenId;
  if (screenId === 8 && staffUser.role === 'reception') return screenId;
  return getScreenIdForRole(staffUser.role);
}
