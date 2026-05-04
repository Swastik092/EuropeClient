/**
 * Human-readable class start time (e.g. emails, confirmations).
 * @param {{ starts_at: Date | string }} classRow
 */
export function formatClassScheduleForEmail(classRow) {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(classRow.starts_at))
  } catch {
    return String(classRow.starts_at)
  }
}
