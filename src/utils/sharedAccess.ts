import { timeToMinutes } from './schedule';

/** What an owner can let a collaborator do - keep in sync with COLLABORATOR_PERMISSIONS in WONPET_backend/models/Collaborator.js. */
export type SharedPermission = 'view_pet_details' | 'view_appointments' | 'join_appointments' | 'view_prescriptions' | 'view_medical_records' | 'view_orders';

/**
 * Does this shared account allow `permission`?
 * `undefined` means the server did not send the list - allow, the backend still enforces every call (403).
 */
export const canShared = (permissions: string[] | undefined, permission: SharedPermission): boolean => !permissions || permissions.includes(permission);

/** "3 pets from 2 owners" */
export const sharedSummary = (petCount: number, ownerCount: number): string =>
  `${petCount} ${petCount === 1 ? 'pet' : 'pets'} from ${ownerCount} ${ownerCount === 1 ? 'owner' : 'owners'}`;

/** How many different owners share these pets (the "from M owners" part of the summary). */
export const ownerCountOf = (pets: { ownerId: string }[]): number => new Set(pets.map((p) => p.ownerId)).size;

/** "Shared by Priya" - the label on a shared pet's schedule. */
export const sharedByLabel = (ownerName?: string): string => `Shared by ${ownerName || 'owner'}`;

type Row = { petId: string; time: string; status: 'completed' | 'upcoming' };
type Appt = { id: string; petId?: string; isoDate?: string; status: string; time: string; time24?: string; reason?: string; mode: string; doctor?: string; ownerId: string; ownerName: string };

/** Today's visits of one pet as schedule rows (cancelled ones are left out), like the web SharedPetDetails. */
export function todaysVisitRows(appts: Appt[], petId: string, todayIso: string) {
  return appts
    .filter((a) => a.petId === petId && a.isoDate === todayIso && a.status !== 'Cancelled')
    .map((a) => ({
      key: `appt:${a.id}`,
      id: a.id,
      petId,
      ownerId: a.ownerId,
      ownerName: a.ownerName,
      time: a.time,
      rawTime: a.time24 || '',
      title: a.reason || (a.mode === 'Clinic Visit' ? 'Vet Appointment' : `${a.mode} Appointment`),
      description: `${a.mode}${a.doctor ? ` · ${a.doctor}` : ''}`,
      itemType: 'appointment' as const,
      status: (a.status === 'Completed' ? 'completed' : 'upcoming') as 'completed' | 'upcoming',
      apptStatus: a.status,
    }));
}

/** Rows of one pet (or all pets for 'all'), earliest first. */
export function rowsForPet<T extends Row>(rows: T[], petId: string): T[] {
  return rows.filter((r) => petId === 'all' || r.petId === petId).sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
}

/** Done / total / percent over the rows a person can tick off (visits are view-only, so they do not count). */
export function progressOf(rows: (Row & { itemType: string })[]) {
  const actionable = rows.filter((r) => r.itemType !== 'appointment');
  const done = actionable.filter((r) => r.status === 'completed').length;
  return { done, total: actionable.length, left: actionable.length - done, pct: actionable.length ? Math.round((done / actionable.length) * 100) : 0 };
}

/** First / last day (YYYY-MM-DD) a shared calendar item may fall on: the day access began .. the day it ends (empty = open ended). */
export function accessWindow(a: { startDate?: string; endDate?: string; respondedAt?: string }) {
  return { first: String(a.startDate || a.respondedAt || '').slice(0, 10), last: String(a.endDate || '').slice(0, 10) };
}

type RangeItem = { key: string; date: string; description?: string };

/**
 * One owner's /schedules/range items for the shared calendar: only the days inside the access window, keys made unique per owner,
 * and the description prefixed "Shared by NAME" - same as the web getSharedRange.
 */
export function sharedRangeItems<T extends RangeItem>(items: T[], owner: { id: string; name: string }, win: { first: string; last: string }): (T & { ownerId: string })[] {
  return items
    .filter((i) => (!win.first || i.date >= win.first) && (!win.last || i.date <= win.last))
    .map((i) => ({ ...i, key: `${owner.id}:${i.key}`, ownerId: owner.id, description: [sharedByLabel(owner.name), i.description].filter(Boolean).join(' · ') }));
}

type DoneItem = { itemType: string; id?: string; petId: string; date: string; time?: string; templateId?: string; taskId?: string; prescriptionId?: string; medicineIndex?: number };

/**
 * The request that ticks one calendar item off. Mine: care uses PATCH /care/:id/status, the rest PUT /schedules/... (web setCalendarItemDone).
 * `forOwner` = true for a shared pet: every type goes through /schedules/... on the owner's behalf with { date, time } (web setSharedItemDone).
 * Returns null for items that cannot be completed from the calendar (appointments, vaccinations).
 */
export function completeRequest(item: DoneItem, forOwner = false): { method: 'put' | 'patch'; path: string; body: Record<string, unknown> } | null {
  const { itemType, petId, date } = item;
  const shared = { date, time: item.time };
  switch (itemType) {
    case 'care': return forOwner ? { method: 'put', path: `/schedules/care/${item.id}/${petId}/complete`, body: shared } : { method: 'patch', path: `/care/${item.id}/status`, body: { status: 'completed', date } };
    case 'daily-task': return { method: 'put', path: `/schedules/daily/${item.templateId}/${petId}/complete`, body: forOwner ? shared : { date } };
    case 'custom-task': return { method: 'put', path: `/schedules/owner-task/${item.taskId}/${petId}/complete`, body: forOwner ? shared : { date } };
    case 'medicine': return { method: 'put', path: `/schedules/medicine/${item.prescriptionId}/${item.medicineIndex}/${petId}/complete`, body: forOwner ? shared : { time: item.time, date } };
    case 'schedule': return { method: 'put', path: `/schedules/${item.id}/complete`, body: forOwner ? shared : {} };
    default: return null;
  }
}

/** A backend field that is now populated ({ _id, name }) or still a plain string / id: the name to show, or undefined. */
export const nameOf = (v: unknown): string | undefined => {
  if (!v) return undefined;
  if (typeof v === 'string') return /^[a-f0-9]{24}$/i.test(v) ? undefined : v;
  const n = (v as { name?: unknown }).name;
  return typeof n === 'string' && n.trim() ? n : undefined;
};
