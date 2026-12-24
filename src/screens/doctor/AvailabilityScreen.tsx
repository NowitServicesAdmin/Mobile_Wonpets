import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, Field, T, cn } from '../../components/ui';
import CustomDropdown from '../../components/CustomDropdown';
import DateFields from '../../components/DateFields';
import { FormSkeleton } from '../../components/Skeletons';
import { WonPetsAlert, toast } from '../../components/WonPetsAlert';
import { PageHeader, Panel, PanelHeader, TONES, type DTone } from '../../components/doctor/DoctorUI';
import { DoctorSchedule, doctorService } from '../../services/doctor.service';
import { errorMessage } from '../../services/api';
import { to12h } from '../../services/mappers';
import { todayIso } from '../../services/managed.service';
import { useSettings } from '../../context/SettingsContext';
import { isoOfDay, monthCells } from '../../utils/schedule';
import {
  Break, Holiday, TIME_OPTIONS, WEEKDAY_SHORT, breaksError, breaksSummary, dayKey, dayRangeLabel, holidayError, isHolidayLocked, previewStatus, scheduleError,
} from '../../utils/availability';

/*
 * Set Availability (web /doctor/dashboard/availability-schedule, DoctorAvailabilitySchedule.jsx):
 * summary tiles, working hours + fee, working days, breaks, holidays, consultation modes (plan-locked ones show a lock)
 * and a month Availability Preview. Changes are saved together with Save Changes; Discard reloads the saved schedule.
 * Desktop-only parts left out: the pets illustration in the header and the two-column layout (sections stack on a phone).
 */

