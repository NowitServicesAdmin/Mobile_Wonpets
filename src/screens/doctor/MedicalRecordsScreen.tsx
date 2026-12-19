import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Empty, T } from '../../components/ui';
import BottomSheet from '../../components/common/BottomSheet';
import { WonPetsAlert, toast } from '../../components/WonPetsAlert';
import { errorMessage } from '../../services/api';
import { todayIso } from '../../services/managed.service';
import type { Appointment } from '../../data/mock';
import SearchBar from '../../components/common/SearchBar';
import LoadMoreFooter from '../../components/LoadMoreFooter';
import { ChatListSkeleton } from '../../components/Skeletons';
import { DoctorRow, PageHeader, WebStatGrid } from '../../components/doctor/DoctorUI';
import { useRemote } from '../../hooks/useRemote';
import { useInfiniteSlice } from '../../hooks/useInfiniteSlice';
import { doctorService } from '../../services/doctor.service';
import { useDoctor } from '../../context/DoctorContext';
import { formatIsoDate } from '../../utils/petAge';

/** Medical records - the web page: stat cards, then every record you wrote (tap one to edit it, bin to delete it). New starts a record for one of today's appointments, like the web Create form. */
export default function MedicalRecordsScreen({ navigation }: any) {
  const { tick } = useDoctor();
  const [q, setQ] = useState('');
  const rows = useRemote(() => doctorService.records(), [], tick);
  const all = rows.data ?? [];
  const month = new Date().toISOString().slice(0, 7);
  const list = useMemo(() => all.filter((r) => `${r.pet} ${r.owner} ${r.diagnosis} ${r.recordNo ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())), [all, q]);
  const page = useInfiniteSlice(list, 10, q);

  // "New": the web form picks one of today's appointments; the record is written against it
  const [picking, setPicking] = useState(false);
  const [today, setToday] = useState<Appointment[] | null>(null);
  const openNew = () => {
    setPicking(true);
    setToday(null);
    doctorService.day(todayIso()).then((l) => setToday(l.filter((a) => a.status !== 'Cancelled'))).catch((e) => { setToday([]); toast.error(errorMessage(e, 'Failed to load appointments.')); });
  };
  const remove = async (id: string) => {
    if (!(await WonPetsAlert.delete('Delete medical record?', 'This medical record will be removed.', { confirmText: 'Yes, delete' })).isConfirmed) return;
    try { await doctorService.deleteRecord(id); toast.success('Medical Record Deleted'); rows.reloadQuiet(); }
    catch (e) { toast.error(errorMessage(e, 'Delete Failed')); }
  };

  return (
    <View className="flex-1 bg-cream">
    <FlatList className="flex-1 bg-cream" contentContainerClassName="p-4 gap-3 pb-28" data={rows.loading ? [] : page.items} keyExtractor={(r) => r.id}
      refreshing={rows.refreshing} onRefresh={rows.reload} onEndReached={page.loadMore} onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <View className="gap-3.5 mb-1">
          <PageHeader icon="flask" title="Medical Records" subtitle="Diagnoses and treatments from your consultations." />
          <WebStatGrid stats={[
            { title: 'Medical Records', value: all.length, icon: 'clipboard', tone: 'orange' },
            { title: 'This Month', value: all.filter((r) => r.visitDate.startsWith(month)).length, icon: 'calendar', tone: 'blue' },
            { title: 'Diagnoses', value: new Set(all.map((r) => r.diagnosis.trim().toLowerCase()).filter(Boolean)).size, icon: 'medkit', tone: 'purple' },
            { title: 'Follow Ups', value: all.filter((r) => r.visitType === 'Follow Up').length, icon: 'repeat', tone: 'green' },
          ]} />
          <SearchBar value={q} onChangeText={setQ} placeholder="Search pet, owner or diagnosis…" />
          <Text className={T.small}>{rows.loading ? 'Loading…' : `${list.length} record${list.length === 1 ? '' : 's'}`}</Text>
          {!!rows.error && !rows.loading && <Text className="text-red text-sm">{rows.error}</Text>}
        </View>
      }
      ListEmptyComponent={rows.loading ? <ChatListSkeleton count={4} /> : <Empty emoji="📋" title="No medical records" body={all.length ? 'Nothing matches your search.' : 'Records you write after consultations appear here.'} />}
      renderItem={({ item: r }) => (
        <DoctorRow image={r.image} title={r.pet} subtitle={r.diagnosis || r.treatment || 'No diagnosis'} caption={`${r.owner}${r.visitDate ? ` · ${formatIsoDate(r.visitDate)}` : ''} · ${r.visitType}`}
          right={<Pressable onPress={() => remove(r.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Delete ${r.pet}'s record`} className="w-8 h-8 rounded-lg bg-red-50 items-center justify-center active:opacity-70"><Ionicons name="trash-outline" size={16} color={colors.red} /></Pressable>}
          onPress={r.appointmentId ? () => navigation.navigate('MedicalRecordForm', { appointmentId: r.appointmentId }) : undefined} />
      )}
      ListFooterComponent={!rows.loading ? <LoadMoreFooter hasMore={page.hasMore} total={page.total} noun="records" /> : undefined} />

      <Pressable onPress={openNew} accessibilityRole="button" accessibilityLabel="Create medical record"
        className="absolute right-5 bottom-6 h-14 px-5 rounded-full bg-primary flex-row items-center gap-2 shadow-lg active:opacity-80">
        <Ionicons name="add" size={22} color="#fff" /><Text className="text-white font-bold">New</Text>
      </Pressable>

      <BottomSheet visible={picking} onClose={() => setPicking(false)} title="New medical record" subtitle="Pick one of today's appointments to write its record.">
        {today === null ? <ActivityIndicator color={colors.primary} className="py-6" /> : today.length ? today.map((a) => (
          <DoctorRow key={a.id} image={a.petImage} emoji={a.emoji} title={a.pet} subtitle={`${a.time} · ${a.mode}`} caption={a.owner || a.reason}
            onPress={() => { setPicking(false); navigation.navigate('MedicalRecordForm', { appointmentId: a.id }); }} />
        )) : <Empty emoji="🗓️" title="No appointments today" body="Records are written for an appointment. Open one from your schedule to add its record." />}
      </BottomSheet>
    </View>
  );
}
