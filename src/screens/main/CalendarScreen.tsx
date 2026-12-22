import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../../theme';
import { Card, T, cn } from '../../components/ui';
import PetAvatar from '../../components/PetAvatar';
import FilterDropdown, { FilterSection, FilterValues } from '../../components/common/FilterDropdown';
import { WonPetsAlert } from '../../components/WonPetsAlert';
import { usePets } from '../../context/PetsContext';
import { useManaged } from '../../context/ManagedContext';
import { CalendarItem, scheduleService } from '../../services/pets.service';
import { DoctorSchedule, doctorService } from '../../services/doctor.service';
import { previewStatus, type Holiday } from '../../utils/availability';
import { SharedPet, SharedRangeItem, managedService, todayIso } from '../../services/managed.service';
import { absUrl, to12h } from '../../services/mappers';
import { speciesEmoji } from '../../data/mock';
import {
  CAL_CATS, CAL_STATUS_LABEL, DOCTOR_CATS, calCategory, doctorCategoryOf, calStatusKey, canTickCal, dayCats, daySummary, isoOfDay, monthCells, monthRange, shiftMonth, trackableOf,
} from '../../utils/schedule';

/*
 * Pet Calendar (web pages/petowner/Calender.jsx, owner mode, Month view):
 * - month cells show the pets with something that day and a task count; a day turns green when every trackable task is done
 *   (appointments and vaccinations never count towards progress)
 * - the list under the grid is the selected day from GET /schedules/range, shared pets' items first ("Shared by NAME")
 * - items of today or earlier can be ticked off; ticking is one-way (no undo)
 * Desktop-only parts left out: fit-to-viewport layout, the side panel (the day card and list sit under the grid), Week time grid, Day timeline.
 * Month tiles use the app's mobile pattern (day number in a circle + colour dots per task type) instead of the web's pet avatars and counts, which do not fit a phone-width cell; the pets show on the day card.
 * All filters (status, pet, type) sit in one drop-down under the filter button.
 */

type Item = CalendarItem & { category: string; statusKey: ReturnType<typeof calStatusKey> };
type Cat = { label: string; color: string; soft: string; icon: string };
const ALL_CATS: Record<string, Cat> = { ...CAL_CATS, ...DOCTOR_CATS };
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const REPEAT_LABEL: Record<string, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly', custom: 'Custom days' };
const STATUS_TONE: Record<string, string> = { pending: 'bg-orange-100 text-primary', scheduled: 'bg-blue-100 text-blue-700', completed: 'bg-green-100 text-green-700', missed: 'bg-red-100 text-red-600' };
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`);
const petEmoji = (p?: { animalType?: string }) => speciesEmoji[p?.animalType || ''] ?? '🐾';

function ItemRow({ item, today, busy, onTick, onOpen }: { item: Item; today: string; busy: boolean; onTick: (i: Item) => void; onOpen?: (i: Item) => void }) {
  const cat = ALL_CATS[item.category] ?? CAL_CATS.other;
  const isAppt = item.itemType === 'appointment';
  const done = item.status === 'completed';
  const tickable = canTickCal(item, today);
  // only my own appointments open; a shared pet's visit has no page here
  const open = isAppt && !item.ownerId && onOpen ? () => onOpen(item) : undefined;
  return (
    <Pressable disabled={!open} onPress={open} className={cn('flex-row items-start gap-3 bg-white rounded-2xl border border-line p-3', open && 'active:bg-cream', done && 'opacity-70')} style={{ borderLeftWidth: 4, borderLeftColor: cat.color }}>
      <View style={{ backgroundColor: cat.soft }} className="w-9 h-9 rounded-xl items-center justify-center">
        <Ionicons name={(done ? 'checkmark' : cat.icon) as any} size={18} color={cat.color} />
      </View>
      <View className="flex-1 gap-1">
        <Text className={cn(T.h3, done && 'line-through')} numberOfLines={2}>{item.title}</Text>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text className="text-xs font-bold text-ink">{isAppt ? item.timeLabel || 'Time to be confirmed' : to12h(item.time) || 'Any time'}</Text>
          {!!item.pet?.name && (
            <View className="flex-row items-center gap-0.5"><Ionicons name="paw" size={11} color={colors.muted} /><Text className={T.small}>{item.pet.name}</Text></View>
          )}
          {!!item.repeat && !!REPEAT_LABEL[item.repeat] && (
            <View className="flex-row items-center gap-0.5"><Ionicons name="repeat" size={11} color={colors.muted} /><Text className={T.small}>{REPEAT_LABEL[item.repeat]}</Text></View>
          )}
          {isAppt
            ? !!item.appointmentStatus && <Text className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 overflow-hidden">{item.appointmentStatus}</Text>
            : !!item.statusKey && <Text className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full overflow-hidden', STATUS_TONE[item.statusKey])}>{CAL_STATUS_LABEL[item.statusKey]}</Text>}
        </View>
        {!!item.description && <Text className={T.small} numberOfLines={3}>{item.description}</Text>}
      </View>
      {tickable && (
        <Pressable onPress={() => onTick(item)} disabled={busy} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Mark ${item.title} as done`}
          className="w-8 h-8 rounded-full border-2 border-green-600 items-center justify-center active:bg-green-50">
          {busy ? <ActivityIndicator size="small" color={colors.green} /> : <Ionicons name="checkmark" size={16} color={colors.green} />}
        </Pressable>
      )}
      {done && !isAppt && (
        <View accessibilityLabel="Completed" className="w-8 h-8 rounded-full bg-green-600 items-center justify-center"><Ionicons name="checkmark" size={16} color="#fff" /></View>
      )}
    </Pressable>
  );
}

