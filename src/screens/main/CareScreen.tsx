import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, cn } from '../../components/ui';
import PetAvatar from '../../components/PetAvatar';
import CustomDropdown from '../../components/CustomDropdown';
import DateFields from '../../components/DateFields';
import BottomSheet from '../../components/common/BottomSheet';
import FilterDropdown, { FilterValues } from '../../components/common/FilterDropdown';
import CareActivitySheet from '../../components/care/CareActivitySheet';
import { WonPetsAlert, toast } from '../../components/WonPetsAlert';
import { usePets } from '../../context/PetsContext';
import { useLiveSync } from '../../context/LiveSyncContext';
import { CareActivity, careService } from '../../services/pets.service';
import { errorMessage } from '../../services/api';
import { formatIsoDate, getPetAgeLabel, todayInputValue } from '../../utils/petAge';
import { CARE_TYPES, careTypeOf, repeatSummary, toTimeLabel } from '../../utils/schedule';

const STATUS = {
  pending: { label: 'Pending', bg: '#FFF7ED', fg: '#EA580C' },
  in_progress: { label: 'In Progress', bg: '#FFF7ED', fg: '#EA580C' },
  completed: { label: 'Completed', bg: '#F0FDF4', fg: '#15803D' },
  scheduled: { label: 'Scheduled', bg: '#FAF5FF', fg: '#7E22CE' },
} as const;
type StatusKey = keyof typeof STATUS;
const STATUS_CHOICES: StatusKey[] = ['pending', 'in_progress', 'completed'];
const STATUS_FILTERS: StatusKey[] = ['pending', 'scheduled', 'in_progress', 'completed'];

/** A pending task dated after today reads "Scheduled" (web Care page). */
const displayStatus = (a: CareActivity): StatusKey =>
  a.status === 'pending' && a.date > todayInputValue() ? 'scheduled' : (a.status as StatusKey) in STATUS ? (a.status as StatusKey) : 'pending';

const card = 'bg-white border border-orange-100 rounded-3xl overflow-hidden';

function IconBtn({ icon, tint, bg, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; tint: string; bg: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} className={cn('w-9 h-9 rounded-full items-center justify-center active:opacity-70', bg)}>
      <Ionicons name={icon} size={16} color={tint} />
    </Pressable>
  );
}

