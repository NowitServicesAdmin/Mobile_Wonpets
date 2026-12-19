/** Accepts "09:00", "9:00 AM", "5:30 pm" and returns minutes since midnight. */
export function timeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})\s*([ap]m)?$/i.exec((time || "").trim());
  if (!match) return 0;
  let h = Number(match[1]);
  const m = Number(match[2]);
  const mer = match[3]?.toLowerCase();
  if (mer === "pm" && h !== 12) h += 12;
  if (mer === "am" && h === 12) h = 0;
  return h * 60 + m;
}

const two = (n: number) => String(n).padStart(2, "0");

/** Every 30 minutes, labelled like the web schedule ("09:30 AM"). */
export const timeOptions = Array.from({ length: 48 }, (_, i) => {
  const mins = i * 30;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const mer = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const label = `${two(h12)}:${two(m)} ${mer}`;
  return { label, value: label };
});

/** Appointment dates in the mock data are "dd/MM". */
export const todayDDMM = () => {
  const d = new Date();
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
};

/** Why a new care task can't be saved yet ('' = fine). Same rules as the web care form. */
export const taskFormError = (f: { title: string; date: string; time: string; repeating: boolean; endDate?: string }, now = new Date()) => {
  if (!f.title.trim() || !f.date || !f.time) return 'Title, date and time are required.';
  if (f.repeating && f.endDate && f.endDate < f.date) return "The repeat end date can't be before the start date.";
  const [y, m, d] = f.date.split('-').map(Number);
  if (new Date(y, m - 1, d, 0, timeToMinutes(f.time)) < now) return 'Please choose a date and time in the future.';
  return '';
};

/* ------------------------- task calendar (web Calender.jsx) ------------------------- */

/** Colour / icon bucket of a calendar item - same buckets and colours as the web Pet Calendar. */
export const CAL_CATS = {
  appointment: { label: 'Appointment', color: '#f5a50b', soft: '#fdebc4', icon: 'medkit-outline' },
  feeding: { label: 'Feeding', color: '#f97316', soft: '#ffe3d0', icon: 'restaurant-outline' },
  walk: { label: 'Walk & Play', color: '#16a34a', soft: '#d9f5e3', icon: 'paw-outline' },
  medication: { label: 'Medicine', color: '#8b3fe0', soft: '#eadbfb', icon: 'medical-outline' },
  grooming: { label: 'Grooming', color: '#1f7ae0', soft: '#d6e8fb', icon: 'cut-outline' },
  vaccine: { label: 'Vaccination', color: '#e11d74', soft: '#fcd9ea', icon: 'bandage-outline' },
  training: { label: 'Training', color: '#0d9488', soft: '#d0f3ef', icon: 'star-outline' },
  daily: { label: 'Daily Task', color: '#0ea5e9', soft: '#d7effc', icon: 'repeat-outline' },
  other: { label: 'Other', color: '#64748b', soft: '#e4e8ee', icon: 'document-text-outline' },
} as const;
export type CalCat = keyof typeof CAL_CATS;

// Care "type" values (and admin task categories) that map onto a calendar colour.
const TYPE_ALIASES: Record<string, string> = {
  vaccination: 'vaccine', vaccines: 'vaccine', vet_checkup: 'appointment', health: 'vaccine', medicine: 'medication', meds: 'medication',
  play: 'walk', walking: 'walk', exercise: 'walk', bath: 'grooming', food: 'feeding', meal: 'feeding', water: 'feeding',
};
const catKey = (type: unknown, fallback: CalCat = 'other'): CalCat => {
  const k = String(type || '').toLowerCase().trim();
  const key = TYPE_ALIASES[k] || k;
  return key in CAL_CATS && key !== 'daily' ? (key as CalCat) : fallback;
};

type CalLike = { itemType: string; careType?: string; category?: string; status?: string; date: string; ownerId?: string; petId?: string; pet?: { _id: string; name: string; image?: string; animalType?: string } };

/** Which colour bucket a /schedules/range item belongs to (web categoryOfItem). */
export function calCategory(it: CalLike): CalCat {
  switch (it.itemType) {
    case 'appointment': return 'appointment';
    case 'medicine': return 'medication';
    case 'vaccination': return 'vaccine';
    case 'care': return catKey(it.careType);
    case 'daily-task': { const k = catKey(it.category, 'daily'); return k === 'other' ? 'daily' : k; }
    case 'custom-task':
    case 'schedule': return 'daily';
    default: return 'other';
  }
}

/** Items whose completion counts towards progress / the green "all done" day. Appointments belong to the vet and vaccinations are recorded by the vet. */
/** Items whose completion counts (progress bar, green day). Owner: tasks only. Doctor calendar: the appointments themselves. */
export const trackableOf = <T extends { itemType: string }>(items: T[], doctor = false): T[] =>
  items.filter((i) => i.itemType !== 'vaccination' && (doctor || i.itemType !== 'appointment'));

