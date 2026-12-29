const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** "2026-03-15T15:30", the format used by the phone's date picker and stored on an expense. */
export function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** "15 Mar 2026, 15:30" */
export function formatFull(local: string): string {
  const d = new Date(local);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** ["Nov 30", "15:30"] */
export function formatShort(local: string): [day: string, time: string] {
  const d = new Date(local);
  return [`${MONTHS[d.getMonth()]} ${d.getDate()}`, `${two(d.getHours())}:${two(d.getMinutes())}`];
}

/** "26/12/2026" */
export function formatDay(iso: string): string {
  const d = new Date(iso);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "2026-12-26" -> "26/12/2026", the same day in every time zone. */
export const formatDate = (date: string) => date.split('-').reverse().join('/');

/** "26/12/2026 15:30" */
export function formatDayTime(iso: string): string {
  const d = new Date(iso);
  return `${formatDay(iso)} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export const countPeople = (n: number) => (n === 1 ? '1 person' : `${n} people`);
