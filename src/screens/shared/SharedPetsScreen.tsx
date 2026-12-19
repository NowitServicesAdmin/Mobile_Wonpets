import { useLiveSync } from '../../context/LiveSyncContext';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../theme';
import { Button, Card, Chip, Empty, T, cn } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { Panel } from '../../components/doctor/DoctorUI';
import { WonPetsAlert, toast } from '../../components/WonPetsAlert';
import { useAuth } from '../../context/AuthContext';
import { useManaged } from '../../context/ManagedContext';
import { useChat } from '../../context/ChatContext';
import CompletableRow from '../../components/dashboard/CompletableRow';
import { errorMessage } from '../../services/api';
import { ManagedTask, SharedAppointment, SharedNote, SharedPet, SharedPrescription, SharedVaccination, managedService, todayIso } from '../../services/managed.service';
import { canShared, progressOf, rowsForPet, sharedSummary, todaysVisitRows } from '../../utils/sharedAccess';
import { formatIsoDate } from '../../utils/petAge';
import CareActivitySheet from '../../components/care/CareActivitySheet';

type Detail = { vaccinations: SharedVaccination[]; prescription: SharedPrescription | null; nextVisit: string | null; healthBadge?: string };
type IconName = keyof typeof Ionicons.glyphMap;
type TabKey = 'today' | 'health' | 'notes' | 'owner';

// Each tab keeps a fixed-height body: anything longer scrolls inside the card, so the page itself barely moves.
const HEALTH_MAX = 210;
const NOTES_MAX = 170;

function Block({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <View className="gap-1.5">
      <View className="flex-row items-center gap-1.5"><Ionicons name={icon} size={14} color={colors.primary} /><Text className="text-[13px] font-extrabold text-ink">{title}</Text></View>
      {children}
    </View>
  );
}

