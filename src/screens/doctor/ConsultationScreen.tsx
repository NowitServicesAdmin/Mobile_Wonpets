import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toast } from '../../components/WonPetsAlert';
import { isoLocal } from '../../components/common/DateStrip';
import { useRemote } from '../../hooks/useRemote';
import { doctorService } from '../../services/doctor.service';
import { useDoctor } from '../../context/DoctorContext';
import { useAuth } from '../../context/AuthContext';
import type { Appointment } from '../../data/mock';

type Medicine = { name: string; dosage: string; frequency: string; duration: string };
const EMPTY: Medicine = { name: '', dosage: '', frequency: '', duration: '' };
const FIELDS: [keyof Medicine, string][] = [
  ['name', 'Medicine name'],
  ['dosage', 'Dosage (e.g. 1 tablet)'],
  ['frequency', 'Frequency (e.g. twice a day)'],
  ['duration', 'Duration (e.g. 5 days)'],
];
const CARD = 'rounded-2xl border border-orange-100 bg-white p-4';

/** Today's and upcoming appointments, without duplicates or cancelled ones. */
const fetchAppointments = async (): Promise<Appointment[]> => {
  const [today, upcoming] = await Promise.all([doctorService.day(isoLocal(new Date())), doctorService.upcoming()]);
  const byId = new Map([...today, ...upcoming].map((a) => [a.id, a]));
  return Array.from(byId.values()).filter((a) => a.status !== 'Cancelled');
};

export default function ConsultationScreen() {
  const { tick } = useDoctor();
  const rows = useRemote(fetchAppointments, [], tick);
  const [selected, setSelected] = useState<Appointment | null>(null);

  if (selected) return <MedicineForm key={selected.id} appointment={selected} onChange={() => setSelected(null)} />;

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="p-4 gap-3 pb-32">
      <Text className="text-base font-bold text-slate-900">Select an appointment</Text>
      {rows.loading && <Text className="text-gray-500">Loading…</Text>}
      {!!rows.error && !rows.loading && <Text className="text-red-500">{rows.error}</Text>}
      {!rows.loading && !rows.error && !rows.data?.length && <Text className="text-gray-500">No appointments to consult.</Text>}
      {rows.data?.map((a) => (
        <Pressable key={a.id} onPress={() => setSelected(a)} accessibilityRole="button" className={`${CARD} flex-row items-center active:opacity-70`}>
          <View className="flex-1">
            <Text className="text-base font-bold text-slate-900">{a.pet}</Text>
            <Text className="text-xs text-gray-500">{[a.owner, a.isoDate, a.time, a.status].filter(Boolean).join(' · ')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function MedicineForm({ appointment, onChange }: { appointment: Appointment; onChange: () => void }) {
  const { user } = useAuth();
  const storageKey = `consultation:${user?.id}:${appointment.id}`;
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [draft, setDraft] = useState<Medicine>(EMPTY);
  const [ready, setReady] = useState(false); // stays false if loading fails, so a saved draft is not overwritten

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!live) return;
        if (raw) setMedicines(JSON.parse(raw));
        setReady(true);
      })
      .catch(() => toast.error('Could not load the saved draft'));
    return () => { live = false; };
  }, [storageKey]);

  const add = () => {
    if (!draft.name.trim() || !draft.dosage.trim()) return toast.error('Enter the medicine name and dosage');
    setMedicines([...medicines, draft]);
    setDraft(EMPTY);
  };

  const save = async () => {
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(medicines));
      toast.success('Draft saved on this phone');
    } catch {
      toast.error('Could not save. Please try again.');
    }
  };

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="p-4 gap-3 pb-32" keyboardShouldPersistTaps="handled">
      <View className={`${CARD} flex-row items-center`}>
        <View className="flex-1">
          <Text className="text-base font-bold text-slate-900">{appointment.pet}</Text>
          <Text className="text-xs text-gray-500">{[appointment.owner, appointment.isoDate, appointment.time].filter(Boolean).join(' · ')}</Text>
        </View>
        <Pressable onPress={onChange} hitSlop={10}>
          <Text className="font-bold text-orange-500">Change</Text>
        </Pressable>
      </View>

      <View className={`${CARD} gap-2`}>
        <Text className="font-bold text-slate-900">Add medicine</Text>
        {FIELDS.map(([key, placeholder]) => (
          <TextInput
            key={key}
            value={draft[key]}
            onChangeText={(v) => setDraft((d) => ({ ...d, [key]: v }))}
            placeholder={placeholder}
            className="rounded-xl border border-orange-200 px-3 py-2.5 text-slate-900"
          />
        ))}
        <Pressable onPress={add} disabled={!ready} className="h-11 items-center justify-center rounded-xl bg-orange-50 active:opacity-70">
          <Text className="font-bold text-orange-600">+ Add to list</Text>
        </Pressable>
      </View>

      {medicines.map((m, i) => (
        <View key={i} className={`${CARD} flex-row items-center gap-3`}>
          <View className="flex-1">
            <Text className="font-bold text-slate-900">{m.name}</Text>
            <Text className="text-xs text-gray-500">{[m.dosage, m.frequency, m.duration].filter(Boolean).join(' · ')}</Text>
          </View>
          <Pressable onPress={() => setMedicines(medicines.filter((_, x) => x !== i))} hitSlop={10} accessibilityLabel="Remove medicine">
            <Ionicons name="trash-outline" size={20} color="#EF4444" />
          </Pressable>
        </View>
      ))}

      <Pressable onPress={save} disabled={!ready} className="h-12 items-center justify-center rounded-2xl bg-orange-500 active:opacity-80">
        <Text className="text-base font-bold text-white">Save draft</Text>
      </Pressable>
      <Text className="text-center text-xs text-gray-500">Saved on this phone only. Not sent to the pet owner.</Text>
    </ScrollView>
  );
}