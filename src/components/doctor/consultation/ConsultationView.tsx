import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../theme';
import { Button, Card, Field, T } from '../../ui';
import PetAvatar from '../../PetAvatar';
import InfoGrid from '../../common/InfoField';
import BottomSheet from '../../common/BottomSheet';
import { StatusPill, formatApptDate } from '../../appointments/AppointmentCard';
import { toast } from '../../WonPetsAlert';
import { useRemote } from '../../../hooks/useRemote';
import { useNow } from '../../../hooks/useNow';
import { errorMessage } from '../../../services/api';
import { doctorService } from '../../../services/doctor.service';
import type { Appointment } from '../../../data/mock';
import { editState } from '../../../utils/consultation';
import { inr } from '../../../utils/orders';
import ExaminationTab from './ExaminationTab';
import PrescriptionTab from './PrescriptionTab';
import { HistoryTab, RecordTab, VaccinationTab } from './RecordTabs';

const TABS = [
  { key: 'exam', label: 'Examination', icon: 'medkit-outline' },
  { key: 'rx', label: 'Prescription', icon: 'bandage-outline' },
  { key: 'vaccine', label: 'Vaccination', icon: 'eyedrop-outline' },
  { key: 'record', label: 'Medical Record', icon: 'document-text-outline' },
  { key: 'history', label: 'History', icon: 'time-outline' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

/** Clinic-visit and home-care consultation, laid out like the web consultation page. */
export default function ConsultationView({ a, tick, navigation, busy, onComplete, onRefresh, onMessage }: {
  a: Appointment; tick: unknown; navigation: any; busy: boolean;
  onComplete: () => void; onRefresh: () => void; onMessage: () => void;
}) {
  const now = useNow();
  const { editable, locked, until } = editState(a, now);
  const petId = a.petId ?? '';
  const rec = useRemote(() => doctorService.recordFor(a.id), [a.id], tick);
  const rx = useRemote(() => doctorService.prescriptionFor(a.id), [a.id], tick);
  const vacs = useRemote(async () => (petId ? doctorService.patientVaccinations(petId) : []), [petId], tick);
  const history = useRemote(async () => (petId ? doctorService.patientHistory(petId) : []), [petId], tick);

  const [tab, setTab] = useState<TabKey>('exam');
  const [open, setOpen] = useState(false);
  const [examDirty, setExamDirty] = useState(false);
  const [fee, setFee] = useState<string | null>(null);
  const [savingFee, setSavingFee] = useState(false);
  const onDirty = useCallback((d: boolean) => setExamDirty(d), []);

  const reloadAll = () => { rec.reloadQuiet(); rx.reloadQuiet(); vacs.reloadQuiet(); history.reloadQuiet(); };
  const saveFee = async () => {
    const value = Number(fee);
    if (!fee?.trim() || !Number.isFinite(value) || value < 0) return toast.error('Enter a valid fee.');
    setSavingFee(true);
    try { await doctorService.setFee(a.id, value); toast.success('Fee updated'); setFee(null); onRefresh(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setSavingFee(false); }
  };

  const ready = rec.data !== undefined && rx.data !== undefined;
  const failed = rec.error || rx.error;
  const diagnosis = rec.data?.diagnosis ?? '';
  const canComplete = !!diagnosis.trim() && !examDirty;
  const banner = locked ? 'The 24-hour edit window has ended. This record is locked.'
    : until ? `Editable until ${new Date(until).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`
      : 'Editable until 24h after completion';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-cream">
      <ScrollView keyboardShouldPersistTaps="handled" stickyHeaderIndices={[1]} contentContainerClassName="pb-10"
        refreshControl={<RefreshControl refreshing={rec.refreshing} onRefresh={() => { rec.reload(); reloadAll(); onRefresh(); }} tintColor={colors.primary} />}>
        <View className="px-4 pt-4 gap-3">
          <Card className="gap-3">
            <View className="flex-row items-center gap-3">
              <PetAvatar emoji={a.emoji} image={a.petImage} size={56} />
              <View className="flex-1">
                <Text className={T.h2} numberOfLines={1}>{a.pet}</Text>
                <Text className={T.small} numberOfLines={1}>{a.breed || 'Patient'}</Text>
              </View>
              <StatusPill status={a.status} size="md" />
            </View>
            <Text className={T.small}>{formatApptDate(a)} · {a.time} · {a.mode}</Text>
            <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} className="flex-row items-center justify-between pt-2.5 border-t border-line">
              <Text className="text-[13px] font-bold text-primary">Pet & owner details</Text>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
            </Pressable>
            {open && (
              <View className="gap-3">
                <InfoGrid items={[['Age', a.age || '-'], ['Weight', a.petWeight || '-'], ['Gender', a.petGender || '-'], ['Breed', a.breed || '-'], ['Owner', a.owner || '-'], ['Phone', a.ownerPhone || '-'], ['Payment', a.paymentStatus || '-'], ['Fee', a.fee != null ? inr(a.fee) : '-']]} />
                {!!a.reason && <Text className="text-[13px] text-ink">Reason: {a.reason}</Text>}
                {!!a.homeAddress && <Text className="text-[13px] text-ink">Home address: {a.homeAddress}</Text>}
                <View className="flex-row flex-wrap gap-2">
                  {!!a.ownerPhone && <Button title="Call" variant="outline" className="py-2 px-4" onPress={() => Linking.openURL(`tel:${a.ownerPhone}`)} />}
                  {!!a.ownerId && <Button title="Message" variant="outline" className="py-2 px-4" onPress={onMessage} />}
                  {!!a.mapUrl && <Button title="Open in Maps" variant="outline" className="py-2 px-4" onPress={() => Linking.openURL(a.mapUrl!)} />}
                  {/* {editable && <Button title="Edit fee" variant="neutral" className="py-2 px-4" onPress={() => setFee(String(a.fee ?? ''))} />} */}
                </View>
              </View>
            )}
          </Card>
          <View className="bg-primary-soft rounded-2xl px-3.5 py-2.5 flex-row items-center gap-2">
            <Ionicons name={locked ? 'lock-closed-outline' : 'time-outline'} size={16} color={colors.primary} />
            <Text className="flex-1 text-[12px] font-bold text-primary">{banner}</Text>
          </View>
        </View>

        <View className="bg-cream px-2 py-2">
          <View className="flex-row bg-white rounded-2xl border border-line p-1">
            {TABS.map((t) => (
              <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }}
                className={'flex-1 items-center gap-1 py-2 rounded-xl ' + (tab === t.key ? 'bg-primary-soft' : '')}>
                <Ionicons name={t.icon} size={19} color={tab === t.key ? colors.primary : colors.text} />
                <Text className={'text-[10px] font-bold text-center ' + (tab === t.key ? 'text-primary' : 'text-ink')} numberOfLines={2}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="px-4 pt-2">
          {!ready ? <Text className={T.body}>{failed || 'Loading…'}</Text> : (
            <>
              {/* the two forms stay mounted so switching tabs never loses typed text */}
              <View style={{ display: tab === 'exam' ? 'flex' : 'none' }}>
                <ExaminationTab appointmentId={a.id} record={rec.data ?? null} visitType={a.visitType || 'General'} editable={editable} onSaved={reloadAll} onDirty={onDirty} />
              </View>
              <View style={{ display: tab === 'rx' ? 'flex' : 'none' }}>
                <PrescriptionTab appointmentId={a.id} rx={rx.data ?? null} diagnosis={diagnosis} symptoms={rec.data?.symptoms ?? ''} editable={editable}
                  onSaved={reloadAll} onView={() => navigation.navigate('PrescriptionView', { appointmentId: a.id })} />
              </View>
              {tab === 'vaccine' && <VaccinationTab petId={petId} items={vacs.data ?? []} editable={editable} onChanged={reloadAll} />}
              {tab === 'record' && <RecordTab appointmentId={a.id} record={rec.data ?? null} visitType={a.visitType || 'General'} date={formatApptDate(a)} ownerFiles={a.attachments ?? []} editable={editable} onChanged={rec.reloadQuiet} onHistory={() => setTab('history')} />}
              {tab === 'history' && <HistoryTab items={history.data ?? []} loading={history.loading && !history.data} error={history.error} />}
            </>
          )}
        </View>
      </ScrollView>

      {a.status === 'In Progress' && (
        <View className="bg-white border-t border-line px-4 pt-3 pb-7 gap-1.5">
          {!canComplete && <Text className={T.small + ' text-center'}>{examDirty ? 'Save the examination before completing.' : 'Save a diagnosis to complete this visit.'}</Text>}
          <Button title="Complete" disabled={busy || !canComplete} onPress={onComplete} icon={<Ionicons name="checkmark-done" size={18} color="#fff" />} />
        </View>
      )}

      <BottomSheet visible={fee !== null} onClose={() => setFee(null)} title="Consultation fee" subtitle="Amount charged for this visit"
        footer={<Button title={savingFee ? 'Saving…' : 'Save'} disabled={savingFee || !fee?.trim() || fee.trim() === String(a.fee ?? '')} onPress={saveFee} />}>
        <Field value={fee ?? ''} onChangeText={setFee} keyboardType="numeric" placeholder="e.g. 500" />
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}
