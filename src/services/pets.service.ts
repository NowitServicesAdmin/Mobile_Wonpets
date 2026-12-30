import { api, fileFromUri } from './api';
import { mapPet, to24h } from './mappers';
import type { Pet } from '../data/mock';
import { completeRequest } from '../utils/sharedAccess';

export type PetInput = {
  name: string;
  animalType: string;
  breed: string;
  gender: string;
  dob: string; // YYYY-MM-DD
  weight: string | number;
  /** local file uri from the image picker - only sent when it changed */
  imageUri?: string;
};

const toForm = (p: Partial<PetInput>) => {
  const f = new FormData();
  (['name', 'animalType', 'breed', 'gender', 'dob', 'weight'] as const).forEach((k) => {
    if (p[k] !== undefined && p[k] !== '') f.append(k, String(p[k]));
  });
  if (p.imageUri) f.append('profileImage', fileFromUri(p.imageUri, 'pet'));
  return f;
};
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

export const petsService = {
  async list(): Promise<Pet[]> {
    const { data } = await api.get('/pets');
    return (data.pets || []).map(mapPet);
  },
  async get(id: string): Promise<Pet & { healthBadge?: string; nextVisit?: string | null; lastCheckDate?: string | null }> {
    const { data } = await api.get(`/pets/${id}`);
    return { ...mapPet(data.pet), healthBadge: data.pet.healthBadge, nextVisit: data.pet.nextVisit, lastCheckDate: data.pet.lastCheckDate };
  },
  async create(p: PetInput): Promise<Pet> {
    const { data } = await api.post('/pets', toForm(p), multipart);
    return mapPet(data.pet);
  },
  async update(id: string, p: Partial<PetInput>): Promise<Pet> {
    const { data } = await api.put(`/pets/${id}`, toForm(p), multipart);
    return mapPet(data.pet);
  },
  async remove(id: string) {
    await api.delete(`/pets/${id}`);
  },
  async toggleFavorite(id: string): Promise<boolean> {
    const { data } = await api.put(`/pets/${id}/favorite`);
    return !!data.favorite;
  },
  async toggleMissing(id: string): Promise<{ isMissing: boolean; missingSince: string | null }> {
    const { data } = await api.put(`/pets/${id}/missing`);
    return { isMissing: !!data.isMissing, missingSince: data.missingSince };
  },
  async breeds(animal: string): Promise<string[]> {
    const { data } = await api.get(`/visit-types/breeds/${encodeURIComponent(animal)}`);
    return (data.breeds || []).map((b: any) => b.label || b.value).filter(Boolean);
  },
  async addBreed(animal: string, label: string) {
    await api.post(`/visit-types/breeds/${encodeURIComponent(animal)}`, { label, value: label });
  },
};

/* ----------------------- today's schedule + owner tasks ---------------------- */
export type RawSchedule = {
  _id: string;
  petId: { _id: string } | string;
  title: string;
  description?: string;
  time: string;
  status: string; // "upcoming" | "completed" | "pending"
  itemType?: 'daily-task' | 'custom-task' | 'medicine' | 'care';
  templateId?: string;
  taskId?: string;
  prescriptionId?: string;
  medicineIndex?: number;
};

/** One GET /schedules/range entry: appointment, care, daily task, own task, medicine, one-time schedule or vaccination for one day. */
export type CalendarItem = {
  key: string;
  itemType: string;
  id?: string;
  petId: string;
  pet?: { _id: string; name: string; image?: string; animalType?: string };
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  timeLabel?: string;
  title: string;
  description?: string;
  status: string; // "completed" | "upcoming"
  repeat?: string;
  careType?: string;
  category?: string;
  appointmentStatus?: string;
  templateId?: string;
  taskId?: string;
  prescriptionId?: string;
  medicineIndex?: number;
  /** set on a shared pet's item (see managedService.range) */
  ownerId?: string;
  ownerName?: string;
};

