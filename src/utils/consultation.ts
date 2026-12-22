/** Timing rules for visits: when Start / Join appear, and how long the doctor's records stay editable. */
export const JOIN_LEAD_MS = 10 * 60 * 1000;
export const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export type TimedVisit = { status: string; mode?: string; isoDate?: string; time24?: string; completedAt?: string };

/** Scheduled start in the device's time zone, or null when the date / time is missing. */
export function startsAt(a: TimedVisit): number | null {
  const t = /^(\d{1,2}):(\d{2})/.exec(a.time24 || '');
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(a.isoDate || '');
  if (!t || !d) return null;
  return new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2])).getTime();
}

/** True from 10 minutes before the start time (the server enforces the same rule). */
export function canStartNow(a: TimedVisit, now = Date.now()): boolean {
  const s = startsAt(a);
  return s === null || now >= s - JOIN_LEAD_MS;
}

/** A video call already in progress can always be rejoined; a confirmed one only near its start time. */
export function canJoinCall(a: TimedVisit, now = Date.now()): boolean {
  if (a.mode !== 'Online') return false;
  return a.status === 'In Progress' || (a.status === 'Confirmed' && canStartNow(a, now));
}

/** Records are editable while the visit is in progress and for 24 hours after it is completed. */
export function editState(a: TimedVisit, now = Date.now()): { editable: boolean; locked: boolean; until?: number } {
  if (a.status === 'In Progress') return { editable: true, locked: false };
  if (a.status !== 'Completed') return { editable: false, locked: false };
  const base = a.completedAt ? new Date(a.completedAt).getTime() : startsAt(a);
  if (base === null || !Number.isFinite(base)) return { editable: false, locked: true };
  const until = base + EDIT_WINDOW_MS;
  return now < until ? { editable: true, locked: false, until } : { editable: false, locked: true };
}

/** Web editors may store HTML; show it as plain text in the app's inputs. */
export function plainText(s: string): string {
  if (!/<\/?[a-z][^>]*>/i.test(s)) return s;
  return s
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
