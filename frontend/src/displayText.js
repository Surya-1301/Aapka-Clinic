const DAY_LABELS = {
  today: 'Today',
  tomorrow: 'Tomorrow',
};

const STATUS_LABELS = {
  WAITING: 'Waiting',
  IN_PROGRESS: 'In Progress',
  NO_SHOW: 'Skipped',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function getDayLabel(day) {
  return DAY_LABELS[day] ?? day;
}

export function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? status;
}
