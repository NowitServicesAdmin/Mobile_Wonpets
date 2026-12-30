import { api } from './api';
import { absUrl, mapAppointment, mapPet, to12h } from './mappers';
import type { Appointment, Pet } from '../data/mock';
import { accessWindow, canShared, completeRequest, nameOf, sharedRangeItems } from '../utils/sharedAccess';

/**
 * "Shared with me" data - the mobile twin of the web's collaboratorOverviewService.
 * Every call for another owner's data sends their id in the `x-managed-owner` header
 * (the backend then checks the accepted collaboration, its dates and the shared pets).
 */
const withOwner = (ownerId: string) => ({ headers: { 'x-managed-owner': ownerId } });
const idOf = (v: any): string => (v && typeof v === 'object' ? String(v._id ?? v.id ?? '') : String(v ?? ''));
const day = (d?: string | null) => (d ? String(d).slice(0, 10) : '');
const two = (n: number) => String(n).padStart(2, '0');
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

export type ManagedAccount = {
  /** the collaboration record id */
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPhoto?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  ownerAddress?: string;
  petIds: string[];
  /** what the owner allows (see utils/sharedAccess); undefined = the server did not say */
  permissions?: string[];
  startDate: string;
  endDate: string;
  /** when the collaborator accepted; the shared calendar starts here if the owner set no start date */
  respondedAt?: string;
};
export type SharedPet = Pet & { ownerId: string; ownerName: string; ownerPhone?: string; ownerEmail?: string; ownerAddress?: string; permissions?: string[] };
export type SharedAppointment = Appointment & { ownerId: string; ownerName: string };
export type ManagedTask = {
  key: string;
  id: string;
  petId: string;
  ownerId: string;
  ownerName: string;
  time: string;
  rawTime: string;
  title: string;
  description: string;
  itemType: 'daily' | 'custom-task' | 'schedule' | 'medicine' | 'care' | 'appointment';
  status: 'completed' | 'upcoming';
  taskId?: string;
  prescriptionId?: string;
  medicineIndex?: number;
  apptStatus?: string;
};
/** One /schedules/range entry of a shared pet (key is unique per owner, description starts with "Shared by NAME"). */
export type SharedRangeItem = {
  key: string; itemType: string; id?: string; petId: string; date: string; time?: string; title: string; description?: string; status: string;
  ownerId: string; ownerName: string; templateId?: string; taskId?: string; prescriptionId?: string; medicineIndex?: number; [extra: string]: unknown;
};
export type SharedVaccination = { id: string; name: string; givenOn: string; nextDue: string; vet?: string };
export type SharedNote = { id: string; text: string; authorName: string; mine: boolean; shared: boolean; createdAt: string };
export type SharedPrescription = {
  diagnosis?: string;
  symptoms?: string;
  instructions?: string;
  doctorName?: string;
  followUpDate?: string;
  createdAt?: string;
  medicines: { name: string; dosage: string; frequency: string; duration: string; notes?: string }[];
};

const mapAccount = (c: any): ManagedAccount => ({
  id: String(c._id),
  ownerId: idOf(c.owner),
  ownerName: c.owner?.name || 'Pet owner',
  ownerPhoto: absUrl(c.owner?.profileImage),
  ownerPhone: c.owner?.phone || undefined,
  ownerEmail: c.owner?.email || undefined,
  ownerAddress: typeof c.owner?.address === 'string' ? c.owner.address : undefined,
  petIds: (c.pets || []).map(idOf),
  permissions: Array.isArray(c.permissions) ? c.permissions.map(String) : undefined,
  startDate: day(c.startDate),
  endDate: day(c.endDate),
  respondedAt: day(c.respondedAt) || undefined,
});

