/**
 * Doctor availability (web pages/doctor/DoctorAvailabilitySchedule.jsx): working days, breaks, holidays and the month preview.
 * Pure helpers so the rules can be tested.
 */

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Every 15 minutes of the day as "HH:mm" (same list as the web time selects). */
export const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => `${pad2(Math.floor(i / 4))}:${pad2((i % 4) * 15)}`);

/** "Mon – Fri", "Every day", "Mon, Wed, Sat", "None". */
export function dayRangeLabel(days: number[]) {
  const sorted = [...new Set((days || []).map(Number))].sort((a, b) => a - b);
  if (!sorted.length) return 'None';
  if (sorted.length === 7) return 'Every day';
  const name = (d: number) => WEEKDAY_SHORT[d];
  const contiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (contiguous && sorted.length >= 3) return `${name(sorted[0])} – ${name(sorted[sorted.length - 1])}`;
  return sorted.map(name).join(', ');
}

/** The calendar date (YYYY-MM-DD) a stored holiday date stands for ('' when it is not a date). */
export function dayKey(d: unknown) {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const dt = new Date(d as string);
  return Number.isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
}

export type Holiday = { startDate: string | Date; endDate: string | Date; reason?: string };
export type Break = { name: string; startTime: string; endTime: string };

/** A holiday that starts today or earlier (ongoing or over) can't be deleted. */
export const isHolidayLocked = (h: Holiday, today: string) => dayKey(h.startDate) <= today;

/** '' when the new holiday can be added, otherwise the message to show. */
export function holidayError(f: { startDate: string; endDate: string }) {
  if (!f.startDate || !f.endDate) return 'Please select both start and end dates.';
  if (f.endDate < f.startDate) return 'End date must be after start date.';
  return '';
}

/** '' when every break has a start before its end. */
export function breaksError(breaks: Break[]) {
  for (const b of breaks || []) {
    if (!b.startTime || !b.endTime) return 'Please set a start and end time for every break.';
    if (b.startTime >= b.endTime) return 'Break start time must be before end time.';
  }
  return '';
}

/** Whole schedule check before saving ('' = fine). */
export function scheduleError(s: { startTime: string; endTime: string; workingDays: number[]; breaks: Break[] }) {
  if (!s.startTime || !s.endTime || s.startTime >= s.endTime) return 'Closing time must be after opening time.';
  if (!s.workingDays.length) return 'Pick at least one working day.';
  return breaksError(s.breaks);
}

/** How a day looks in the Availability Preview. Holidays win over days off. */
export function previewStatus(iso: string, workingDays: number[], holidays: Holiday[]): 'holiday' | 'off' | 'work' {
  const inHoliday = holidays.some((h) => {
    const from = dayKey(h.startDate);
    const to = dayKey(h.endDate || h.startDate);
    return !!from && !!to && iso >= from && iso <= to;
  });
  if (inHoliday) return 'holiday';
  return workingDays.includes(new Date(`${iso}T00:00:00`).getDay()) ? 'work' : 'off';
}

/** Summary tile text, same as the web: "None", "1 (Lunch Break)", "3 breaks". */
export const breaksSummary = (breaks: Break[]) =>
  !breaks.length ? 'None' : breaks.length === 1 ? `1 (${breaks[0].name || 'Break'})` : `${breaks.length} breaks`;
