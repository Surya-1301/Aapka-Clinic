const LEGACY_DAY_CODES = {
  aaj: 'today',
  kal: 'tomorrow',
};

const LEGACY_WEEKDAY_LABELS = {
  aaj: 'Today',
  kal: 'Tomorrow',
  som: 'Mon',
  mangal: 'Tue',
  budh: 'Wed',
  guru: 'Thu',
  shukr: 'Fri',
  shani: 'Sat',
  ravivar: 'Sun',
};

const LEGACY_STATUSES = {
  'CHAL RAHA': 'IN_PROGRESS',
  'AAYA NAHI': 'NO_SHOW',
};

const LEGACY_ROLES = {
  malik: 'clinic_admin',
  mareez: 'patient',
};

export function normalizeDay(day) {
  if (typeof day !== 'string') return day;
  return LEGACY_DAY_CODES[day.toLowerCase()] ?? day;
}

export function normalizeStatus(status) {
  if (typeof status !== 'string') return status;
  return LEGACY_STATUSES[status.toUpperCase()] ?? status;
}

export function normalizeRole(role) {
  if (typeof role !== 'string') return role;
  const normalizedRole = role.toLowerCase();
  return LEGACY_ROLES[normalizedRole] ?? normalizedRole;
}

function normalizeWeekdayLabel(day) {
  if (typeof day !== 'string') return day;
  return LEGACY_WEEKDAY_LABELS[day.toLowerCase()] ?? day;
}

export function normalizeClinicData(data) {
  let normalized = data;

  if (Array.isArray(data.tokens)) {
    let tokensChanged = false;
    const tokens = data.tokens.map((token) => {
      if (!token || typeof token !== 'object') return token;
      const day = normalizeDay(token.day);
      const status = normalizeStatus(token.status);
      if (day === token.day && status === token.status) return token;
      tokensChanged = true;
      return { ...token, day, status };
    });
    if (tokensChanged) normalized = { ...normalized, tokens };
  }

  if (Array.isArray(data.staff)) {
    let staffChanged = false;
    const staff = data.staff.map((member) => {
      if (!member || typeof member !== 'object') return member;
      const role = normalizeRole(member.role);
      if (role === member.role) return member;
      staffChanged = true;
      return { ...member, role };
    });
    if (staffChanged) normalized = { ...normalized, staff };
  }

  if (Array.isArray(data.weeklyStats)) {
    let statsChanged = false;
    const weeklyStats = data.weeklyStats.map((stat) => {
      if (!stat || typeof stat !== 'object') return stat;
      const day = normalizeWeekdayLabel(stat.day);
      if (day === stat.day) return stat;
      statsChanged = true;
      return { ...stat, day };
    });
    if (statsChanged) normalized = { ...normalized, weeklyStats };
  }

  return normalized;
}
