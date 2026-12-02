const DAY_LABELS = {
  aaj: 'Today',
  kal: 'Tomorrow',
  Aaj: 'Today',
  Kal: 'Tomorrow',
  Som: 'Mon',
  Mangal: 'Tue',
  Budh: 'Wed',
  Guru: 'Thu',
  Shukr: 'Fri',
  Shani: 'Sat',
};

const STATUS_LABELS = {
  WAITING: 'Waiting',
  'CHAL RAHA': 'In Progress',
  'AAYA NAHI': 'Skipped',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function getDayLabel(day) {
  return DAY_LABELS[day] ?? day;
}

export function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? status;
}