/** Doctor's day list: time, patient, status (the web appointments table, stacked for a phone). */
function VisitRow({ item, onOpen }: { item: Item; onOpen: (i: Item) => void }) {
  const cat = ALL_CATS[item.category] ?? DOCTOR_CATS['d-confirmed'];
  const [time, meridiem] = (to12h(item.time) || item.timeLabel || '--').split(' ');
  return (
    <Pressable onPress={() => onOpen(item)} accessibilityRole="button" className="flex-row items-center gap-3 bg-white rounded-2xl border border-line p-3 active:bg-cream">
      <View className="w-14 items-center">
        <Text className="text-[15px] font-black text-ink">{time}</Text>
        {!!meridiem && <Text className="text-[10px] font-bold uppercase text-muted">{meridiem}</Text>}
      </View>
      <View style={{ backgroundColor: cat.color }} className="w-1 self-stretch rounded-full" />
      <PetAvatar emoji={petEmoji(item.pet)} image={item.pet?.image} size={40} />
      <View className="flex-1">
        <Text className={T.h3} numberOfLines={1}>{item.pet?.name || item.title}</Text>
        <Text className={T.small} numberOfLines={1}>{item.pet?.name ? item.title : item.description}</Text>
      </View>
      <Text style={{ color: cat.color, backgroundColor: cat.soft }} className="text-[10px] font-bold px-2 py-1 rounded-full overflow-hidden">{item.appointmentStatus || cat.label}</Text>
    </Pressable>
  );
}

