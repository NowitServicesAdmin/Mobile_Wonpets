import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, cn } from '../ui';
import BottomSheet from '../common/BottomSheet';
import CustomDropdown from '../CustomDropdown';
import DateFields from '../DateFields';
import { WonPetsAlert, toast } from '../WonPetsAlert';
import { CareActivity, careService } from '../../services/pets.service';
import { errorMessage } from '../../services/api';
import { todayInputValue } from '../../utils/petAge';
import { CARE_TYPES, CareForm, REMINDER_OPTIONS, REPEAT_OPTIONS, WEEKDAY_LABELS, careFormError, carePayload, timeOptions, toTimeLabel } from '../../utils/schedule';

const label = 'text-xs font-bold text-ink mb-1.5';

/**
 * Add / edit one care activity - the mobile twin of the web AddCareActivityForm:
 * activity type, name, date and time, repeat (daily / weekly / monthly / selected weekdays, optional end date), reminder and notes.
 * `ownerId` is set when a doctor adds a task to a pet an owner shared with them (the request carries x-managed-owner).
 */
export default function CareActivitySheet({ visible, onClose, onSaved, pets, defaultPetId, activity, ownerId }: {
  visible: boolean; onClose: () => void; onSaved?: (a: CareActivity) => void;
  pets: { id: string; name: string }[]; defaultPetId?: string; activity?: CareActivity | null; ownerId?: string;
}) {
  const isEdit = !!activity;
  const blank = (): CareForm => ({
    petId: activity?.petId || defaultPetId || pets[0]?.id || '', type: activity?.type || '', name: activity?.name || '',
    date: activity?.date || todayInputValue(), time: activity?.time ? toTimeLabel(activity.time) : '08:00 AM',
    repeat: activity?.repeat || 'none', repeatUntil: activity?.repeatUntil || '', daysOfWeek: activity?.daysOfWeek || [],
    reminder: activity ? (activity.reminderMinutes == null ? 'none' : String(activity.reminderMinutes)) : '15', notes: activity?.notes || '',
  });
  const [f, setF] = useState<CareForm>(blank);
  const [nameTouched, setNameTouched] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<CareForm>) => setF((x) => ({ ...x, ...p }));

  // fresh form every time the sheet opens
  useEffect(() => { if (visible) { setF(blank()); setNameTouched(isEdit); } }, [visible, activity?.id]);

  // times in the list look like "09:30 AM"; an old activity at an odd minute keeps its own time selectable
  const times = timeOptions.some((o) => o.value === f.time) ? timeOptions : [{ label: f.time, value: f.time }, ...timeOptions];

  const pickType = (t: (typeof CARE_TYPES)[number]) => {
    set({ type: t.value, ...(!nameTouched ? { name: t.value === 'other' ? '' : t.label } : {}) });
  };
  const toggleDay = (d: number) => set({ daysOfWeek: f.daysOfWeek.includes(d) ? f.daysOfWeek.filter((x) => x !== d) : [...f.daysOfWeek, d].sort() });

  const save = async () => {
    if (saving) return;
    const problem = careFormError(f, new Date(), activity ? { date: activity.date, time: activity.time } : undefined);
    if (problem) return WonPetsAlert.error('Check the activity', problem);
    setSaving(true);
    try {
      const saved = isEdit ? await careService.update(activity!.id, carePayload(f)) : await careService.create(carePayload(f), ownerId);
      const petName = pets.find((p) => p.id === f.petId)?.name || 'your pet';
      toast.success(isEdit ? `${f.name.trim()} was updated in ${petName}'s care plan.` : `${f.name.trim()} was added to ${petName}'s care plan.`);
      onSaved?.(saved);
      onClose();
    } catch (e) {
      WonPetsAlert.error(isEdit ? 'Could not update' : 'Could not add', errorMessage(e, 'Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={isEdit ? 'Edit care activity' : 'Add care activity'}
      subtitle={ownerId ? 'This task is added to the owner\'s care plan for their pet.' : isEdit ? 'Update the details of this care plan, reminder or health activity.' : 'Create a new care plan, reminder or health activity for your pet.'}
      footer={<Button title={saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add activity'} disabled={saving} onPress={save} />}>
      <View className="gap-4 pb-2">
        {pets.length > 1 && !isEdit && (
          <View>
            <Text className={label}>Pet</Text>
            <CustomDropdown value={f.petId} placeholder="Select pet" searchable={false} options={pets.map((p) => ({ label: p.name, value: p.id }))} onChange={(v) => set({ petId: v })} />
          </View>
        )}

        <View>
          <Text className={label}>Activity type</Text>
          <View className="flex-row flex-wrap gap-2">
            {CARE_TYPES.map((t) => {
              const on = f.type === t.value;
              return (
                <Pressable key={t.value} onPress={() => pickType(t)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={on ? { backgroundColor: t.soft, borderColor: t.color } : undefined}
                  className={cn('flex-row items-center gap-1.5 px-3 py-2 rounded-xl border', on ? '' : 'bg-white border-line')}>
                  <Ionicons name={t.icon as any} size={15} color={t.color} />
                  <Text className="text-[13px] font-bold text-ink">{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Text className={label}>Activity name</Text>
          <TextInput value={f.name} onChangeText={(v) => { setNameTouched(true); set({ name: v }); }} maxLength={80} placeholder="e.g. Morning meal"
            placeholderTextColor={colors.muted} className="rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm text-ink" />
        </View>

        <DateFields label={f.repeat === 'none' ? 'Date' : 'Starts on'} value={f.date} onChange={(d) => set({ date: d })}
          min={isEdit && activity!.date < todayInputValue() ? activity!.date : todayInputValue()} />

        <View className="flex-row gap-3">
          <View className="flex-1"><Text className={label}>Time</Text><CustomDropdown value={f.time} placeholder="Select time" options={times} onChange={(v) => set({ time: v })} /></View>
          <View className="flex-1"><Text className={label}>Reminder</Text><CustomDropdown value={f.reminder} searchable={false} placeholder="Reminder" options={REMINDER_OPTIONS.map((o) => ({ ...o }))} onChange={(v) => set({ reminder: v })} /></View>
        </View>

        <View>
          <Text className={label}>Repeat</Text>
          <CustomDropdown value={f.repeat} searchable={false} placeholder="Select repeat" options={REPEAT_OPTIONS.map((o) => ({ ...o }))} onChange={(v) => set({ repeat: v })} />
        </View>

        {f.repeat === 'custom' && (
          <View>
            <Text className={label}>On these days</Text>
            <View className="flex-row gap-1.5">
              {WEEKDAY_LABELS.map((d, i) => {
                const on = f.daysOfWeek.includes(i);
                return (
                  <Pressable key={d} onPress={() => toggleDay(i)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={d}
                    className={cn('flex-1 items-center py-2 rounded-xl border', on ? 'bg-primary border-primary' : 'bg-white border-line')}>
                    <Text className={cn('text-[12px] font-bold', on ? 'text-white' : 'text-ink')}>{d}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {f.repeat !== 'none' && (
          <DateFields label="Repeat until (optional)" value={f.repeatUntil} onChange={(d) => set({ repeatUntil: d })} min={f.date || undefined} hint="Leave empty to repeat with no end date." />
        )}

        <View>
          <Text className={label}>Notes (optional)</Text>
          <TextInput value={f.notes} onChangeText={(v) => set({ notes: v })} maxLength={500} multiline placeholder="Portion size, dosage, anything to remember…"
            placeholderTextColor={colors.muted} className="rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm text-ink min-h-[70px]" style={{ textAlignVertical: 'top' }} />
        </View>
      </View>
    </BottomSheet>
  );
}
