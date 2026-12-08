export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function normalizeTime(value) {
  return String(value ?? '').slice(0, 5);
}

export function timeToMinutes(value) {
  const [hours, minutes] = normalizeTime(value).split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function addMinutes(time, minutes) {
  return minutesToTime(timeToMinutes(time) + minutes);
}

export function parseDate(date) {
  return new Date(`${date}T12:00:00Z`);
}

export function isValidDate(date) {
  if (!ISO_DATE.test(String(date))) return false;
  const parsed = parseDate(date);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function isValidTime(time) {
  return TIME.test(normalizeTime(time));
}