export default function CalendarScreen({ navigation, route }: any) {
  const today = todayIso();
  const start = /^\d{4}-\d{2}-\d{2}$/.test(route?.params?.date || '') ? route.params.date : today;
  // the doctor calendar (web /doctor/calendar) lists the doctor's appointments; shared pets add their tasks
  const doctor = route?.params?.mode === 'doctor';
  const pets = usePets()?.pets ?? []; // no pets context in the doctor app
  const [avail, setAvail] = useState<DoctorSchedule | null>(null);
  const { accounts } = useManaged();
  const [cursor, setCursor] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const [selected, setSelected] = useState<string>(start);
  const [petFilter, setPetFilter] = useState('');
  const [cats, setCats] = useState<string[]>([]);
  const [sharedPets, setSharedPets] = useState<SharedPet[]>([]);
  const [raw, setRaw] = useState<(CalendarItem | SharedRangeItem)[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [tick, setTick] = useState(0);

  const range = useMemo(() => monthRange(cursor.y, cursor.m), [cursor]);

  useEffect(() => {
    let off = false;
    managedService.pets(accounts).then((l) => { if (!off) setSharedPets(l); }).catch(() => {});
    return () => { off = true; };
  }, [accounts]);

  // doctor: days off, holidays (shown on the month tiles)
  useEffect(() => { if (doctor) doctorService.schedule().then(setAvail).catch(() => {}); }, [doctor]);

  // the doctor's patient filter works on the loaded appointments, so it never triggers a new request
  const apiPet = doctor ? undefined : petFilter || undefined;
  useEffect(() => {
    let off = false;
    setLoading(true);
    Promise.all([
      doctor ? doctorService.calendarRange(range.from, range.to) : scheduleService.range(range.from, range.to, apiPet),
      // a problem with shared pets must not take down my own calendar
      managedService.range(accounts, range.from, range.to, apiPet).catch(() => [] as SharedRangeItem[]),
    ])
      .then(([mine, shared]) => { if (!off) { setError(''); setRaw([...mine, ...(doctor ? shared.filter((i) => i.itemType !== 'appointment') : shared)]); } })
      .catch((e) => { if (!off) setError(e?.response?.data?.message || 'Could not load the calendar.'); })
      .finally(() => { if (!off) { setLoading(false); setRefreshing(false); } });
    return () => { off = true; };
  }, [range.from, range.to, apiPet, doctor, accounts, tick]);

  // coming back from Care / an appointment: reload quietly
  const focusedOnce = useRef(false);
  useFocusEffect(useCallback(() => { if (focusedOnce.current) setTick((n) => n + 1); focusedOnce.current = true; }, []));

  const byDate = useMemo(() => {
    const map: Record<string, Item[]> = {};
    for (const entry of raw) {
      const it = entry as CalendarItem;
      if (doctor && petFilter && it.petId !== petFilter) continue;
      const category: string = doctor && !it.ownerId ? doctorCategoryOf(it) : calCategory(it);
      if (cats.length && !cats.includes(category)) continue;
      const pet = it.pet ? { ...it.pet, image: absUrl(it.pet.image) } : undefined;
      (map[it.date] ||= []).push({ ...it, pet, category, statusKey: calStatusKey(it, today) });
    }
    Object.values(map).forEach((l) => l.sort((a, b) => (a.time || '99').localeCompare(b.time || '99')));
    return map;
  }, [raw, cats, today, doctor, petFilter]);
  const itemsFor = (iso: string) => byDate[iso] || [];

  // keyed by pet id: a doctor's patient can also be a shared pet, and must be listed once
  const petOptions = useMemo(() => [...new Map([
    // shared first, so my own entry wins (and drops the "shared" label)
    ...sharedPets.map((p) => ({ key: p.id, label: `${p.name} · shared` })),
    ...(doctor
      ? [...new Map((raw as CalendarItem[]).filter((i) => !(i as { ownerId?: string }).ownerId && i.pet).map((i) => [i.pet!._id, { key: i.pet!._id, label: i.pet!.name }] as const)).values()]
      : pets.map((p) => ({ key: p.id, label: p.name }))),
  ].map((o) => [o.key, o] as const)).values()], [pets, sharedPets, doctor, raw]);

  const hasShared = raw.some((i) => (i as SharedRangeItem).ownerId);

  const catGroups: [string, string, Record<string, Cat>][] = doctor
    ? [['status', 'Appointment status', DOCTOR_CATS], ...(hasShared ? [['type', 'Shared pet tasks', CAL_CATS] as [string, string, Record<string, Cat>]] : [])]
    : [['type', 'Type', CAL_CATS]];
  const filterSections: FilterSection[] = [
    ...(petOptions.length > 1 ? [{ key: 'pet', title: 'Pet', icon: 'paw-outline' as const, allLabel: 'All pets', options: petOptions }] : []),
    ...catGroups.map(([key, title, group]) => ({
      key, title, icon: 'pricetag-outline' as const, multi: true,
      options: Object.entries(group).map(([k, c]) => ({ key: k, label: c.label, color: c.color })),
    })),
  ];
  const filterValues: FilterValues = {
    pet: petFilter ? [petFilter] : [],
    ...Object.fromEntries(catGroups.map(([key, , group]) => [key, cats.filter((k) => k in group)])),
  };
  const applyFilters = (v: FilterValues) => {
    setPetFilter(v.pet?.[0] ?? '');
    setCats([...(v.status ?? []), ...(v.type ?? [])]);
  };

  const shift = (dir: number) => {
    const n = shiftMonth(cursor.y, cursor.m, dir, selected);
    setCursor({ y: n.y, m: n.m });
    setSelected(n.selected);
  };
  const goToday = () => {
    setCursor({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
    setSelected(today);
  };

  // One-way: an item can only be marked done here, never switched back.
  const onTick = async (item: Item) => {
    if (busyKey || item.status === 'completed') return;
    setBusyKey(item.key);
    try {
      await (item.ownerId ? managedService.completeRangeItem(item as unknown as SharedRangeItem) : scheduleService.completeRangeItem(item));
      setRaw((prev) => prev.map((x) => (x.key === item.key ? { ...x, status: 'completed' } : x)));
    } catch (e: any) {
      WonPetsAlert.error('Could not update', e?.response?.data?.message || 'Please try again.');
    } finally {
      setBusyKey('');
    }
  };
  const openAppointment = (item: Item) => item.id && navigation.navigate(doctor ? 'DoctorAppointment' : 'AppointmentDetail', { id: String(item.id) });

  const cells = monthCells(cursor.y, cursor.m);
  const sel = dateOf(selected);
  const selItems = itemsFor(selected);
  const selPets = daySummary(selItems, doctor).pets;
  const trackable = trackableOf(selItems, doctor);
  const doneCount = trackable.filter((t) => t.status === 'completed').length;
  const pct = trackable.length ? Math.round((doneCount / trackable.length) * 100) : 0;
  const sharedList = selItems.filter((i) => i.ownerId);
  const ownList = selItems.filter((i) => !i.ownerId);
  const isThisMonth = cursor.y === Number(today.slice(0, 4)) && cursor.m === Number(today.slice(5, 7)) - 1;

  const sharedTasks = sharedList.length > 0 && (
        <>
          <View className="flex-row items-center justify-between"><Text className="text-[13px] font-extrabold text-purple-700">Shared pet tasks</Text><Text className={T.small}>{sharedList.length}</Text></View>
          {sharedList.map((it) => <ItemRow key={it.key} item={it} today={today} busy={busyKey === it.key} onTick={onTick} />)}
        </>
  );

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="p-4 gap-3.5 pb-10"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setTick((n) => n + 1); }} tintColor={colors.primary} />}>
      {/* the doctor's navigation bar already says "Calendar" */}
      {!doctor && (
        <View>
          <Text className={T.h2}>Pet Calendar</Text>
          <Text className={T.small}>Appointments, medicine, care and daily tasks for every day.</Text>
        </View>
      )}

      <Card className="p-3">
        <View className="flex-row items-center gap-2 mb-3">
          <View className="flex-1 items-start">
            <Text className="text-lg font-extrabold text-ink" numberOfLines={1} adjustsFontSizeToFit>{new Date(cursor.y, cursor.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
            {(!isThisMonth || selected !== today) && (
              <Pressable onPress={goToday} hitSlop={8}><Text className="text-[12px] font-bold text-primary">Go to today</Text></Pressable>
            )}
          </View>
          <Pressable onPress={() => shift(-1)} hitSlop={4} accessibilityLabel="Previous month" className="w-9 h-9 rounded-xl border border-orange-200 bg-white items-center justify-center"><Ionicons name="chevron-back" size={18} color={colors.text} /></Pressable>
          <Pressable onPress={() => shift(1)} hitSlop={4} accessibilityLabel="Next month" className="w-9 h-9 rounded-xl border border-orange-200 bg-white items-center justify-center"><Ionicons name="chevron-forward" size={18} color={colors.text} /></Pressable>
          <FilterDropdown compact title="Filter Calendar" sections={filterSections} value={filterValues} onApply={applyFilters} />
        </View>

        <View className="flex-row border-b border-orange-100 pb-1">{WEEKDAYS.map((d, i) => <Text key={i} className={cn('flex-1 text-center text-[11px] font-bold py-1', i === 0 || i === 6 ? 'text-primary' : 'text-muted')}>{d}</Text>)}</View>
        <View className="flex-row flex-wrap pt-1">
          {cells.map((d, i) => {
            if (!d) return <View key={`e${i}`} style={{ width: '14.2857%', height: 48 }} />;
            const iso = isoOfDay(cursor.y, cursor.m, d);
            const list = itemsFor(iso);
            // the doctor's marks are about their own appointments; shared pet tasks show in the list below
            const marked = doctor ? list.filter((x) => !x.ownerId) : list;
            const sum = daySummary(marked, doctor);
            const off = doctor && avail ? previewStatus(iso, avail.workingDays, avail.holidays as Holiday[]) : 'work';
            const dots = dayCats(marked);
            const isSel = iso === selected;
            const isToday = iso === today;
            const textColor = isSel ? '#fff' : sum.allDone ? '#15803D' : off === 'holiday' ? colors.red : isToday ? colors.primary : off === 'off' || iso < today ? '#A8A29E' : colors.text;
            return (
              <Pressable key={iso} onPress={() => setSelected(iso)} style={{ width: '14.2857%', height: 48 }} className="items-center justify-center gap-1"
                accessibilityRole="button" accessibilityState={{ selected: isSel }}
                accessibilityLabel={`${dateOf(iso).toDateString()}, ${sum.total} ${sum.total === 1 ? 'item' : 'items'}${sum.allDone ? ', all done' : ''}`}>
                {/* plain styles, remounted on state change: Android keeps a square background when only the colour changes */}
                <View key={`${isSel}${sum.allDone}${isToday}`} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: isSel ? colors.primary : sum.allDone ? '#DCFCE7' : 'transparent', borderWidth: isToday && !isSel ? 2 : 0, borderColor: colors.primary }}>
                  <Text style={{ color: textColor }} className="text-[14px] font-bold">{d}</Text>
                </View>
                <View className="flex-row gap-[3px] h-[5px]">
                  {dots.shown.map((c) => <View key={c} style={{ backgroundColor: (ALL_CATS[c] ?? CAL_CATS.other).color, width: 5, height: 5, borderRadius: 3 }} />)}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View className="flex-row flex-wrap justify-center gap-x-3 gap-y-1 border-t border-orange-100 mt-1 pt-2.5">
          {doctor
            ? Object.entries(DOCTOR_CATS).map(([k, c]) => (
              <View key={k} className="flex-row items-center gap-1"><View style={{ backgroundColor: c.color, width: 6, height: 6, borderRadius: 3 }} /><Text className="text-[11px] text-muted">{c.label}</Text></View>
            ))
            : <Text className="text-[11px] text-muted">Dots show task types · green means all done</Text>}
        </View>
      </Card>

      {/* the selected day (web side panel): date, pets with something on, progress */}
      <Card className="p-3.5 gap-3">
        <View className="flex-row items-center gap-3">
          <View className="w-12 h-12 rounded-2xl bg-primary items-center justify-center">
            <Text className="text-white text-[10px] font-bold uppercase -mb-0.5">{sel.toLocaleDateString('en-US', { month: 'short' })}</Text>
            <Text className="text-white text-lg font-black leading-6">{sel.getDate()}</Text>
          </View>
          <View className="flex-1">
            <Text className={T.h3}>{sel.toLocaleDateString('en-US', { weekday: 'long' })}{selected === today ? ' · Today' : ''}</Text>
            <Text className={T.small}>{selItems.length ? `${selItems.length} ${selItems.length === 1 ? 'item' : 'items'}` : 'Nothing planned'}{selPets.length ? ` · ${selPets.map((p) => p.name).slice(0, 3).join(', ')}${selPets.length > 3 ? ` +${selPets.length - 3}` : ''}` : ''}</Text>
          </View>
          {loading ? <ActivityIndicator color={colors.primary} /> : selPets.length > 0 && (
            <View className="flex-row items-center">
              {selPets.slice(0, 3).map((p, k) => (
                <View key={p._id} style={{ marginLeft: k ? -8 : 0 }} className={cn('rounded-full border-2', p.shared ? 'border-purple-500' : 'border-white')}>
                  <PetAvatar emoji={petEmoji(p)} image={p.image} size={26} />
                </View>
              ))}
            </View>
          )}
        </View>
        {trackable.length > 0 && (
          <View className="flex-row items-center gap-2">
            <View className="flex-1 h-2 bg-orange-100 rounded-full overflow-hidden"><View style={{ width: `${pct}%` }} className={cn('h-full rounded-full', pct === 100 ? 'bg-green-600' : 'bg-primary')} /></View>
            <Text className={cn('text-[11px] font-bold', pct === 100 ? 'text-green-700' : 'text-muted')}>{pct === 100 ? 'All done' : `${doneCount}/${trackable.length} done`}</Text>
          </View>
        )}
      </Card>

      {!!error && (
        <Pressable onPress={() => setTick((n) => n + 1)} className="flex-row items-center gap-2 bg-red-50 border border-red-200 rounded-2xl p-3">
          <Ionicons name="alert-circle-outline" size={18} color={colors.red} />
          <Text className="flex-1 text-[13px] text-red-600">{error}</Text>
          <Text className="text-[12px] font-bold text-primary">Retry</Text>
        </Pressable>
      )}

      {!doctor && sharedTasks}

      <View className="flex-row items-center justify-between"><Text className="text-[13px] font-extrabold text-ink">{doctor ? 'Appointments' : sharedList.length ? 'My tasks' : 'Tasks'}</Text><Text className={T.small}>{ownList.length}</Text></View>
      {ownList.length ? (
        ownList.map((it) => doctor
          ? <VisitRow key={it.key} item={it} onOpen={openAppointment} />
          : <ItemRow key={it.key} item={it} today={today} busy={busyKey === it.key} onTick={onTick} onOpen={openAppointment} />)
      ) : (
        <View className="items-center bg-white rounded-3xl border border-line py-8 gap-1.5">
          <Ionicons name="calendar-clear-outline" size={30} color="#D8C7B5" />
          <Text className={T.small}>{loading ? 'Loading…' : doctor ? (avail && previewStatus(selected, avail.workingDays, avail.holidays as Holiday[]) !== 'work' ? 'Day off - no appointments.' : 'No appointments on this day.') : 'No tasks on this day.'}</Text>
        </View>
      )}

      {doctor && sharedTasks}
    </ScrollView>
  );
}