/** Mobile version of the web Care page (/owner/care): daily care plan switches + my care tasks with filter, status, add / edit / delete. */
export default function CareScreen({ route }: any) {
  const { pets, dailyTasksFor, loadDailyTasks, setDailyEnabled, ownerTasks, updateOwnerTask, deleteOwnerTask, refreshSchedule } = usePets();
  const { tick } = useLiveSync();

  const [activities, setActivities] = useState<CareActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const [range, setRange] = useState({ from: '', to: '' });
  const [rangeOpen, setRangeOpen] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; activity: CareActivity | null }>({ open: false, activity: null });
  const [statusFor, setStatusFor] = useState<CareActivity | null>(null);

  const load = useCallback(async () => {
    try {
      setActivities(await careService.list());
      setFailed(false);
    } catch (e) {
      setFailed(true);
      toast.error(errorMessage(e, 'Could not load care activities.'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load, tick]);

  /* ------------------------------ daily care plan ----------------------------- */
  const [planOpen, setPlanOpen] = useState(false);
  const [planPet, setPlanPet] = useState<string>(route?.params?.petId ?? '');
  const [planLoading, setPlanLoading] = useState(false);
  const filterPet = filters.pet?.[0];
  const planPetId = [filterPet, planPet].find((id) => pets.some((p) => p.id === id)) ?? pets[0]?.id ?? '';
  useEffect(() => {
    if (!planPetId) return;
    setPlanLoading(true);
    loadDailyTasks(planPetId).finally(() => setPlanLoading(false));
  }, [planPetId]); // eslint-disable-line react-hooks/exhaustive-deps
  const dailyTasks = dailyTasksFor(planPetId);
  const enabledCount = dailyTasks.filter((t) => t.enabled).length;

  /* ---------------------------------- tasks ----------------------------------- */
  const petById = new Map(pets.map((p) => [p.id, p]));
  const filtersActive = Object.values(filters).some((v) => v.length) || !!range.from || !!range.to;
  const rows = activities
    .filter((a) =>
      petById.has(a.petId) &&
      (!filterPet || a.petId === filterPet) &&
      (!filters.type?.length || filters.type.includes(a.type)) &&
      (!filters.status?.length || filters.status.includes(displayStatus(a))) &&
      (!range.from || a.date >= range.from) &&
      (!range.to || a.date <= range.to))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  // older "every day" tasks made with the previous Manage Tasks page: still manageable so none gets stuck
  const oldTasks = ownerTasks.filter((t) => petById.has(t.petId) && (!filterPet || t.petId === filterPet));

  const clearFilters = () => { setFilters({}); setRange({ from: '', to: '' }); setRangeOpen(false); };

  const afterChange = () => { load(); refreshSchedule(); };

  const changeStatus = async (a: CareActivity, next: StatusKey) => {
    setStatusFor(null);
    if (next === a.status) return;
    const patch = (status: string) => setActivities((l) => l.map((x) => (x.id === a.id ? { ...x, status } : x)));
    patch(next); // optimistic, rolled back on failure
    try {
      await careService.setStatus(a.id, next);
      refreshSchedule();
    } catch (e) {
      patch(a.status);
      toast.error(errorMessage(e, 'Could not update the status.'));
    }
  };

  const remove = async (a: CareActivity) => {
    const res = await WonPetsAlert.delete('Remove this task?', `Do you want to remove "${a.name}" for ${petById.get(a.petId)?.name ?? 'your pet'}? This can't be undone.`, { confirmText: 'Yes, remove' });
    if (!res.isConfirmed) return;
    try {
      await careService.remove(a.id);
      setActivities((l) => l.filter((x) => x.id !== a.id));
      toast.success('Task removed');
      refreshSchedule();
    } catch (e) {
      toast.error(errorMessage(e, 'Could not delete the task.'));
    }
  };

  const removeOld = async (id: string, title: string) => {
    const res = await WonPetsAlert.delete('Delete task?', `"${title}" will be removed for this pet.`, { confirmText: 'Yes, delete' });
    if (res.isConfirmed && (await deleteOwnerTask(id))) toast.success('Task deleted');
  };

  return (
    <View className="flex-1 bg-cream">
      <ScrollView
        contentContainerClassName="p-4 gap-3.5 pb-10"
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={afterChange} tintColor={colors.primary} />}
      >
        <View>
          <Text className="text-[19px] font-extrabold text-ink">Pet Care Tasks</Text>
          <Text className="text-[12px] text-muted">Manage your pet's daily care, feeding, medication and other tasks.</Text>
        </View>

        <View className="flex-row items-center gap-2">
          <FilterDropdown
            title="Filters"
            value={filters}
            onApply={setFilters}
            sections={[
              { key: 'pet', title: 'Pet', icon: 'paw-outline', allLabel: 'All Pets', options: pets.map((p) => ({ key: p.id, label: p.name })) },
              { key: 'type', title: 'Task Type', icon: 'layers-outline', allLabel: 'All Types', options: CARE_TYPES.map((t) => ({ key: t.value, label: t.label })) },
              { key: 'status', title: 'Status', icon: 'radio-button-on-outline', allLabel: 'All Status', options: STATUS_FILTERS.map((s) => ({ key: s, label: STATUS[s].label })) },
            ]}
          />
          <Pressable onPress={() => setRangeOpen((o) => !o)} accessibilityRole="button" accessibilityLabel="Date range" accessibilityState={{ expanded: rangeOpen }} className={cn('w-12 h-12 rounded-xl border items-center justify-center', range.from || range.to ? 'bg-primary border-primary' : 'bg-white border-orange-200')}>
            <Ionicons name="calendar-outline" size={18} color={range.from || range.to ? '#fff' : colors.primary} />
          </Pressable>
          <View className="flex-1">
            <Button className="py-3" title="Add Task" icon={<Ionicons name="add" size={18} color="#fff" />} disabled={!pets.length} onPress={() => setSheet({ open: true, activity: null })} />
          </View>
        </View>

        {rangeOpen && (
          <View className={cn(card, 'p-3.5 gap-3')}>
            <DateFields label="From" value={range.from} onChange={(from) => setRange((r) => ({ ...r, from }))} max={range.to || undefined} />
            <DateFields label="To" value={range.to} onChange={(to) => setRange((r) => ({ ...r, to }))} min={range.from || undefined} />
          </View>
        )}
        {filtersActive && (
          <Pressable onPress={clearFilters} accessibilityRole="button" className="self-start">
            <Text className="text-[12px] font-bold text-primary">Clear filters</Text>
          </Pressable>
        )}

        {/* Daily Care Plan */}
        {pets.length > 0 && (
          <View className={card}>
            <Pressable onPress={() => setPlanOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: planOpen }} className="flex-row items-center gap-2.5 px-4 py-3.5 bg-orange-50/60">
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
              <View className="flex-1">
                <Text className="text-[14px] font-extrabold text-ink">Daily Care Plan</Text>
                <Text className="text-[11px] text-muted">
                  {planOpen ? "Set by the WonPet team. Switch off any you don't want; you can turn them back on anytime." : dailyTasks.length ? `${enabledCount} of ${dailyTasks.length} daily tasks switched on` : 'Set by the WonPet team.'}
                </Text>
              </View>
              <Ionicons name={planOpen ? 'chevron-up' : 'chevron-down'} size={17} color={colors.muted} />
            </Pressable>
            {planOpen && (
              <View className="border-t border-orange-100">
                {pets.length > 1 && (
                  <View className="px-4 pt-3">
                    <CustomDropdown value={planPetId} placeholder="Select Pet" searchable={false} options={pets.map((p) => ({ label: p.name, value: p.id }))}
                      onChange={(v) => { setPlanPet(v); setFilters((f) => ({ ...f, pet: [] })); }} />
                  </View>
                )}
                {!dailyTasks.length && <Text className="text-xs text-muted px-4 py-4">{planLoading ? 'Loading daily plan…' : 'No daily-plan tasks for this pet.'}</Text>}
                {dailyTasks.map((t) => (
                  <View key={t.id} className="flex-row items-center gap-3 px-4 py-3 border-t border-orange-50">
                    <Text maxFontSizeMultiplier={1.1} className="w-[58px] text-[11px] font-bold text-muted">{t.time}</Text>
                    <View className="flex-1">
                      <Text maxFontSizeMultiplier={1.15} className={cn('text-[14px] font-bold', t.enabled ? 'text-ink' : 'text-muted line-through')} numberOfLines={1}>{t.title}</Text>
                      {!!t.description && <Text maxFontSizeMultiplier={1.15} className="text-[11.5px] text-muted" numberOfLines={2}>{t.description}</Text>}
                    </View>
                    <Switch value={t.enabled} trackColor={{ true: colors.primary, false: '#E2E8F0' }} thumbColor="#fff" accessibilityLabel={`${t.title} ${t.enabled ? 'on' : 'off'}`}
                      onValueChange={(v) => setDailyEnabled(planPetId, t.id, v)} />
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* My care tasks */}
        {!rows.length ? (
          <View className={cn(card, 'items-center gap-2 px-6 py-10')}>
            <Ionicons name="calendar-outline" size={30} color={colors.primary} />
            <Text className="text-[14px] font-bold text-ink text-center">
              {loading ? 'Loading tasks…' : failed ? 'Could not load your tasks. Pull down to retry.' : !pets.length ? 'No pets found. Add a pet to start a care plan.' : filtersActive ? 'No tasks match these filters' : 'No care tasks yet'}
            </Text>
          </View>
        ) : (
          rows.map((a) => {
            const type = careTypeOf(a.type);
            const pet = petById.get(a.petId)!;
            const status = displayStatus(a);
            const done = a.status === 'completed';
            return (
              <View key={a.id} className={cn(card, 'p-3.5 gap-2.5')}>
                <View className="flex-row items-center gap-3">
                  <View style={{ backgroundColor: type.soft }} className="w-10 h-10 rounded-xl items-center justify-center"><Ionicons name={type.icon as any} size={18} color={type.color} /></View>
                  <View className="flex-1">
                    <Text maxFontSizeMultiplier={1.15} className={cn('text-[14px] font-extrabold', done ? 'text-muted line-through' : 'text-ink')} numberOfLines={1}>{a.name}</Text>
                    <Text maxFontSizeMultiplier={1.1} className="text-[11.5px] text-muted" numberOfLines={1}>{formatIsoDate(a.date)} · <Text className="font-bold text-primary">{toTimeLabel(a.time)}</Text></Text>
                    <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted" numberOfLines={1}>{repeatSummary(a.repeat, a.daysOfWeek)}</Text>
                  </View>
                  <Pressable onPress={() => setStatusFor(a)} accessibilityRole="button" accessibilityLabel={`Change status of ${a.name}, now ${STATUS[status].label}`} style={{ backgroundColor: STATUS[status].bg }} className="flex-row items-center gap-1 rounded-full px-2.5 py-1.5 active:opacity-70">
                    <Text maxFontSizeMultiplier={1.1} style={{ color: STATUS[status].fg }} className="text-[11px] font-bold">{STATUS[status].label}</Text>
                    <Ionicons name="chevron-down" size={12} color={STATUS[status].fg} />
                  </Pressable>
                </View>
                <View className="flex-row items-center gap-2">
                  <PetAvatar emoji={pet.emoji} image={pet.image} size={28} />
                  <Text maxFontSizeMultiplier={1.1} className="flex-1 text-[12px] text-muted" numberOfLines={1}><Text className="font-bold text-ink">{pet.name}</Text> · {getPetAgeLabel(pet)}</Text>
                  <IconBtn icon="pencil" tint={colors.blue} bg="bg-blue-soft" label={`Edit ${a.name}`} onPress={() => setSheet({ open: true, activity: a })} />
                  <IconBtn icon="trash-outline" tint={colors.red} bg="bg-red-soft" label={`Delete ${a.name}`} onPress={() => remove(a)} />
                </View>
              </View>
            );
          })
        )}

        {oldTasks.length > 0 && (
          <View className={card}>
            <Text className="text-[14px] font-extrabold text-ink px-4 py-3 bg-orange-50/60">Earlier daily tasks</Text>
            {oldTasks.map((t) => {
              const paused = t.status === 'Paused';
              return (
                <View key={t.id} className="flex-row items-center gap-3 px-4 py-3 border-t border-orange-50">
                  <View className="flex-1">
                    <Text maxFontSizeMultiplier={1.15} className={cn('text-[14px] font-bold', paused ? 'text-muted' : 'text-ink')} numberOfLines={1}>{t.title}</Text>
                    <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted" numberOfLines={1}>{petById.get(t.petId)?.name} · {t.time} · {paused ? 'Paused' : 'Every day'}</Text>
                  </View>
                  <IconBtn icon={paused ? 'play' : 'pause'} tint={paused ? colors.green : '#D97706'} bg={paused ? 'bg-green-soft' : 'bg-amber-50'} label={paused ? `Resume ${t.title}` : `Pause ${t.title}`} onPress={() => updateOwnerTask(t.id, { status: paused ? 'Active' : 'Paused' })} />
                  <IconBtn icon="trash-outline" tint={colors.red} bg="bg-red-soft" label={`Delete ${t.title}`} onPress={() => removeOld(t.id, t.title)} />
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <BottomSheet visible={!!statusFor} onClose={() => setStatusFor(null)} title="Change status" subtitle={statusFor?.name}>
        <View className="gap-2 pb-4">
          {STATUS_CHOICES.map((s) => {
            const on = statusFor?.status === s;
            return (
              <Pressable key={s} onPress={() => statusFor && changeStatus(statusFor, s)} accessibilityRole="button" accessibilityState={{ selected: on }} className={cn('flex-row items-center justify-between rounded-2xl border px-4 py-3.5 active:opacity-70', on ? 'bg-primary-soft border-primary' : 'bg-white border-line')}>
                <Text className="text-[14px] font-bold text-ink">{STATUS[s].label}</Text>
                {on && <Ionicons name="checkmark" size={18} color={colors.primary} />}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      <CareActivitySheet visible={sheet.open} activity={sheet.activity} pets={pets} defaultPetId={filterPet || planPetId}
        onClose={() => setSheet({ open: false, activity: null })} onSaved={afterChange} />
    </View>
  );
}
