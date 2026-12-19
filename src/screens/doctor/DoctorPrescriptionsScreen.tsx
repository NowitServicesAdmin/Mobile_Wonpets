import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Empty, T, cn } from '../../components/ui';
import SearchBar from '../../components/common/SearchBar';
import { PageHeader, TONES, DTone } from '../../components/doctor/DoctorUI';
import { toast, WonPetsAlert } from '../../components/WonPetsAlert';
import { useRemote } from '../../hooks/useRemote';
import { useDoctor } from '../../context/DoctorContext';
import { errorMessage } from '../../services/api';
import { doctorService } from '../../services/doctor.service';
import { rxToCard } from '../../services/doctor.mappers';
import PrescriptionCard, { Prescription } from '../../components/doctor/prescriptions/PrescriptionCard';
import PrescriptionDetailSheet from '../../components/doctor/prescriptions/PrescriptionDetailSheet';
import PrescriptionFormSheet from '../../components/doctor/prescriptions/PrescriptionFormSheet';

export default function DoctorPrescriptionsScreen() {
  const { tick } = useDoctor();
  const [q, setQ] = useState('');
  const [viewing, setViewing] = useState<Prescription | null>(null);
  const [editing, setEditing] = useState<Prescription | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const rx = useRemote(async (): Promise<Prescription[]> => (await doctorService.prescriptions()).map(rxToCard), [], tick);
  // appointments for the "create" picker
  const appts = useRemote(async () => {
    const [a, b] = await Promise.all([doctorService.upcoming(), doctorService.completed()]);
    return [...a, ...b];
  }, [], tick);

  const all = rx.data ?? [];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter((p) => !s || `${p.pet ?? ''} ${p.owner ?? ''} ${p.diagnosis ?? ''}`.toLowerCase().includes(s));
  }, [all, q]);

  const today = new Date().toDateString();
  const stats: { label: string; value: number; icon: keyof typeof Ionicons.glyphMap; tone: DTone }[] = [
    { label: 'Total', value: all.length, icon: 'document-text', tone: 'amber' },
    { label: "Today's", value: all.filter((p) => p.createdAt && new Date(p.createdAt).toDateString() === today).length, icon: 'calendar', tone: 'blue' },
    { label: 'Follow Ups', value: all.filter((p) => p.followUpDate).length, icon: 'time', tone: 'purple' },
    { label: 'Completed', value: all.filter((p) => p.status === 'Completed').length, icon: 'checkmark-circle', tone: 'green' },
  ];

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (p: Prescription) => { setViewing(null); setEditing(p); setFormOpen(true); };

  const remove = async (p: Prescription) => {
    const r = await WonPetsAlert.delete('Delete prescription?', `${p.pet}'s prescription will be removed.`, { confirmText: 'Yes, delete' });
    if (!r.isConfirmed) return;
    try { await doctorService.deletePrescription(p._id); toast.success('Prescription deleted'); rx.reloadQuiet(); }
    catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <View className="flex-1 bg-cream">
      <FlatList
        contentContainerClassName="p-4 gap-3 pb-28"
        data={rx.loading ? [] : list}
        keyExtractor={(p) => p._id}
        refreshing={rx.refreshing} onRefresh={rx.reload}
        ListHeaderComponent={
          <View className="gap-3.5 mb-1">
            <PageHeader icon="document-text" title="Prescriptions" subtitle="Create and manage patient prescriptions." />
            <View className="flex-row flex-wrap gap-2.5">
              {stats.map((s) => (
                <View key={s.label} style={{ width: '48.5%' }} className={cn('rounded-xl p-3 flex-row items-center gap-2.5', TONES[s.tone].pale)}>
                  <View className="w-9 h-9 rounded-lg bg-white items-center justify-center">
                    <Ionicons name={s.icon} size={18} color={TONES[s.tone].fg} />
                  </View>
                  <View>
                    <Text style={{ color: TONES[s.tone].fg }} className="text-lg font-bold">{s.value}</Text>
                    <Text className="text-[11px] text-slate-600">{s.label}</Text>
                  </View>
                </View>
              ))}
            </View>
            <SearchBar value={q} onChangeText={setQ} placeholder="Search pet, owner or diagnosis…" />
            <Text className={T.small}>{rx.loading ? 'Loading…' : `${list.length} prescription${list.length === 1 ? '' : 's'}`}</Text>
            {!!rx.error && !rx.loading && <Text className="text-red text-sm">{rx.error}</Text>}
          </View>
        }
        ListEmptyComponent={rx.loading ? undefined : (
          <Empty emoji="💊" title="No prescriptions" body={all.length ? 'Nothing matches your search.' : 'Tap + to create the first prescription.'} />
        )}
        renderItem={({ item }) => (
          <PrescriptionCard item={item} onView={() => setViewing(item)} onEdit={() => openEdit(item)} onDelete={() => remove(item)} />
        )}
      />

      <Pressable onPress={openCreate} accessibilityRole="button" accessibilityLabel="Create prescription"
        className="absolute right-5 bottom-6 h-14 px-5 rounded-full bg-primary flex-row items-center gap-2 shadow-lg active:opacity-80">
        <Ionicons name="add" size={22} color="#fff" /><Text className="text-white font-bold">New</Text>
      </Pressable>

      <PrescriptionDetailSheet visible={!!viewing} prescription={viewing} onClose={() => setViewing(null)} onEdit={openEdit} />
      <PrescriptionFormSheet
        visible={formOpen} onClose={() => setFormOpen(false)} onSaved={rx.reloadQuiet}
        initial={editing} appointments={(appts.data ?? []) as any}
      />
    </View>
  );
}