export const scheduleService = {
  async today(): Promise<RawSchedule[]> {
    const { data } = await api.get('/schedules/today');
    return data.schedules || [];
  },
  /** Everything my calendar shows for a span of days (max 62) - web getScheduleRange. Repeats are expanded by the server. */
  async range(from: string, to: string, petId?: string): Promise<CalendarItem[]> {
    const { data } = await api.get('/schedules/range', { params: { from, to, ...(petId ? { petId } : {}) } });
    return data.items || [];
  },
  /** Ticks one of my own calendar items off for its day (one-way) - web setCalendarItemDone(item, true). */
  async completeRangeItem(item: CalendarItem) {
    const req = completeRequest({ ...item, petId: String(item.petId) });
    if (!req) throw new Error("This item can't be completed from the calendar.");
    return req.method === 'patch' ? api.patch(req.path, req.body) : api.put(req.path, req.body);
  },
  async createOneOff(p: { petId: string; title: string; description: string; date: string; time: string }) {
    await api.post('/schedules', { ...p, time: to24h(p.time) });
  },
  async completeOneOff(id: string) {
    await api.put(`/schedules/${id}/complete`);
  },
  async completeCare(id: string, petId: string) {
    await api.put(`/schedules/care/${id}/${petId}/complete`);
  },
  async completeDaily(templateId: string, petId: string) {
    await api.put(`/schedules/daily/${templateId}/${petId}/complete`);
  },
  async completeOwnerTask(taskId: string, petId: string) {
    await api.put(`/schedules/owner-task/${taskId}/${petId}/complete`);
  },
  async completeMedicine(prescriptionId: string, medicineIndex: number, petId: string, time: string) {
    await api.put(`/schedules/medicine/${prescriptionId}/${medicineIndex}/${petId}/complete`, { time: to24h(time) });
  },

  async ownerTasks(): Promise<any[]> {
    const { data } = await api.get('/owner-tasks');
    return data.tasks || [];
  },
  async createOwnerTask(p: { petId: string; title: string; description: string; time: string; startDate: string; endDate: string | null }) {
    const { data } = await api.post('/owner-tasks', { ...p, time: to24h(p.time), recurrence: 'daily' });
    return data.task;
  },
  async updateOwnerTask(id: string, p: Record<string, any>) {
    const body = { ...p };
    if (body.time) body.time = to24h(body.time);
    const { data } = await api.put(`/owner-tasks/${id}`, body);
    return data.task;
  },
  async deleteOwnerTask(id: string) {
    await api.delete(`/owner-tasks/${id}`);
  },

  async dailyTasks(petId: string): Promise<{ _id: string; title: string; description: string; time: string; enabled: boolean }[]> {
    const { data } = await api.get('/owner-tasks/daily-tasks', { params: { petId } });
    return data.dailyTasks || [];
  },
  async setDailyEnabled(templateId: string, petId: string, enabled: boolean) {
    await api.put(`/owner-tasks/daily-tasks/${templateId}/preference`, { petId, enabled });
  },
};

/* ------------------------------ care activities ------------------------------ */
/** One activity of the web Care page (GET /care). Repeating ones carry the days they were ticked off in completedDates. */
export type CareActivity = {
  id: string; careId?: string; petId: string; type: string; name: string; date: string; time: string;
  repeat: string; repeatUntil?: string | null; daysOfWeek: number[]; reminderMinutes: number | null; notes: string; status: string;
};
const mapCare = (a: any): CareActivity => ({
  id: String(a._id),
  careId: a.careId,
  petId: String(a.petId?._id ?? a.petId ?? ''),
  type: a.type || 'other',
  name: a.name || '',
  date: String(a.date || '').slice(0, 10),
  time: a.time || '',
  repeat: a.repeat || 'none',
  repeatUntil: a.repeatUntil || null,
  daysOfWeek: Array.isArray(a.daysOfWeek) ? a.daysOfWeek.map(Number) : [],
  reminderMinutes: a.reminderMinutes ?? null,
  notes: a.notes || '',
  status: a.status || (a.completed ? 'completed' : 'pending'),
});

export const careService = {
  async list(): Promise<CareActivity[]> {
    const { data } = await api.get('/care');
    return (data.activities || []).map(mapCare);
  },
  /** `ownerId` only when a doctor adds a task to a pet an owner shared with them (x-managed-owner). */
  async create(payload: Record<string, unknown>, ownerId?: string): Promise<CareActivity> {
    const { data } = await api.post('/care', payload, ownerId ? { headers: { 'x-managed-owner': ownerId } } : undefined);
    return mapCare(data.activity || data.care || data);
  },
  async update(id: string, payload: Record<string, unknown>): Promise<CareActivity> {
    const { data } = await api.put(`/care/${id}`, payload);
    return mapCare(data.activity || data.care || data);
  },
  /** 'pending' | 'in_progress' | 'completed' - web updateCareActivityStatus */
  async setStatus(id: string, status: string) {
    await api.patch(`/care/${id}/status`, { status });
  },
  async remove(id: string) {
    await api.delete(`/care/${id}`);
  },
};