function Tile({ icon, tint, bg, label, value }: { icon: IconName; tint: string; bg: string; label: string; value: string }) {
  return (
    <View className={cn('flex-1 rounded-2xl px-2.5 py-2 gap-0.5', bg)}>
      <Ionicons name={icon} size={15} color={tint} />
      <Text numberOfLines={1} className="text-[10.5px] font-semibold text-muted">{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className="text-[13px] font-extrabold text-ink">{value}</Text>
    </View>
  );
}

type TabItem = { k: TabKey; label: string; icon: IconName };
function Segmented({ value, onChange, items }: { value: TabKey; onChange: (v: TabKey) => void; items: TabItem[] }) {
  return (
    <View className="flex-row bg-primary-soft rounded-2xl p-1">
      {items.map((i) => {
        const on = value === i.k;
        return (
          <Pressable key={i.k} onPress={() => onChange(i.k)} accessibilityRole="button" accessibilityState={{ selected: on }} className={cn('flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-1.5', on && 'bg-white')}>
            <Ionicons name={i.icon} size={14} color={on ? colors.primary : colors.muted} />
            <Text className={cn('text-xs font-extrabold', on ? 'text-primary' : 'text-muted')}>{i.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Caretaker notes: add one, keep it private or share it with the owner, delete your own. */
function NotesBlock({ pet }: { pet: SharedPet }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<SharedNote[] | null>(null);
  const [text, setText] = useState('');
  const [share, setShare] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => managedService.notes(pet.id, pet.ownerId, user?.id ?? '').then(setNotes).catch(() => setNotes([])), [pet.id, pet.ownerId, user?.id]);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!text.trim()) return toast.error('Write a note first');
    setSaving(true);
    try { await managedService.addNote(pet.id, pet.ownerId, text.trim(), share); setText(''); setShare(false); await load(); toast.success(share ? 'Note shared with the owner' : 'Private note saved'); }
    catch (e) { toast.error(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const toggle = async (n: SharedNote) => {
    try { await managedService.setNoteShared(n.id, pet.ownerId, !n.shared); await load(); toast.success(n.shared ? 'Note is now private' : 'Note shared with the owner'); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  const remove = async (n: SharedNote) => {
    const r = await WonPetsAlert.delete('Delete note?', 'This note will be removed.', { confirmText: 'Yes, delete' });
    if (!r.isConfirmed) return;
    try { await managedService.deleteNote(n.id, pet.ownerId); await load(); toast.success('Note deleted'); }
    catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <View className="gap-2.5">
      <View className="gap-1.5 rounded-2xl border border-line bg-cream p-2.5">
        <TextInput value={text} onChangeText={setText} multiline placeholder={`Add a note about ${pet.name}…`} placeholderTextColor="#B8AEA5" className="min-h-[44px] max-h-[72px] text-sm text-ink" textAlignVertical="top" />
        <View className="flex-row items-center justify-between gap-2 pt-1.5 border-t border-line">
          <Pressable onPress={() => setShare((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: share }} className="flex-row items-center gap-1.5 flex-1">
            <Ionicons name={share ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
            <Text className="text-xs text-ink flex-1" numberOfLines={1}>Share with {pet.ownerName}</Text>
          </Pressable>
          <Button className="px-4 py-2" title={saving ? 'Saving…' : 'Add note'} onPress={add} disabled={saving || !text.trim()} />
        </View>
      </View>

      {notes === null && <ActivityIndicator color={colors.primary} />}
      {notes?.length === 0 && (
        <View className="flex-row items-center justify-center gap-2 py-1"><Text className="text-lg">📝</Text><Text className={T.small}>No notes yet.</Text></View>
      )}
      {!!notes?.length && (
        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={notes.length > 1} style={{ maxHeight: NOTES_MAX }} contentContainerClassName="gap-2">
          {notes.map((n) => (
            <View key={n.id} className="rounded-2xl bg-yellow-soft/60 border border-yellow/20 p-2.5 gap-1.5">
              <Text className="text-[13px] text-ink leading-[18px]">{n.text}</Text>
              <View className="flex-row items-center gap-2">
                <Text className={cn(T.small, 'flex-1')} numberOfLines={1}>{n.mine ? 'You' : n.authorName} · {formatIsoDate(n.createdAt)}</Text>
                {n.mine && (
                  <>
                    <Pressable onPress={() => toggle(n)} hitSlop={6} accessibilityRole="button"><Chip label={n.shared ? 'Shared · make private' : 'Private · share'} tone={n.shared ? 'green' : 'white'} className="px-2.5 py-0.5" /></Pressable>
                    <Pressable onPress={() => remove(n)} hitSlop={8} accessibilityLabel="Delete note"><Ionicons name="trash-outline" size={17} color={colors.red} /></Pressable>
                  </>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

/** Today's Schedule of one shared pet: tick care tasks and doses off for the owner; today's visits show view-only (needs view_appointments). */
function TodayBlock({ pet }: { pet: SharedPet }) {
  const { accounts } = useManaged();
  const { user } = useAuth();
  // a doctor can add a care task to the owner's plan for this pet (web 1d: AddCareActivityForm with ownerId)
  const canAdd = user?.role === 'doctor' && canShared(pet.permissions, 'view_pet_details');
  const [adding, setAdding] = useState(false);
  const account = accounts.find((a) => a.ownerId === pet.ownerId);
  const [rows, setRows] = useState<(ManagedTask | ReturnType<typeof todaysVisitRows>[number])[] | null>(null);
  const load = useCallback(async () => {
    if (!account) { setRows([]); return; }
    const [tasks, appts] = await Promise.all([
      managedService.todaySchedule([account]).catch(() => [] as ManagedTask[]),
      managedService.appointments([account]).catch(() => [] as SharedAppointment[]),
    ]);
    setRows([...tasks.filter((t) => t.petId === pet.id), ...todaysVisitRows(appts, pet.id, todayIso())]);
  }, [account, pet.id]);
  useEffect(() => { load(); }, [load]);

  const complete = async (t: ManagedTask) => {
    const mark = (status: ManagedTask['status']) => setRows((xs) => (xs ?? []).map((x) => (x.key === t.key ? { ...x, status } : x)));
    mark('completed');
    try { await managedService.completeTask(t); toast.success('Marked as done'); }
    catch (e) { mark('upcoming'); toast.error(errorMessage(e, 'Could not update the task.')); }
  };

  if (rows === null) return <View className="py-4"><ActivityIndicator color={colors.primary} /></View>;
  const list = rowsForPet(rows, pet.id);
  const prog = progressOf(list);
  const addTask = canAdd ? (
    <>
      <Pressable onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel={`Add a care task for ${pet.name}`}
        className="flex-row items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-primary bg-primary-soft/50 py-2.5 active:opacity-80">
        <Ionicons name="add-circle-outline" size={17} color={colors.primary} /><Text className="text-[13px] font-bold text-primary">Add task</Text>
      </Pressable>
      <CareActivitySheet visible={adding} onClose={() => setAdding(false)} pets={[{ id: pet.id, name: pet.name }]} defaultPetId={pet.id} ownerId={pet.ownerId} onSaved={() => load()} />
    </>
  ) : null;
  if (!list.length) return <View className="gap-2"><View className="flex-row items-center justify-center gap-2 py-2"><Text className="text-lg">🎉</Text><Text className={T.small}>Nothing planned today.</Text></View>{addTask}</View>;
  return (
    <View className="gap-2">
      {addTask}
      <View className="flex-row items-center gap-2">
        <View className="flex-1 h-1.5 bg-orange-100 rounded-full overflow-hidden"><View style={{ width: `${prog.pct}%` }} className="h-full bg-primary rounded-full" /></View>
        <Text className="text-[11px] font-bold text-muted">{prog.done}/{prog.total} done · {prog.pct}%</Text>
      </View>
      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={list.length > 3} style={{ maxHeight: HEALTH_MAX }}>
        {list.map((t) => {
          const isAppt = t.itemType === 'appointment';
          const done = t.status === 'completed';
          return (
            <CompletableRow key={t.key} done={done} gap={6}>
              <View style={{ height: 50 }} className={cn('flex-row items-center gap-2 rounded-2xl border px-2.5', done ? 'bg-white border-green-soft' : 'bg-cream border-line')}>
                <View className={cn('w-9 h-9 rounded-xl items-center justify-center', isAppt ? 'bg-blue-soft' : t.itemType === 'medicine' ? 'bg-purple-soft' : 'bg-green-soft')}>
                  <Ionicons name={isAppt ? 'medkit-outline' : t.itemType === 'medicine' ? 'medical-outline' : 'calendar-outline'} size={17} color={isAppt ? colors.blue : t.itemType === 'medicine' ? colors.purple : colors.green} />
                </View>
                <View className="flex-1">
                  <Text numberOfLines={1} className={cn('text-[13px] font-extrabold', done ? 'line-through text-muted' : 'text-ink')}>{t.title}</Text>
                  <Text numberOfLines={1} className="text-[11px] text-muted"><Text className="font-bold text-primary">{t.time}</Text>{t.description ? `  ·  ${t.description}` : ''}</Text>
                </View>
                {isAppt ? (
                  <View className="bg-blue-soft px-2 py-1 rounded-full"><Text className="text-[10px] font-bold text-blue">{t.apptStatus || 'Confirmed'}</Text></View>
                ) : done ? (
                  <View className="w-8 h-8 rounded-full bg-green-soft items-center justify-center"><Ionicons name="checkmark" size={17} color={colors.green} /></View>
                ) : (
                  <Pressable onPress={() => complete(t as ManagedTask)} accessibilityRole="button" accessibilityLabel={`Mark ${t.title} complete`} className="w-8 h-8 rounded-full bg-primary items-center justify-center active:opacity-80">
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  </Pressable>
                )}
              </View>
            </CompletableRow>
          );
        })}
      </ScrollView>
    </View>
  );
}

function HealthTab({ d, pet }: { d: Detail; pet: SharedPet }) {
  const rx = d.prescription;
  const nextDue = d.vaccinations.map((v) => v.nextDue).filter(Boolean).sort()[0];
  const unwell = !!d.healthBadge && d.healthBadge !== 'Healthy';
  const seeVisits = canShared(pet.permissions, 'view_appointments');
  const seeRx = canShared(pet.permissions, 'view_prescriptions');
  const seeRecords = canShared(pet.permissions, 'view_medical_records');
  return (
    <View className="gap-2.5">
      <View className="flex-row gap-2">
        {seeVisits && <Tile icon="calendar-outline" tint={colors.blue} bg="bg-blue-soft" label="Next visit" value={d.nextVisit ? formatIsoDate(d.nextVisit) : 'None'} />}
        {seeRecords && <Tile icon="shield-checkmark-outline" tint={colors.green} bg="bg-green-soft" label="Vaccines" value={`${d.vaccinations.length} on record`} />}
        <Tile icon="heart-outline" tint={unwell ? colors.red : colors.primary} bg={unwell ? 'bg-red-soft' : 'bg-primary-soft'} label="Health" value={d.healthBadge || '—'} />
      </View>

      {/* prescription + vaccinations share one bounded, scrollable area */}
      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator style={{ maxHeight: HEALTH_MAX }} contentContainerClassName="gap-3">
        {seeRx && <Block icon="document-text-outline" title="Latest prescription">
          {!rx ? <Text className={T.small}>No prescription yet.</Text> : (
            <View className="rounded-2xl bg-purple-soft/40 border border-purple/20 p-2.5 gap-1">
              {!!rx.diagnosis && <Text className="text-[14px] font-bold text-ink">{rx.diagnosis}</Text>}
              <Text className={T.small}>{rx.doctorName ? `By ${rx.doctorName}` : ''}{rx.createdAt ? ` · ${formatIsoDate(rx.createdAt)}` : ''}</Text>
              {rx.medicines.map((m, i) => (
                <View key={i} className="flex-row items-start gap-2 mt-0.5 bg-white rounded-xl border border-line p-2">
                  <View className="w-6 h-6 rounded-lg bg-purple-soft items-center justify-center"><Ionicons name="medical-outline" size={13} color={colors.purple} /></View>
                  <Text className="flex-1 text-[12.5px] text-ink leading-[17px]"><Text className="font-extrabold">{m.name}</Text> · {m.dosage} · {m.frequency} · {m.duration}{m.notes ? ` (${m.notes})` : ''}</Text>
                </View>
              ))}
              {!!rx.instructions && <Text className="text-[12.5px] text-muted leading-[17px] mt-0.5">{rx.instructions}</Text>}
              {!!rx.followUpDate && <Chip label={`Follow-up ${formatIsoDate(rx.followUpDate)}`} tone="purple" className="px-2.5 py-0.5" />}
            </View>
          )}
        </Block>}

        {seeRecords && <Block icon="shield-checkmark-outline" title={nextDue && d.vaccinations.length > 0 ? `Vaccinations · next due ${formatIsoDate(nextDue)}` : 'Vaccinations'}>
          {d.vaccinations.length === 0 && <Text className={T.small}>No vaccination records.</Text>}
          {d.vaccinations.map((v) => (
            <View key={v.id} className="flex-row items-center gap-2 rounded-xl border border-line bg-white p-2">
              <View className="w-7 h-7 rounded-full bg-green-soft items-center justify-center"><Ionicons name="checkmark" size={15} color={colors.green} /></View>
              <View className="flex-1"><Text numberOfLines={1} className="text-[13px] font-bold text-ink">{v.name}</Text><Text numberOfLines={1} className="text-[11px] text-muted">Given {v.givenOn ? formatIsoDate(v.givenOn) : '—'}{v.vet ? ` · ${v.vet}` : ''}</Text></View>
              {!!v.nextDue && <Chip label={`Due ${formatIsoDate(v.nextDue)}`} tone="yellow" className="px-2 py-0.5" />}
            </View>
          ))}
        </Block>}
      </ScrollView>
    </View>
  );
}

function OwnerTab({ pet }: { pet: SharedPet }) {
  const navigation = useNavigation<any>();
  const { startConversation } = useChat();
  const hasContact = !!(pet.ownerPhone || pet.ownerEmail);
  const chat = async () => {
    const id = await startConversation('collab', pet.ownerId);
    if (id) navigation.navigate('ChatThread', { conversationId: id });
  };
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center gap-2.5 rounded-2xl bg-cream border border-line p-2.5">
        <View className="w-10 h-10 rounded-full bg-primary-soft items-center justify-center"><Ionicons name="person" size={18} color={colors.primary} /></View>
        <View className="flex-1"><Text numberOfLines={1} className="text-[14px] font-bold text-ink">{pet.ownerName}</Text><Text className={T.small}>Pet owner</Text></View>
      </View>
      <Pressable onPress={chat} accessibilityRole="button" accessibilityLabel="Chat with owner" className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary-soft border border-primary py-2.5 active:opacity-80">
        <Ionicons name="chatbubble-ellipses-outline" size={15} color={colors.primary} /><Text className="text-primary font-extrabold text-[13px]">Chat with {pet.ownerName}</Text>
      </Pressable>
      {hasContact && (
        <View className="flex-row gap-2">
          {!!pet.ownerPhone && (
            <Pressable onPress={() => Linking.openURL(`tel:${pet.ownerPhone}`)} accessibilityRole="button" accessibilityLabel="Call owner" className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-2.5 active:opacity-80">
              <Ionicons name="call" size={15} color="#fff" /><Text className="text-white font-extrabold text-[13px]">Call</Text>
            </Pressable>
          )}
          {!!pet.ownerEmail && (
            <Pressable onPress={() => Linking.openURL(`mailto:${pet.ownerEmail}`)} accessibilityRole="button" accessibilityLabel="Email owner" className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl border-[1.5px] border-primary bg-white py-2.5 active:opacity-80">
              <Ionicons name="mail-outline" size={15} color={colors.primary} /><Text className="text-primary font-extrabold text-[13px]">Email</Text>
            </Pressable>
          )}
        </View>
      )}
      {/* {!!pet.ownerPhone && <View className="flex-row items-center gap-2"><Ionicons name="call-outline" size={14} color={colors.muted} /><Text className="text-[13px] text-ink">{pet.ownerPhone}</Text></View>} */}
      {/* {!!pet.ownerEmail && <View className="flex-row items-center gap-2"><Ionicons name="mail-outline" size={14} color={colors.muted} /><Text className="flex-1 text-[13px] text-ink">{pet.ownerEmail}</Text></View>} */}
      {!!pet.ownerAddress && <View className="flex-row items-start gap-2"><Ionicons name="location-outline" size={14} color={colors.muted} style={{ marginTop: 2 }} /><Text className="flex-1 text-[13px] text-ink leading-[18px]">{pet.ownerAddress}</Text></View>}
      {!hasContact && !pet.ownerAddress && <Text className={T.small}>The owner has not shared contact details.</Text>}
    </View>
  );
}

function PetDetail({ pet }: { pet: SharedPet }) {
  const [d, setD] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<TabKey>('today');

  useEffect(() => {
    let off = false;
    Promise.all([canShared(pet.permissions, 'view_medical_records') ? managedService.vaccinations(pet.id, pet.ownerId).catch(() => []) : Promise.resolve([] as SharedVaccination[]), managedService.petDetail(pet.id, pet.ownerId)])
      .then(([vaccinations, detail]) => { if (!off) setD({ vaccinations, ...detail }); })
      .catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [pet.id, pet.ownerId]);

  if (failed) return <Text className={cn(T.small, 'pt-3')}>Could not load details. Pull down to refresh and try again.</Text>;
  if (!d) return <View className="py-6"><ActivityIndicator color={colors.primary} /></View>;

  const items: TabItem[] = [
    { k: 'today', label: 'Today', icon: 'calendar-outline' },
    ...(canShared(pet.permissions, 'view_appointments') || canShared(pet.permissions, 'view_prescriptions') || canShared(pet.permissions, 'view_medical_records') ? [{ k: 'health' as TabKey, label: 'Health', icon: 'heart-outline' as IconName }] : []),
    { k: 'notes', label: 'Notes', icon: 'create-outline' },
    { k: 'owner', label: 'Owner', icon: 'person-outline' },
  ];
  return (
    <View className="gap-2.5 pt-3 mt-3 border-t border-line">
      <Segmented value={tab} onChange={setTab} items={items} />
      {tab === 'today' && <TodayBlock pet={pet} />}
      {tab === 'health' && <HealthTab d={d} pet={pet} />}
      {tab === 'notes' && <NotesBlock pet={pet} />}
      {tab === 'owner' && <OwnerTab pet={pet} />}
    </View>
  );
}

/** Pets shared with you (inside your own user / doctor pages, like the web Shared Pets page): pick one from the strip, then its health records, notes and owner contact sit in a single compact card. */
export default function SharedPetsScreen({ route }: any) {
  const { accounts } = useManaged();
  const [pets, setPets] = useState<SharedPet[]>([]);
  const [loading, setLoading] = useState(true);
  // opened from a shared pet card / notification / search result with { petId } -> start on that pet
  const [selId, setSelId] = useState<string | null>(route?.params?.petId ?? null);
  useEffect(() => { if (route?.params?.petId) setSelId(route.params.petId); }, [route?.params?.petId]);
  const [nonce, setNonce] = useState(0); // bumping it re-mounts the open detail so a pull-to-refresh reloads it too

  const load = useCallback(async () => {
    setLoading(true);
    setPets(await managedService.pets(accounts));
    setNonce((n) => n + 1);
    setLoading(false);
  }, [accounts]);
  useEffect(() => { load(); }, [load]);
  // live sync: quietly refresh the list (no skeleton, open detail keeps its state)
  const { tick } = useLiveSync();
  useEffect(() => {
    if (!tick) return;
    managedService.pets(accounts).then(setPets).catch(() => {});
  }, [tick]);

  const pet = pets.find((p) => p.id === selId) ?? pets[0] ?? null;
  const ownerCount = new Set(pets.map((p) => p.ownerId)).size;

  const toggleMissing = async (p: SharedPet) => {
    const r = await WonPetsAlert.confirm(p.isMissing ? `Mark ${p.name} as found?` : `Report ${p.name} missing?`, p.isMissing ? 'The missing alert on the pet profile will be removed.' : `${p.ownerName} is told and the QR page of ${p.name} shows their contact details.`, { confirmText: p.isMissing ? 'Mark as found' : 'Report missing', cancelText: 'Cancel' });
    if (!r.isConfirmed) return;
    try {
      const res = await managedService.toggleMissing(p.id, p.ownerId);
      setPets((xs) => xs.map((x) => (x.id === p.id && x.ownerId === p.ownerId ? { ...x, isMissing: res.isMissing, missingSince: res.missingSince } : x)));
      toast.success(res.isMissing ? 'Pet reported missing' : 'Marked as found');
    } catch (e) { toast.error(errorMessage(e, 'Unable to update missing status.')); }
  };

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="p-3.5 gap-3 pb-8" refreshControl={<RefreshControl refreshing={loading && pets.length > 0} onRefresh={load} tintColor={colors.primary} />}>
      {loading && pets.length === 0 ? (
        <View className="py-16 items-center"><ActivityIndicator color={colors.primary} /></View>
      ) : !pet ? (
        <Card><Empty emoji="🐾" title="No shared pets" body="Pets that owners share with you will appear here." /></Card>
      ) : (
        <>
          {/* pet picker: one slim row, replaces the long list of expandable cards */}
          {pets.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
              {pets.map((p) => {
                const on = p.id === pet.id;
                return (
                  <Pressable key={p.id} onPress={() => setSelId(p.id)} accessibilityRole="button" accessibilityLabel={p.name} accessibilityState={{ selected: on }} className={cn('h-10 flex-row items-center gap-2 rounded-full border pl-1 pr-3.5', on ? 'bg-primary border-primary' : 'bg-white border-line')}>
                    <Avatar image={p.image} emoji={p.emoji} size={30} />
                    <Text className={cn('text-[13px] font-bold', on ? 'text-white' : 'text-ink')}>{p.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <Panel compact>
            <View className="flex-row items-center gap-3">
              <View className="rounded-full p-[3px] bg-orange-200"><View className="rounded-full bg-white p-0.5"><Avatar image={pet.image} emoji={pet.emoji} size={52} /></View></View>
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-2">
                  <Text numberOfLines={1} className="flex-shrink text-[17px] font-extrabold text-ink">{pet.name}</Text>
                  {pet.isMissing && <Chip label="Missing" tone="red" className="px-2 py-0.5" />}
                </View>
                <Text numberOfLines={1} className={T.small}>{[pet.breed, pet.gender].filter(Boolean).join(' · ')}</Text>
                <View className="flex-row items-center gap-1.5">
                  {!!pet.age && <Chip label={pet.age} tone="orange" className="px-2 py-0.5" />}
                  {!!pet.weight && <Chip label={pet.weight} tone="blue" className="px-2 py-0.5" />}
                  <View className="flex-1 flex-row items-center gap-1 justify-end">
                    <Ionicons name="person-outline" size={11} color={colors.muted} />
                    <Text numberOfLines={1} className={cn(T.small, 'flex-shrink')}>{pet.ownerName}</Text>
                  </View>
                </View>
              </View>
            </View>
            <Pressable onPress={() => toggleMissing(pet)} accessibilityRole="button" className={cn('flex-row items-center justify-center gap-2 rounded-2xl border py-2 mt-3 active:opacity-80', pet.isMissing ? 'border-green bg-green-soft' : 'border-red bg-red-soft')}>
              <Ionicons name={pet.isMissing ? 'checkmark-circle-outline' : 'alert-circle-outline'} size={16} color={pet.isMissing ? colors.green : colors.red} />
              <Text className={cn('text-[13px] font-extrabold', pet.isMissing ? 'text-green' : 'text-red')}>{pet.isMissing ? 'Mark as found' : 'Report missing'}</Text>
            </Pressable>
            <PetDetail key={`${pet.id}-${nonce}`} pet={pet} />
          </Panel>

          <Text className="text-[11px] text-muted text-center">
            {sharedSummary(pets.length, ownerCount)} · view only
          </Text>
        </>
      )}
    </ScrollView>
  );
}