type IconName = keyof typeof Ionicons.glyphMap;
const TIMES = TIME_OPTIONS.map((v) => ({ value: v, label: to12h(v) }));
const timesWith = (v: string) => (!v || TIME_OPTIONS.includes(v) ? TIMES : [...TIMES, { value: v, label: to12h(v) }].sort((a, b) => a.value.localeCompare(b.value)));
const MODES: { key: keyof DoctorSchedule['capabilities']; label: string; hint: string; icon: IconName; feature?: string }[] = [
  { key: 'clinicVisit', label: 'Clinic', hint: 'In-person visit at your clinic', icon: 'location-outline' },
  { key: 'online', label: 'Online', hint: 'Video consultation', icon: 'videocam-outline', feature: 'onlineConsultations' },
  { key: 'homeCare', label: 'Home', hint: "Doctor visits pet's home", icon: 'home-outline', feature: 'homeCare' },
];
const fmtDay = (d: unknown, year = false) => {
  const k = dayKey(d);
  return k ? new Date(`${k}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', ...(year ? { year: 'numeric' } : {}) }) : '';
};

function SummaryTile({ tone, icon, title, value }: { tone: DTone; icon: IconName; title: string; value: string }) {
  const t = TONES[tone];
  return (
    <View className={cn('w-[48.4%] rounded-2xl p-3 overflow-hidden', t.pale)}>
      <Ionicons name={icon} size={46} color={t.fg} style={{ position: 'absolute', right: -6, bottom: -8, opacity: 0.12 }} />
      <View className={cn('w-8 h-8 rounded-xl items-center justify-center bg-white')}><Ionicons name={icon} size={16} color={t.fg} /></View>
      <Text className="text-[11px] font-semibold text-muted mt-2" numberOfLines={1}>{title}</Text>
      <Text className="text-[13px] font-extrabold text-ink" numberOfLines={2}>{value}</Text>
    </View>
  );
}

function OutlineAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="flex-row items-center gap-1 h-9 px-3 rounded-xl border border-orange-200 bg-orange-50 active:bg-orange-100">
      <Ionicons name={icon} size={14} color={colors.primary} /><Text className="text-xs font-bold text-primary">{label}</Text>
    </Pressable>
  );
}

export default function AvailabilityScreen() {
  const { limits } = useSettings();
  const today = todayIso();
  const [s, setS] = useState<DoctorSchedule | null>(null);
  const [orig, setOrig] = useState(''); // the schedule as loaded / last saved, to tell whether anything changed
  const [saving, setSaving] = useState(false);
  const [holidayOpen, setHolidayOpen] = useState(false);
  const [hf, setHf] = useState({ startDate: '', endDate: '', reason: '' });
  const [month, setMonth] = useState({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });

  const load = () => doctorService.schedule().then((d) => { setS(d); setOrig(JSON.stringify(d)); }).catch((e) => toast.error(errorMessage(e, 'Failed to load schedule settings')));
  useEffect(() => { load(); }, []);

  // modes the doctor's plan does not include (same rule as the web: a feature is allowed unless the plan says false)
  const locked = useMemo(() => {
    const l = limits?.limits || {};
    return { clinicVisit: false, online: l.onlineConsultations === false, homeCare: l.homeCare === false } as Record<keyof DoctorSchedule['capabilities'], boolean>;
  }, [limits]);

  if (!s) return <FormSkeleton fields={5} />;
  const set = (p: Partial<DoctorSchedule>) => setS({ ...s, ...p });
  const dirty = JSON.stringify(s) !== orig;

  const toggleDay = (d: number) => set({ workingDays: s.workingDays.includes(d) ? s.workingDays.filter((x) => x !== d) : [...s.workingDays, d].sort() });
  const setBreak = (i: number, p: Partial<Break>) => set({ breaks: s.breaks.map((b, k) => (k === i ? { ...b, ...p } : b)) });
  const addBreak = () => set({ breaks: [...s.breaks, { name: 'Break', startTime: '13:00', endTime: '14:00' }] });
  const removeBreak = async (i: number) => {
    const r = await WonPetsAlert.delete('Remove break?', 'This break will be removed from your schedule. Remember to save your changes.', { confirmText: 'Yes, remove' });
    if (r.isConfirmed) set({ breaks: s.breaks.filter((_, k) => k !== i) });
  };

  const toggleMode = (key: keyof DoctorSchedule['capabilities']) => {
    if (locked[key]) return WonPetsAlert.warning('Upgrade required', "This consultation mode isn't included in your current plan. Upgrade your plan to turn it on.");
    const next = { ...s.capabilities, [key]: !s.capabilities[key] };
    if (!MODES.some((m) => next[m.key] && !locked[m.key])) return WonPetsAlert.warning('Required', 'Please select at least one consultation mode');
    set({ capabilities: next });
  };

  const addHoliday = () => {
    const err = holidayError(hf);
    if (err) return WonPetsAlert.warning('Incomplete', err);
    set({ holidays: [...s.holidays, { startDate: hf.startDate, endDate: hf.endDate, reason: hf.reason.trim() || 'Holiday' }] });
    setHf({ startDate: '', endDate: '', reason: '' });
    setHolidayOpen(false);
  };
  const deleteHoliday = async (i: number) => {
    const h = s.holidays[i] as Holiday;
    if (isHolidayLocked(h, today)) return WonPetsAlert.warning("Can't delete this holiday", "Holidays that are happening today or are already in the past can't be deleted.");
    const r = await WonPetsAlert.delete('Delete holiday?', `${fmtDay(h.startDate)} to ${fmtDay(h.endDate, true)} will be removed. Remember to save your changes.`, { confirmText: 'Yes, delete' });
    if (r.isConfirmed) set({ holidays: s.holidays.filter((_, k) => k !== i) });
  };

  const save = async () => {
    const err = scheduleError(s);
    if (err) return WonPetsAlert.warning(err.startsWith('Break') || err.includes('every break') ? 'Invalid Break' : 'Check your schedule', err);
    setSaving(true);
    try {
      // plan-locked modes are always sent as off
      const next = { ...s, capabilities: { ...s.capabilities, ...(locked.online ? { online: false } : {}), ...(locked.homeCare ? { homeCare: false } : {}) } };
      await doctorService.saveSchedule(next);
      setOrig(JSON.stringify(s));
      WonPetsAlert.success('Saved', 'Your schedule settings have been updated');
    } catch (e) {
      WonPetsAlert.error('Error', errorMessage(e, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  };
  const discard = () => { setHf({ startDate: '', endDate: '', reason: '' }); setHolidayOpen(false); load(); };

  const modeLabels = MODES.filter((m) => s.capabilities[m.key] && !locked[m.key]).map((m) => m.label);
  const cells = monthCells(month.y, month.m);
  const shiftMonth = (dir: number) => setMonth(({ y, m }) => { const d = new Date(y, m + dir, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const breakErr = breaksError(s.breaks);

  return (
    <ScrollView className="flex-1 bg-cream" keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 gap-3.5 pb-10">
      {/* <View>
        <Text className={T.h2}>Set Availability</Text>
        <Text className={T.small}>Manage your consultation hours, breaks, holidays and consultation modes.</Text>
      </View> */}
        <PageHeader icon="calendar" title="Availability" subtitle="Manage your consultation hours, breaks, holidays and consultation modes." />
      

      <View className="flex-row flex-wrap gap-3">
        <SummaryTile tone="orange" icon="time-outline" title="Working Hours" value={`${to12h(s.startTime)} – ${to12h(s.endTime)}`} />
        <SummaryTile tone="blue" icon="calendar-outline" title="Working Days" value={dayRangeLabel(s.workingDays)} />
        <SummaryTile tone="pink" icon="cafe-outline" title="Breaks" value={breaksSummary(s.breaks)} />
        <SummaryTile tone="green" icon="videocam-outline" title="Consultation Modes" value={modeLabels.length ? modeLabels.join(', ') : '—'} />
      </View>

      <Panel>
        <PanelHeader icon="time-outline" title="Working Schedule" caption="Set your regular consultation hours and consultation fee." />
        <View className="flex-row gap-3">
          <View className="flex-1 gap-1.5"><Text className="text-xs font-bold text-ink">Start time</Text><CustomDropdown title="Start time" searchable={false} value={s.startTime} options={timesWith(s.startTime)} onChange={(v) => set({ startTime: v })} /></View>
          <View className="flex-1 gap-1.5"><Text className="text-xs font-bold text-ink">End time</Text><CustomDropdown title="End time" searchable={false} value={s.endTime} options={timesWith(s.endTime)} onChange={(v) => set({ endTime: v })} /></View>
        </View>
        <Field className="mt-3" label="Consultation Fee (₹)" value={s.fee ? String(s.fee) : ''} onChangeText={(t) => set({ fee: Number(t.replace(/[^\d]/g, '')) || 0 })} keyboardType="numeric" placeholder="e.g. 500" hint={`Shown to pet owners when they book. ${s.slotDuration}-minute slots.`} />
      </Panel>

      <Panel>
        <PanelHeader icon="calendar-outline" tone="blue" title="Working Days" caption="Select the days you are available for consultation." />
        <View className="flex-row gap-1.5">
          {WEEKDAY_SHORT.map((l, d) => {
            const on = s.workingDays.includes(d);
            return (
              <Pressable key={l} onPress={() => toggleDay(d)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={l}
                className={cn('flex-1 py-2.5 rounded-xl items-center gap-0.5 border-[1.5px]', on ? 'bg-primary border-primary' : 'bg-white border-line')}>
                <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={14} color={on ? '#fff' : '#C9BFB5'} />
                <Text className={cn('text-[11px] font-bold', on ? 'text-white' : 'text-muted')}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
      </Panel>

      <Panel>
        <View className="flex-row items-start gap-2">
          <View className="flex-1"><PanelHeader icon="cafe-outline" tone="pink" title="Break Time" caption="Add one or more break slots (e.g., lunch, personal time)." /></View>
          <OutlineAction icon="add" label="Add Break" onPress={addBreak} />
        </View>
        {!s.breaks.length && <Text className="text-xs text-muted text-center py-1">No breaks added.</Text>}
        <View className="gap-2.5">
          {s.breaks.map((b, i) => (
            <View key={i} className="rounded-2xl border border-orange-100 bg-orange-50/40 p-3 gap-2">
              <View className="flex-row items-center gap-2">
                <TextInput value={b.name} onChangeText={(v) => setBreak(i, { name: v })} placeholder="Break name" placeholderTextColor="#B8AEA5"
                  className="flex-1 h-10 px-3 rounded-xl border border-line bg-white text-[14px] text-ink" />
                <Pressable onPress={() => removeBreak(i)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Remove break" className="w-10 h-10 rounded-xl bg-red-50 items-center justify-center active:opacity-70">
                  <Ionicons name="trash-outline" size={17} color={colors.red} />
                </Pressable>
              </View>
              <View className="flex-row gap-2">
                <View className="flex-1"><CustomDropdown title="Break starts" searchable={false} value={b.startTime} options={timesWith(b.startTime)} onChange={(v) => setBreak(i, { startTime: v })} /></View>
                <View className="flex-1"><CustomDropdown title="Break ends" searchable={false} value={b.endTime} options={timesWith(b.endTime)} onChange={(v) => setBreak(i, { endTime: v })} /></View>
              </View>
            </View>
          ))}
        </View>
        {!!breakErr && <Text className="text-xs text-red mt-2">{breakErr}</Text>}
      </Panel>

      <Panel>
        <View className="flex-row items-start gap-2">
          <View className="flex-1"><PanelHeader icon="airplane-outline" tone="red" title="Holidays" caption="Mark specific dates when you are not available." /></View>
          <OutlineAction icon={holidayOpen ? 'close' : 'add'} label={holidayOpen ? 'Close' : 'Add Holiday'} onPress={() => setHolidayOpen((v) => !v)} />
        </View>
        {holidayOpen && (
          <View className="rounded-2xl border border-orange-100 bg-orange-50/40 p-3 gap-2.5 mb-2">
            <DateFields label="From date" value={hf.startDate} min={today} onChange={(d) => setHf((x) => ({ ...x, startDate: d }))} />
            <DateFields label="To date" value={hf.endDate} min={hf.startDate || today} onChange={(d) => setHf((x) => ({ ...x, endDate: d }))} />
            <Field label="Reason (optional)" value={hf.reason} onChangeText={(v) => setHf((x) => ({ ...x, reason: v }))} placeholder="e.g., Vacation" />
            <View className="flex-row gap-2">
              <View className="flex-1"><Button title="Add" disabled={!!holidayError(hf)} icon={<Ionicons name="add" size={17} color="#fff" />} onPress={addHoliday} /></View>
              <View className="flex-1"><Button title="Cancel" variant="neutral" onPress={() => { setHolidayOpen(false); setHf({ startDate: '', endDate: '', reason: '' }); }} /></View>
            </View>
          </View>
        )}
        {!s.holidays.length && !holidayOpen && <Text className="text-xs text-muted text-center py-1">No holidays added.</Text>}
        <View className="gap-2">
          {s.holidays.map((h: Holiday, i: number) => {
            const lockedH = isHolidayLocked(h, today);
            return (
              <View key={`${dayKey(h.startDate)}-${i}`} className="flex-row items-center gap-3 rounded-2xl border border-red-100 bg-red-50/50 p-3">
                <View className="w-9 h-9 rounded-xl bg-white items-center justify-center"><Ionicons name="calendar-clear-outline" size={17} color={colors.red} /></View>
                <View className="flex-1">
                  <Text className="text-[13px] font-bold text-ink">{fmtDay(h.startDate)}{dayKey(h.endDate) !== dayKey(h.startDate) ? ` – ${fmtDay(h.endDate, true)}` : `, ${new Date(`${dayKey(h.startDate)}T00:00:00`).getFullYear()}`}</Text>
                  {!!h.reason && <Text className={T.small} numberOfLines={1}>{h.reason}</Text>}
                </View>
                <Pressable onPress={() => deleteHoliday(i)} hitSlop={6} accessibilityRole="button" accessibilityLabel={lockedH ? "Current or past holidays can't be deleted" : 'Delete holiday'}
                  className={cn('w-9 h-9 rounded-xl items-center justify-center', lockedH ? 'bg-white opacity-50' : 'bg-white active:opacity-70')}>
                  <Ionicons name={lockedH ? 'lock-closed-outline' : 'trash-outline'} size={16} color={lockedH ? colors.muted : colors.red} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </Panel>

      <Panel>
        <PanelHeader icon="medkit-outline" tone="green" title="Consultation Mode" caption="Select how patients can consult with you. You can choose more than one." />
        <View className="gap-2">
          {MODES.map((m) => {
            const isLocked = locked[m.key];
            const on = s.capabilities[m.key] && !isLocked;
            return (
              <Pressable key={m.key} onPress={() => toggleMode(m.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: isLocked }} accessibilityLabel={m.label}
                className={cn('flex-row items-center gap-3 rounded-2xl border-[1.5px] p-3', on ? 'border-primary bg-primary-soft' : 'border-line bg-white', isLocked && 'opacity-70')}>
                <View className={cn('w-10 h-10 rounded-xl items-center justify-center', on ? 'bg-white' : 'bg-cream')}><Ionicons name={m.icon} size={19} color={on ? colors.primary : colors.muted} /></View>
                <View className="flex-1">
                  <Text className="text-[15px] font-bold text-ink">{m.label}</Text>
                  <Text className={T.small}>{isLocked ? 'Upgrade your plan to enable' : m.hint}</Text>
                </View>
                <View className={cn('w-6 h-6 rounded-lg items-center justify-center', isLocked ? 'bg-slate-200' : on ? 'bg-primary' : 'border-[1.5px] border-line bg-white')}>
                  {isLocked ? <Ionicons name="lock-closed" size={12} color={colors.muted} /> : on ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Panel>

      <Panel>
        <PanelHeader icon="eye-outline" tone="purple" title="Availability Preview" caption="See how your schedule looks for this month." />
        <View className="flex-row items-center justify-between mb-2">
          <Pressable onPress={() => shiftMonth(-1)} hitSlop={8} accessibilityLabel="Previous month" className="w-8 h-8 rounded-lg bg-orange-50 items-center justify-center"><Ionicons name="chevron-back" size={16} color={colors.primary} /></Pressable>
          <Text className="text-sm font-extrabold text-ink">{new Date(month.y, month.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
          <Pressable onPress={() => shiftMonth(1)} hitSlop={8} accessibilityLabel="Next month" className="w-8 h-8 rounded-lg bg-orange-50 items-center justify-center"><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        </View>
        <View className="flex-row mb-1">{WEEKDAY_SHORT.map((d) => <Text key={d} className="flex-1 text-center text-[11px] font-semibold text-muted">{d}</Text>)}</View>
        <View className="flex-row flex-wrap">
          {cells.map((d, i) => {
            if (!d) return <View key={`e${i}`} style={{ width: '14.2857%', height: 40 }} />;
            const iso = isoOfDay(month.y, month.m, d);
            const st = previewStatus(iso, s.workingDays, s.holidays as Holiday[]);
            return (
              <View key={iso} style={{ width: '14.2857%', height: 40 }} className="p-0.5">
                <View accessibilityLabel={`${iso}: ${st === 'holiday' ? 'Holiday' : st === 'off' ? 'Day off' : 'Working day'}`}
                  className={cn('flex-1 rounded-xl items-center justify-center', st === 'holiday' ? 'bg-red-100' : st === 'off' ? 'bg-slate-100' : 'bg-orange-50', iso === today && 'border-[1.5px] border-primary')}>
                  <Text className={cn('text-[12px] font-bold', st === 'holiday' ? 'text-red-600' : st === 'off' ? 'text-slate-500' : 'text-ink')}>{d}</Text>
                </View>
              </View>
            );
          })}
        </View>
        <View className="flex-row flex-wrap gap-x-3 gap-y-1 mt-2 pt-2 border-t border-orange-100">
          <View className="flex-row items-center gap-1"><View className="w-3 h-3 rounded bg-orange-50 border border-orange-200" /><Text className="text-[11px] text-muted">Working day</Text></View>
          <View className="flex-row items-center gap-1"><View className="w-3 h-3 rounded bg-slate-100" /><Text className="text-[11px] text-muted">Day off</Text></View>
          <View className="flex-row items-center gap-1"><View className="w-3 h-3 rounded bg-red-100" /><Text className="text-[11px] text-muted">Holiday</Text></View>
        </View>
      </Panel>

      <View className="flex-row gap-3">
        <View className="flex-1"><Button title="Discard" variant="neutral" disabled={saving || !dirty} icon={<Ionicons name="refresh" size={17} color={colors.text} />} onPress={discard} /></View>
        <View className="flex-[2]"><Button title={saving ? 'Saving…' : 'Save Changes'} disabled={saving || !dirty} icon={<Ionicons name="checkmark-circle-outline" size={18} color="#fff" />} onPress={save} /></View>
      </View>
    </ScrollView>
  );
}
