import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, Chip, T } from '../../components/ui';
import { Panel as Card } from '../../components/doctor/DoctorUI';
import PetAvatar from '../../components/PetAvatar';
import { Avatar } from '../../components/Avatar';
import InfoGrid from '../../components/common/InfoField';
import BottomSheet from '../../components/common/BottomSheet';
import RescheduleSheet from '../../components/appointments/RescheduleSheet';
import { StatusPill, formatApptDate } from '../../components/appointments/AppointmentCard';
import { AppointmentDetailSkeleton } from '../../components/Skeletons';
import { toast } from '../../components/WonPetsAlert';
import { useRemote } from '../../hooks/useRemote';
import { useDoctorActions } from '../../hooks/useDoctorActions';
import { doctorService } from '../../services/doctor.service';
import { errorMessage } from '../../services/api';
import { useDoctor } from '../../context/DoctorContext';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { inr } from '../../utils/orders';
import { formatIsoDate } from '../../utils/petAge';
import HistoryList from '../../components/doctor/HistoryList';
import ConsultationView from '../../components/doctor/consultation/ConsultationView';
import { canStartNow, editState, plainText } from '../../utils/consultation';

/** One appointment from the doctor's side: who, when, what - plus every action the status allows (accept → start → complete, reschedule). View only. */
export default function DoctorAppointmentScreen({ route, navigation }: any) {
  const id: string = route.params.id;
  const { tick } = useDoctor();
  const { user } = useAuth();
  const { startConversation } = useChat();
  const appt = useRemote(() => doctorService.appointment(id), [id], tick);
  const rx = useRemote(() => doctorService.prescriptionFor(id), [id], tick);
  const rec = useRemote(() => doctorService.recordFor(id), [id], tick);
  const petId = appt.data?.petId ?? '';
  const vacs = useRemote(async () => (petId ? doctorService.patientVaccinations(petId) : []), [petId], tick);
  const reload = () => { appt.reloadQuiet(); rx.reloadQuiet(); rec.reloadQuiet(); vacs.reloadQuiet(); };
  const act = useDoctorActions(reload);
  const history = useRemote(async () => (petId ? doctorService.patientHistory(petId) : []), [petId], tick);
  const [resched, setResched] = useState(false);
  const [transcript, setTranscript] = useState<{ open: boolean; text?: string | null; loading?: boolean }>({ open: false });

  const a = appt.data;
  useEffect(() => { navigation.setOptions({ title: a ? `${a.pet}'s visit` : 'Appointment' }); }, [a?.pet]);
  if (appt.loading && !a) return <AppointmentDetailSkeleton />;
  if (!a) return <View className="flex-1 bg-cream items-center justify-center p-6"><Text className={T.body}>{appt.error || 'Appointment not found.'}</Text></View>;

  const live = a.status === 'In Progress' || a.status === 'Completed';
  const { editable, locked } = editState(a);
  const rxData = rx.data;
  const docFiles = rec.data?.attachments ?? [];

  const openTranscript = async () => {
    setTranscript({ open: true, loading: true });
    try { setTranscript({ open: true, text: await doctorService.transcript(a.id) }); }
    catch (e) { setTranscript({ open: false }); toast.error(errorMessage(e, 'Failed to fetch transcript.')); }
  };
  const reschedule = async (patch: { isoDate: string; time: string }) => {
    try { await doctorService.reschedule(a.id, patch.isoDate, patch.time); toast.success('Appointment moved'); reload(); return true; } catch (e) { toast.error(errorMessage(e)); return false; }
  };
  const message = async () => {
    if (!a.ownerId) return;
    const cid = await startConversation('vet', a.ownerId);
    if (cid) navigation.navigate('ChatThread', { conversationId: cid });
  };
  const buttons = act.actionsFor(a, { reschedule: () => setResched(true), inDetail: true });

  // clinic visits and home care use the web-style tabbed consultation screen; online visits open it only via "Update records"
  if (live && (a.mode !== 'Online' || route.params.update)) {
    return <ConsultationView a={a} tick={tick} navigation={navigation} busy={act.busyId === a.id} onComplete={() => act.complete(a)} onRefresh={appt.reloadQuiet} onMessage={message} />;
  }

  return (
    <View className="flex-1 bg-cream">
      <ScrollView contentContainerClassName="p-4 gap-3.5 pb-32" refreshControl={<RefreshControl refreshing={appt.refreshing} onRefresh={() => { appt.reload(); rx.reloadQuiet(); rec.reloadQuiet(); }} tintColor={colors.primary} />}>
        {/* pet + status */}
        <Card className="gap-3">
          <View className="flex-row items-center gap-3.5">
            <PetAvatar emoji={a.emoji} image={a.petImage} size={64} />
            <View className="flex-1 gap-0.5">
              <Text className={T.h1} numberOfLines={1}>{a.pet}</Text>
              <Text className={T.body} numberOfLines={1}>{[a.breed, a.age, a.petGender].filter(Boolean).join(' · ') || 'Patient'}</Text>
              {!!a.appointmentNo && <Text className={T.small}>#{a.appointmentNo}</Text>}
            </View>
          </View>
          <View className="flex-row items-center gap-2 flex-wrap">
            <StatusPill status={a.status} size="md" />
            <Chip label={a.mode} tone={a.mode === 'Emergency' ? 'red' : 'blue'} />
            {!!a.visitType && <Chip label={a.visitType} tone="purple" />}
          </View>
          {!!a.petId && <Pressable onPress={() => navigation.navigate('PatientDetail', { petId: a.petId })} className="flex-row items-center gap-1.5 self-start active:opacity-70"><Ionicons name="paw" size={14} color={colors.primary} /><Text className="text-primary font-bold text-[13px]">Open patient history</Text></Pressable>}
        </Card>

        {/* owner */}
        <Card className="gap-3">
          <View className="flex-row items-center gap-3">
            <Avatar image={a.ownerImage} emoji="🙂" size={46} />
            <View className="flex-1"><Text className="text-[10px] font-bold text-primary uppercase">Pet owner</Text><Text className={T.h3} numberOfLines={1}>{a.owner ?? '—'}</Text>{!!a.ownerPhone && <Text className={T.small}>{a.ownerPhone}</Text>}</View>
          </View>
          <View className="flex-row gap-2">
            {!!a.ownerPhone && <Button title="Call" variant="outline" className="flex-1 py-2.5" icon={<Ionicons name="call-outline" size={16} color={colors.primary} />} onPress={() => Linking.openURL(`tel:${a.ownerPhone}`)} />}
            {!!a.ownerId && <Button title="Message" variant="outline" className="flex-1 py-2.5" icon={<Ionicons name="chatbubble-outline" size={16} color={colors.primary} />} onPress={message} />}
          </View>
        </Card>

        {/* visit */}
        <Card className="gap-3">
          <Text className={T.h2}>Visit details</Text>
          <InfoGrid items={[['Date', formatApptDate(a)], ['Time', a.time], ['Mode', a.mode], ['Payment', a.paymentStatus]]} />
          <View className="flex-row items-center justify-between pt-3 border-t border-line">
            <View><Text className="text-[10px] text-muted uppercase">Consultation fee</Text><Text className="text-lg font-black text-ink">{a.fee != null ? inr(a.fee) : '—'}</Text></View>
          </View>
          {!!a.transactionId && <View><Text className="text-[10px] text-muted uppercase">Transaction ID</Text><Text selectable className="text-sm font-bold text-ink">{a.transactionId}</Text></View>}
          {!!a.reason && <View className="bg-cream rounded-2xl p-3.5"><Text className="text-[10px] font-bold text-muted uppercase mb-1">Reason for visit</Text><Text className="text-sm text-ink leading-5">{a.reason}</Text></View>}
          {!!a.homeAddress && (
            <View className="bg-primary-soft rounded-2xl p-3.5 gap-2">
              <Text className="text-[10px] font-bold text-primary uppercase">Home visit address</Text><Text className="text-sm text-ink leading-5">{a.homeAddress}</Text>
              {!!a.mapUrl && <Pressable onPress={() => Linking.openURL(a.mapUrl!)} className="flex-row items-center gap-1.5 self-start"><Ionicons name="navigate" size={15} color={colors.primary} /><Text className="text-primary font-bold text-[13px]">Open in Maps</Text></Pressable>}
            </View>
          )}
        </Card>

        {!!a.attachments?.length && (
          <Card className="gap-3">
            <Text className={T.h2}>Attachments from the owner</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2.5">
              {a.attachments.map((u, i) => (
                <Pressable key={u + i} onPress={() => Linking.openURL(u)} className="w-[84px] h-[84px] rounded-2xl overflow-hidden bg-primary-soft items-center justify-center border border-line">
                  {/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u) ? <Image source={{ uri: u }} style={{ width: 84, height: 84 }} /> : <Ionicons name="document-text-outline" size={28} color={colors.primary} />}
                </Pressable>
              ))}
            </ScrollView>
          </Card>
        )}

        {/* everything below is view only; changes are made in the call panel or through "Update records" */}
        <Card className="gap-2.5">
          <Text className={T.h2}>Consultation notes</Text>
          <Text className="text-sm text-ink leading-5">{plainText(a.notes || '') || 'No notes yet.'}</Text>
          {a.mode === 'Online' && live && (
            <View className="mt-1 pt-3 border-t border-line gap-2">
              <Text className="text-[13px] font-bold text-ink">AI note from the call</Text>
              <Text className={T.small}>{a.aiNote || 'Generated from the call transcript after the call ends.'}</Text>
              <Pressable onPress={openTranscript} accessibilityRole="button" className="flex-row items-center gap-1.5 self-start active:opacity-70"><Ionicons name="document-text-outline" size={15} color={colors.primary} /><Text className="text-primary font-bold text-[13px]">View call transcript</Text></Pressable>
            </View>
          )}
        </Card>

        {!!rxData && (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between"><Text className={T.h2}>Prescription</Text><Chip label={`${rxData.medicines.length} medicine${rxData.medicines.length === 1 ? '' : 's'}`} tone="purple" /></View>
            <Text className="text-sm text-ink" numberOfLines={2}>{rxData.diagnosis}</Text>
            <Button title="View" variant="outline" className="py-2.5" onPress={() => navigation.navigate('PrescriptionView', { appointmentId: a.id })} />
          </Card>
        )}

        {!!docFiles.length && (
          <Card className="gap-2.5">
            <Text className={T.h2}>Files added by you</Text>
            {docFiles.map((f) => (
              <Pressable key={f.id} onPress={() => Linking.openURL(f.fileUrl)} accessibilityRole="link" className="flex-row items-center gap-2.5 py-1 active:opacity-70">
                <Ionicons name="document-attach-outline" size={18} color={colors.primary} />
                <Text className="flex-1 text-[13px] font-bold text-ink" numberOfLines={1}>{f.fileName}</Text>
              </Pressable>
            ))}
          </Card>
        )}

        {!!vacs.data?.length && (
          <Card className="gap-2.5">
            <Text className={T.h2}>Vaccinations</Text>
            {vacs.data.slice(0, 4).map((v) => (
              <View key={v.id}>
                <Text className="text-[13px] font-semibold text-ink">{v.name}{v.doseNumber ? ` · Dose ${v.doseNumber}` : ''}</Text>
                <Text className={T.small}>Given on {formatIsoDate(v.date)}{v.nextDue ? ` · Next due ${formatIsoDate(v.nextDue)}` : ''}</Text>
              </View>
            ))}
          </Card>
        )}

        <Text className={T.h2}>Medical records</Text>
        {history.data?.length ? <HistoryList items={history.data} />
          : <Text className={T.small}>{history.loading ? 'Loading…' : history.error || 'No medical records yet.'}</Text>}

        {editable && <Button title="Update records" variant="outline" onPress={() => navigation.push('DoctorAppointment', { id: a.id, update: true })} />}
        {locked && <Text className={T.small + ' text-center'}>The 24-hour edit window has ended. This record is locked.</Text>}
      </ScrollView>

      {a.status === 'Confirmed' && !canStartNow(a) && (
        <Text className={T.small + ' absolute bottom-24 left-0 right-0 text-center'}>Start appears 10 minutes before {a.time}.</Text>
      )}

      {buttons.length > 0 && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-line px-4 pt-3 pb-7 flex-row gap-2.5">
          {buttons.map((b) => <Button key={b.label} title={b.label} variant={b.solid ? 'primary' : b.danger ? 'danger' : 'neutral'} className="flex-1 py-3" disabled={act.busyId === a.id} onPress={b.onPress} icon={<Ionicons name={b.icon} size={17} color={b.solid || b.danger ? '#fff' : colors.text} />} />)}
        </View>
      )}

      <BottomSheet visible={transcript.open} onClose={() => setTranscript({ open: false })} title="Call transcript" subtitle={`${a.pet} · ${formatApptDate(a)}`}>
        {transcript.loading ? <Text className={T.body}>Fetching transcript...</Text>
          : transcript.text ? <Text selectable className="text-sm text-ink leading-6">{transcript.text}</Text>
            : <Text className={T.body}>The call transcript isn't ready yet. Try again shortly.</Text>}
      </BottomSheet>
      {resched && <RescheduleSheet visible viewer="doctor" appointment={{ ...a, doctorId: user?.id }} onClose={() => setResched(false)} onConfirm={reschedule} />}
    </View>
  );
}