export const managedService = {
  /** Accepted collaborations that are active today (not upcoming, not expired). */
  async accounts(): Promise<ManagedAccount[]> {
    const { data } = await api.get('/collaborators/delegated');
    const today = todayIso();
    return (data.accounts || [])
      .map(mapAccount)
      .filter((a: ManagedAccount) => a.ownerId && !(a.startDate && today < a.startDate) && !(a.endDate && today > a.endDate));
  },

  async pets(accounts: ManagedAccount[]): Promise<SharedPet[]> {
    const lists = await Promise.all(
      accounts.filter((a) => canShared(a.permissions, 'view_pet_details')).map(async (a) => {
        try {
          const { data } = await api.get('/pets', withOwner(a.ownerId));
          return (data.pets || []).map((p: any) => ({
            ...mapPet(p),
            ownerId: a.ownerId,
            ownerName: a.ownerName,
            ownerPhone: a.ownerPhone,
            ownerEmail: a.ownerEmail,
            ownerAddress: a.ownerAddress,
            permissions: a.permissions,
          }));
        } catch {
          return [];
        }
      }),
    );
    return lists.flat();
  },

  async todaySchedule(accounts: ManagedAccount[]): Promise<ManagedTask[]> {
    const lists = await Promise.all(
      accounts.filter((a) => canShared(a.permissions, 'view_pet_details')).map(async (a) => {
        try {
          const { data } = await api.get('/schedules/today', withOwner(a.ownerId));
          return (data.schedules || []).map((s: any): ManagedTask => {
            const petId = idOf(s.petId);
            const base = {
              petId,
              ownerId: a.ownerId,
              ownerName: a.ownerName,
              time: to12h(s.time),
              rawTime: s.time || '',
              title: s.title || 'Task',
              description: s.description || '',
              status: (s.status === 'completed' ? 'completed' : 'upcoming') as ManagedTask['status'],
            };
            if (s.itemType === 'daily-task') {
              const id = String(s.templateId || s._id);
              return { ...base, key: `${a.ownerId}:d:${id}:${petId}:${s.time}`, id, itemType: 'daily' };
            }
            if (s.itemType === 'custom-task') {
              const id = String(s.taskId || s._id);
              return { ...base, key: `${a.ownerId}:c:${id}:${petId}:${s.time}`, id, taskId: id, itemType: 'custom-task' };
            }
            if (s.itemType === 'medicine') {
              return { ...base, key: `${a.ownerId}:m:${s._id}`, id: String(s._id), itemType: 'medicine', prescriptionId: String(s.prescriptionId), medicineIndex: s.medicineIndex };
            }
            if (s.itemType === 'care') {
              return { ...base, key: `${a.ownerId}:a:${s._id}`, id: String(s._id), itemType: 'care' };
            }
            return { ...base, key: `${a.ownerId}:s:${s._id}`, id: String(s._id), itemType: 'schedule' };
          });
        } catch {
          return [];
        }
      }),
    );
    return lists.flat();
  },

  /** Calendar items (appointments, care, tasks, medicine, vaccinations) of the shared pets for a span of days - web getSharedRange. */
  async range(accounts: ManagedAccount[], from: string, to: string, petId?: string): Promise<SharedRangeItem[]> {
    const lists = await Promise.all(
      accounts.filter((a) => canShared(a.permissions, 'view_pet_details')).map(async (a) => {
        try {
          const { data } = await api.get('/schedules/range', { params: { from, to, ...(petId ? { petId } : {}) }, ...withOwner(a.ownerId) });
          return sharedRangeItems<any>(data.items || [], { id: a.ownerId, name: a.ownerName }, accessWindow(a)).map((i): SharedRangeItem => ({ ...i, ownerName: a.ownerName }));
        } catch {
          return [] as SharedRangeItem[];
        }
      }),
    );
    return lists.flat();
  },

  /** Ticks one calendar item of a shared pet off on the owner's behalf - web setSharedItemDone. */
  async completeRangeItem(item: SharedRangeItem) {
    const req = completeRequest(item, true);
    if (!req) throw new Error("This item can't be completed from the calendar.");
    return api.put(req.path, req.body, withOwner(item.ownerId));
  },

  /** Marks a task / dose as done on the owner's behalf (the only write a collaborator can make on schedules). */
  async completeTask(t: ManagedTask) {
    const h = withOwner(t.ownerId);
    if (t.itemType === 'medicine') return api.put(`/schedules/medicine/${t.prescriptionId}/${t.medicineIndex}/${t.petId}/complete`, { time: t.rawTime }, h);
    if (t.itemType === 'daily') return api.put(`/schedules/daily/${t.id}/${t.petId}/complete`, {}, h);
    if (t.itemType === 'custom-task') return api.put(`/schedules/owner-task/${t.taskId || t.id}/${t.petId}/complete`, {}, h);
    if (t.itemType === 'care') return api.put(`/schedules/care/${t.id}/${t.petId}/complete`, {}, h);
    return api.put(`/schedules/${t.id}/complete`, {}, h);
  },

  async appointments(accounts: ManagedAccount[]): Promise<SharedAppointment[]> {
    const lists = await Promise.all(
      accounts.filter((a) => canShared(a.permissions, 'view_appointments')).map(async (a) => {
        try {
          const { data } = await api.get('/appointments', withOwner(a.ownerId));
          return (data.appointments || []).map((x: any) => ({ ...mapAppointment(x), ownerId: a.ownerId, ownerName: a.ownerName }));
        } catch {
          return [];
        }
      }),
    );
    return lists.flat();
  },

  async vaccinations(petId: string, ownerId: string): Promise<SharedVaccination[]> {
    const { data } = await api.get(`/vaccinations/pet/${petId}`, withOwner(ownerId));
    return (data.vaccinations || []).map((v: any) => ({
      id: String(v._id),
      name: v.vaccineName || 'Vaccine',
      givenOn: day(v.vaccinationDate),
      nextDue: day(v.nextDueDate),
      vet: nameOf(v.veterinarian), // populated { _id, name } on new records, a plain string on old ones
    }));
  },

  /** Notes you wrote (private until you share them) plus the ones already shared with the owner. */
  async notes(petId: string, ownerId: string, meId: string): Promise<SharedNote[]> {
    const { data } = await api.get(`/pet-notes/pet/${petId}`, withOwner(ownerId));
    return (data.notes || []).map((n: any) => {
      const authorId = idOf(n.author);
      return { id: String(n._id), text: n.text || '', authorName: n.author?.name || (n.authorRole === 'owner' ? 'Owner' : 'Collaborator'), mine: authorId === meId, shared: !!n.sharedWithOwner, createdAt: day(n.createdAt) };
    });
  },
  async addNote(petId: string, ownerId: string, text: string, shared: boolean) {
    await api.post('/pet-notes', { petId, text, shared }, withOwner(ownerId));
  },
  async setNoteShared(noteId: string, ownerId: string, shared: boolean) {
    await api.put(`/pet-notes/${noteId}/share`, { shared }, withOwner(ownerId));
  },
  async deleteNote(noteId: string, ownerId: string) {
    await api.delete(`/pet-notes/${noteId}`, withOwner(ownerId));
  },

  /** Reports a shared pet missing / found on the owner's behalf (same call as the web hero button). */
  async toggleMissing(petId: string, ownerId: string): Promise<{ isMissing: boolean; missingSince?: string }> {
    const { data } = await api.put(`/pets/${petId}/missing`, {}, withOwner(ownerId));
    return { isMissing: !!data.isMissing, missingSince: data.missingSince || undefined };
  },

  /** The latest prescription and next visit come back with the pet detail (the server leaves the prescription out without view_prescriptions). */
  async petDetail(petId: string, ownerId: string): Promise<{ prescription: SharedPrescription | null; nextVisit: string | null; healthBadge?: string }> {
    const { data } = await api.get(`/pets/${petId}`, withOwner(ownerId));
    const p = data.pet?.latestPrescription;
    return {
      prescription: p
        ? { diagnosis: p.diagnosis, symptoms: p.symptoms, instructions: p.instructions, doctorName: p.doctorName, followUpDate: day(p.followUpDate), createdAt: day(p.createdAt), medicines: p.medicines || [] }
        : null,
      nextVisit: data.pet?.nextVisit ? day(data.pet.nextVisit) : null,
      healthBadge: data.pet?.healthBadge,
    };
  },
};