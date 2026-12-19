import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Field, cn } from '../ui';
import BottomSheet from '../common/BottomSheet';
import DateFields from '../DateFields';
import { toast } from '../WonPetsAlert';
import { errorMessage } from '../../services/api';
import { VaccinationInput, doctorService } from '../../services/doctor.service';
import type { VaccinationView } from '../../services/doctor.mappers';
import { todayInputValue, vaccinationFormError } from '../../utils/petAge';

const STATUSES: VaccinationInput['status'][] = ['Completed', 'Pending'];
const blank = (petId: string): VaccinationInput => ({ petId, vaccineName: '', doseNumber: '1', vaccinationDate: '', nextDueDate: '', status: 'Completed' });

/** Add / edit a vaccination for a patient (web VaccinationModal): vaccine name, dose number, status, vaccination date and next due date. */
export default function VaccinationSheet({ visible, onClose, onSaved, petId, vaccination }: {
  visible: boolean; onClose: () => void; onSaved: () => void; petId: string; vaccination?: VaccinationView | null;
}) {
  const isEdit = !!vaccination;
  const [f, setF] = useState<VaccinationInput>(blank(petId));
  const [orig, setOrig] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const next = vaccination
      ? { petId, vaccineName: vaccination.name, doseNumber: String(vaccination.doseNumber || 1), vaccinationDate: vaccination.date || '', nextDueDate: vaccination.nextDue || '', status: (vaccination.status === 'Pending' ? 'Pending' : 'Completed') as VaccinationInput['status'] }
      : blank(petId);
    setF(next);
    setOrig(JSON.stringify(next));
  }, [visible, vaccination, petId]);

  const set = (p: Partial<VaccinationInput>) => setF((x) => ({ ...x, ...p }));
  const err = vaccinationFormError(f);
  const canSave = !err && (!isEdit || JSON.stringify(f) !== orig);

  const save = async () => {
    if (err) return toast.error(err);
    setSaving(true);
    try {
      await doctorService.saveVaccination(f, vaccination?.id);
      toast.success(isEdit ? 'Vaccination updated successfully.' : 'Vaccination added successfully.');
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, 'Operation failed.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={isEdit ? 'Edit vaccination' : 'Add vaccination'} subtitle="Recorded on the pet's health record and shown to the owner."
      footer={<Button title={saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add vaccination'} disabled={saving || !canSave} onPress={save} />}>
      <Field label="Vaccine name *" value={f.vaccineName} onChangeText={(v) => set({ vaccineName: v })} placeholder="Enter vaccine name" />
      <View className="flex-row gap-3">
        <Field className="flex-1" label="Dose number" value={f.doseNumber} onChangeText={(v) => set({ doseNumber: v.replace(/\D/g, '') })} keyboardType="number-pad" placeholder="1" />
        <View className="flex-1">
          <Text className="text-xs font-bold text-ink mb-1.5">Status</Text>
          <View className="flex-row gap-1.5">
            {STATUSES.map((s) => (
              <Pressable key={s} onPress={() => set({ status: s })} accessibilityRole="button" accessibilityState={{ selected: f.status === s }}
                className={cn('flex-1 h-[46px] rounded-xl items-center justify-center border-[1.5px]', f.status === s ? (s === 'Completed' ? 'bg-green-600 border-green-600' : 'bg-amber-500 border-amber-500') : 'bg-white border-line')}>
                <Text className={cn('text-[12px] font-bold', f.status === s ? 'text-white' : 'text-muted')}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <DateFields label="Vaccination date *" value={f.vaccinationDate} max={f.status === 'Completed' ? todayInputValue() : undefined} onChange={(d) => set({ vaccinationDate: d })} />
      <DateFields label="Next due date (optional)" value={f.nextDueDate} min={f.vaccinationDate || undefined} onChange={(d) => set({ nextDueDate: d })} />
      {!!err && f.vaccineName.length > 0 && <Text className="text-xs text-red">{err}</Text>}
    </BottomSheet>
  );
}