/** Doctor calendar colours: one per appointment status (web DOCTOR_CATS). */
export const DOCTOR_CATS = {
  'd-pending': { label: 'Pending', color: '#f5a50b', soft: '#fdebc4', icon: 'medkit-outline' },
  'd-confirmed': { label: 'Confirmed', color: '#1f7ae0', soft: '#d6e8fb', icon: 'medkit-outline' },
  'd-progress': { label: 'In Progress', color: '#8b3fe0', soft: '#eadbfb', icon: 'medkit-outline' },
  'd-completed': { label: 'Completed', color: '#16a34a', soft: '#d9f5e3', icon: 'medkit-outline' },
} as const;
export type DoctorCat = keyof typeof DOCTOR_CATS;
export const doctorCategoryOf = (it: { appointmentStatus?: string }): DoctorCat =>
  it.appointmentStatus === 'Pending' ? 'd-pending'
    : it.appointmentStatus === 'In Progress' ? 'd-progress'
      : it.appointmentStatus === 'Completed' ? 'd-completed'
        : 'd-confirmed';

export const CAL_STATUS_LABEL = { pending: 'Due today', scheduled: 'Scheduled', completed: 'Done', missed: 'Missed' } as const;

/** "completed", "pending" (today), "scheduled" (future), "missed" (past) - null for appointments (the vet side owns those). */
export function calStatusKey(it: CalLike, todayIso: string): keyof typeof CAL_STATUS_LABEL | null {
  if (it.status === 'completed') return 'completed';
  if (it.itemType === 'appointment') return null;
  if (it.date < todayIso) return 'missed';
  if (it.date > todayIso) return 'scheduled';
  return 'pending';
}

/** Can this item be ticked off here? Today or earlier, not done yet, not an appointment / vaccination. One-way: no undo. */
export const canTickCal = (it: CalLike, todayIso: string) =>
  it.itemType !== 'appointment' && it.itemType !== 'vaccination' && it.status !== 'completed' && it.date <= todayIso;

const allDoneOf = (list: CalLike[], doctor = false) => { const t = trackableOf(list, doctor); return t.length > 0 && t.every((e) => e.status === 'completed'); };

/** What a month cell shows: the pets with something that day (shared pets first), task counts and whether every trackable task is done. */
export function daySummary(list: CalLike[], doctor = false) {
  const seen = new Map<string, { _id: string; name: string; image?: string; animalType?: string; shared: boolean }>();
  for (const e of list) {
    if (!e.pet) continue;
    const shared = !!e.ownerId;
    const prev = seen.get(e.pet._id);
    if (!prev) seen.set(e.pet._id, { ...e.pet, shared });
    else if (shared) prev.shared = true;
  }
  const trackable = trackableOf(list, doctor);
  const done = trackable.filter((e) => e.status === 'completed').length;
  const own = list.filter((e) => !e.ownerId);
  const shared = list.filter((e) => e.ownerId);
  return {
    pets: [...seen.values()].sort((a, b) => Number(b.shared) - Number(a.shared)),
    total: list.length,
    trackable: trackable.length,
    done,
    allDone: trackable.length > 0 && done === trackable.length,
    own: { count: own.length, allDone: allDoneOf(own, doctor) },
    shared: { count: shared.length, allDone: allDoneOf(shared, doctor) },
  };
}

/** Colour dots for a month tile: the distinct categories of the day, in time order, at most `max`, plus how many more. */
export function dayCats(list: { category: string }[], max = 3) {
  const all = [...new Set(list.map((i) => i.category))];
  return { shown: all.slice(0, max), more: Math.max(0, all.length - max) };
}

/** Month grid starting on Sunday: null for the blank cells before the 1st and after the last day. */
export function monthCells(y: number, m: number): (number | null)[] {
  const out: (number | null)[] = Array(new Date(y, m, 1).getDay()).fill(null);
  const total = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= total; d++) out.push(d);
  while (out.length % 7) out.push(null);
  return out;
}

export const isoOfDay = (y: number, m: number, d: number) => `${y}-${two(m + 1)}-${two(d)}`;

/** First and last day of a month, for GET /schedules/range. */
export const monthRange = (y: number, m: number) => ({ from: isoOfDay(y, m, 1), to: isoOfDay(y, m, new Date(y, m + 1, 0).getDate()) });

/** Move the month by `dir` and keep the selected day inside it (31 Jan -> 28/29 Feb), like the web calendar. */
export function shiftMonth(y: number, m: number, dir: number, selectedIso: string) {
  const dt = new Date(y, m + dir, 1);
  const ny = dt.getFullYear();
  const nm = dt.getMonth();
  const day = Math.min(Number(selectedIso.slice(8, 10)) || 1, new Date(ny, nm + 1, 0).getDate());
  return { y: ny, m: nm, selected: isoOfDay(ny, nm, day) };
}

