import { useCallback, useEffect, useMemo, useState } from 'react';
import { useManaged } from '../context/ManagedContext';
import { useLiveSync } from '../context/LiveSyncContext';
import type { ScheduleItem } from '../context/PetsContext';
import { ManagedTask, SharedAppointment, SharedPet, managedService, todayIso } from '../services/managed.service';
import { todaysVisitRows } from '../utils/sharedAccess';

/**
 * Pets other owners shared with me + their care tasks and visits for today, shaped for the owner dashboard's
 * Today's Schedule (the web merges them the same way). Empty and silent when nobody shared anything.
 */
export function useSharedToday() {
  const { accounts } = useManaged();
  const { tick } = useLiveSync();
  const [pets, setPets] = useState<SharedPet[]>([]);
  const [tasks, setTasks] = useState<ManagedTask[]>([]);
  const [appts, setAppts] = useState<SharedAppointment[]>([]);

  const refresh = useCallback(async () => {
    if (!accounts.length) { setPets([]); setTasks([]); setAppts([]); return; }
    const [p, t, a] = await Promise.all([
      managedService.pets(accounts).catch(() => [] as SharedPet[]),
      managedService.todaySchedule(accounts).catch(() => [] as ManagedTask[]),
      managedService.appointments(accounts).catch(() => [] as SharedAppointment[]),
    ]);
    setPets(p); setTasks(t); setAppts(a);
  }, [accounts]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (tick) refresh(); }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const petIds = useMemo(() => new Set(pets.map((p) => p.id)), [pets]);

  const scheduleFor = useCallback((petId: string): ScheduleItem[] => {
    const own: ScheduleItem[] = tasks.filter((t) => t.petId === petId).map((t) => ({
      id: t.id, petId: t.petId, time: t.time, title: t.title, description: t.description, itemType: t.itemType, status: t.status,
      taskId: t.taskId, prescriptionId: t.prescriptionId, medicineIndex: t.medicineIndex, rawTime: t.rawTime, ownerId: t.ownerId, ownerName: t.ownerName,
    }));
    const visits: ScheduleItem[] = todaysVisitRows(appts, petId, todayIso()).map((v) => ({
      id: v.id, petId, time: v.time, title: v.title, description: v.description, itemType: v.itemType, status: v.status, apptStatus: v.apptStatus, ownerId: v.ownerId, ownerName: v.ownerName,
    }));
    return [...own, ...visits];
  }, [tasks, appts]);

  /** Ticks a shared task / dose off on the owner's behalf; rolls back if the server refuses. */
  const complete = useCallback(async (item: ScheduleItem) => {
    const t = tasks.find((x) => x.petId === item.petId && x.id === item.id && x.itemType === item.itemType && x.time === item.time);
    if (!t) throw new Error('Task not found');
    const mark = (status: ManagedTask['status']) => setTasks((xs) => xs.map((x) => (x.key === t.key ? { ...x, status } : x)));
    mark('completed');
    try { await managedService.completeTask(t); } catch (e) { mark('upcoming'); throw e; }
  }, [tasks]);

  return { pets, petIds, scheduleFor, complete, refresh };
}