/* ------------------------- care activities (web Care page) ------------------------- */
/** `value` is what the API stores (web careConfig CARE_TYPES). */
export const CARE_TYPES = [
  { value: 'feeding', label: 'Feeding', icon: 'restaurant-outline', color: '#EA580C', soft: '#FFEDD5' },
  { value: 'grooming', label: 'Grooming', icon: 'cut-outline', color: '#2563EB', soft: '#DBEAFE' },
  { value: 'medication', label: 'Medication', icon: 'medical-outline', color: '#F43F5E', soft: '#FFE4E6' },
  { value: 'vaccination', label: 'Vaccination', icon: 'bandage-outline', color: '#EA580C', soft: '#FFEDD5' },
  { value: 'vet_checkup', label: 'Vet Checkup', icon: 'medkit-outline', color: '#9333EA', soft: '#F3E8FF' },
  { value: 'exercise', label: 'Exercise', icon: 'paw-outline', color: '#D97706', soft: '#FEF3C7' },
  { value: 'training', label: 'Training', icon: 'school-outline', color: '#7C3AED', soft: '#EDE9FE' },
  { value: 'other', label: 'Other', icon: 'ellipsis-horizontal', color: '#475569', soft: '#F1F5F9' },
] as const;
export const careTypeOf = (value?: string) => CARE_TYPES.find((t) => t.value === value) ?? CARE_TYPES[CARE_TYPES.length - 1];

export const REPEAT_OPTIONS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
  { value: 'custom', label: 'Selected days' },
] as const;
export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** value = minutes before the activity ('none' = no reminder). */
export const REMINDER_OPTIONS = [
  { value: 'none', label: 'No reminder' },
  { value: '0', label: 'At time of activity' },
  { value: '5', label: '5 minutes before' },
  { value: '15', label: '15 minutes before' },
  { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
] as const;

/** "One time" | "Every day" | "Mon, Wed" (web getRepeatSummary). */
export function repeatSummary(repeat?: string | null, daysOfWeek: number[] = []) {
  if (!repeat || repeat === 'none') return 'One time';
  if (repeat === 'custom') return daysOfWeek.map((d) => WEEKDAY_LABELS[d]).filter(Boolean).join(', ') || 'Selected days';
  return REPEAT_OPTIONS.find((o) => o.value === repeat)?.label ?? 'Does not repeat';
}
export const reminderLabel = (minutes?: number | null) => REMINDER_OPTIONS.find((o) => o.value === (minutes == null ? 'none' : String(minutes)))?.label ?? 'No reminder';

/** "9:30 AM" / "09:30" -> "09:30" (what the care API stores). */
export const to24 = (t: string) => { const m = timeToMinutes(t); return `${two(Math.floor(m / 60))}:${two(m % 60)}`; };

export type CareForm = { petId: string; type: string; name: string; date: string; time: string; repeat: string; repeatUntil: string; daysOfWeek: number[]; reminder: string; notes: string };

/**
 * Why the care activity can't be saved ('' = fine) - same checks and wording as the web AddCareActivityForm.
 * `original` = the saved date and time when editing: a past time is only refused if the schedule was changed.
 */
export function careFormError(f: CareForm, now = new Date(), original?: { date: string; time: string }): string {
  if (!f.petId) return 'Please select a pet.';
  if (!f.type) return 'Please choose an activity type.';
  if (!f.name.trim()) return 'Please enter an activity name.';
  if (!f.date || !f.time) return 'Please choose a date and time.';
  if (f.repeat !== 'none' && f.repeatUntil && f.repeatUntil < f.date) return "The repeat end date can't be before the start date.";
  if (f.repeat === 'custom' && !f.daysOfWeek.length) return 'Please pick at least one day of the week.';
  const changed = !original || original.date !== f.date || to24(original.time) !== to24(f.time);
  const [y, m, d] = f.date.split('-').map(Number);
  if (changed && new Date(y, m - 1, d, 0, timeToMinutes(f.time)) < now) return 'Please choose a date and time in the future.';
  return '';
}

/** The body for POST /care and PUT /care/:id. */
export const carePayload = (f: CareForm) => ({
  petId: f.petId,
  type: f.type,
  name: f.name.trim(),
  date: f.date,
  time: to24(f.time),
  repeat: f.repeat,
  repeatUntil: f.repeat !== 'none' && f.repeatUntil ? f.repeatUntil : null,
  daysOfWeek: f.repeat === 'custom' ? [...f.daysOfWeek].sort((a, b) => a - b) : [],
  reminderMinutes: f.reminder === 'none' ? null : Number(f.reminder),
  notes: f.notes.trim(),
});

/** "09:30" / "9:30 am" -> "09:30 AM" (the label style of timeOptions). */
export const toTimeLabel = (t: string) => {
  const m = timeToMinutes(t);
  const h24 = Math.floor(m / 60);
  return `${two(h24 % 12 === 0 ? 12 : h24 % 12)}:${two(m % 60)} ${h24 >= 12 ? 'PM' : 'AM'}`;
};
