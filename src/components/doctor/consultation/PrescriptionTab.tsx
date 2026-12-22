import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../theme';
import { Button, Card, Field, T } from '../../ui';
import DateFields from '../../DateFields';
import { toast } from '../../WonPetsAlert';
import { errorMessage } from '../../../services/api';
import { doctorService } from '../../../services/doctor.service';
import type { DoctorRx, RxMedicine } from '../../../services/doctor.mappers';

type Row = { key: number; name: string; dosage: string; frequency: string; duration: string; notes: string; startDate: string; times: string };
type Form = { meds: Row[]; instructions: string; followUp: string };

const blank = (key: number): Row => ({ key, name: '', dosage: '', frequency: '', duration: '', notes: '', startDate: '', times: '' });
const fromRx = (p: DoctorRx | null): Form => ({
  meds: p?.medicines.length
    ? p.medicines.map((m, i) => ({
      key: i, name: m.name, dosage: m.dosage, frequency: m.frequency, duration: m.duration, notes: m.notes ?? '',
      startDate: m.startDate ?? '', times: (m.reminderTimes ?? []).join(', '),
    }))
    : [blank(0)],
  instructions: p?.instructions ?? '',
  followUp: p?.followUpDate ?? '',
});
const parseTimes = (s: string) => s.split(',').map((t) => t.trim()).filter(Boolean);
const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;

/** Web "Prescription" tab: medicines with reminders. The diagnosis comes from the Examination tab. */
export default function PrescriptionTab({ appointmentId, rx, diagnosis, symptoms, editable, onSaved, onView }: {
  appointmentId: string; rx: DoctorRx | null; diagnosis: string; symptoms: string; editable: boolean;
  onSaved: () => void; onView: () => void;
}) {
  const [f, setF] = useState<Form>(() => fromRx(rx));
  const [base, setBase] = useState<Form>(() => fromRx(rx));
  const [saving, setSaving] = useState(false);
  const nextKey = useRef(1000);
  const dirty = JSON.stringify(f) !== JSON.stringify(base);
  const diag = diagnosis.trim() || rx?.diagnosis || '';

  const serverKey = JSON.stringify(fromRx(rx));
  useEffect(() => {
    const next: Form = JSON.parse(serverKey);
    if (!dirty) setF(next);
    setBase(next);
  }, [serverKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const setMed = (key: number, p: Partial<Row>) => setF((x) => ({ ...x, meds: x.meds.map((m) => (m.key === key ? { ...m, ...p } : m)) }));
  const add = () => setF((x) => ({ ...x, meds: [...x.meds, blank(nextKey.current++)] }));
  const remove = (key: number) => setF((x) => ({ ...x, meds: x.meds.filter((m) => m.key !== key) }));

  const save = async () => {
    const rows = f.meds.filter((m) => m.name.trim());
    if (!diag) return toast.error('Add a diagnosis in the Examination tab first.');
    if (!rows.length) return toast.error('Add at least one medicine.');
    if (rows.some((m) => !m.dosage.trim() || !m.frequency.trim() || !m.duration.trim())) return toast.error('Each medicine needs a dosage, frequency and duration.');
    if (rows.some((m) => parseTimes(m.times).some((t) => !TIME.test(t)))) return toast.error('Use 24-hour reminder times, e.g. 08:00, 20:00.');
    const medicines: RxMedicine[] = rows.map((m) => ({
      name: m.name.trim(), dosage: m.dosage.trim(), frequency: m.frequency.trim(), duration: m.duration.trim(), notes: m.notes.trim(),
      startDate: m.startDate, reminderTimes: parseTimes(m.times),
    }));
    setSaving(true);
    try {
      const body = { diagnosis: diag, symptoms: symptoms.trim(), instructions: f.instructions.trim(), followUpDate: f.followUp, medicines };
      if (rx) await doctorService.updatePrescription(rx.id, body);
      else await doctorService.createPrescription({ appointmentId, ...body });
      setBase(f);
      toast.success('Prescription saved');
      onSaved();
    } catch (e) { toast.error(errorMessage(e)); } finally { setSaving(false); }
  };

  return (
    <View className="gap-3.5">
      {editable && !diag && (
        <View className="bg-primary-soft rounded-2xl p-3.5"><Text className="text-[13px] text-primary font-semibold">Add a diagnosis in the Examination tab before saving the prescription.</Text></View>
      )}
      <View className="flex-row items-center justify-between">
        <Text className={T.h2}>Medicines</Text>
        <View className="flex-row gap-2">
          {!!rx && <Button title="View" variant="outline" className="py-2 px-4" onPress={onView} />}
          {editable && <Button title="Add Medicine" className="py-2 px-4" onPress={add} />}
        </View>
      </View>
      {!editable && !rx && <Text className={T.small}>No prescription was issued for this visit.</Text>}
      {(editable || !!rx) && f.meds.map((m, i) => (
        <Card key={m.key} className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-[14px] font-extrabold text-red">Medicine #{i + 1}</Text>
            {editable && f.meds.length > 1 && (
              <Pressable onPress={() => remove(m.key)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove medicine ${i + 1}`}>
                <Ionicons name="trash-outline" size={18} color={colors.red} />
              </Pressable>
            )}
          </View>
          <Field editable={editable} value={m.name} onChangeText={(t) => setMed(m.key, { name: t })} placeholder="Medicine Name" />
          <View className="flex-row gap-2.5">
            <Field editable={editable} className="flex-1" value={m.dosage} onChangeText={(t) => setMed(m.key, { dosage: t })} placeholder="Dosage" />
            <Field editable={editable} className="flex-1" value={m.frequency} onChangeText={(t) => setMed(m.key, { frequency: t })} placeholder="Frequency" />
          </View>
          <Field editable={editable} value={m.duration} onChangeText={(t) => setMed(m.key, { duration: t })} placeholder="Duration (e.g. 5 days)" />
          <View pointerEvents={editable ? 'auto' : 'none'}>
            <DateFields label="Reminder start date" value={m.startDate} onChange={(d) => setMed(m.key, { startDate: d })} />
          </View>
          <Field editable={editable} label="Reminder times" value={m.times} onChangeText={(t) => setMed(m.key, { times: t })} placeholder="08:00, 20:00"
            hint="Use 24-hour times. Reminder duration follows the Duration field." />
          <Field editable={editable} value={m.notes} onChangeText={(t) => setMed(m.key, { notes: t })} placeholder="Instructions" multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
        </Card>
      ))}
      {(editable || !!rx) && (
        <Card className="gap-3">
          <Field editable={editable} label="General instructions" value={f.instructions} onChangeText={(t) => setF((x) => ({ ...x, instructions: t }))} placeholder="Advice for the owner" multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
          <View pointerEvents={editable ? 'auto' : 'none'}>
            <DateFields label="Follow-up date (optional)" value={f.followUp} onChange={(d) => setF((x) => ({ ...x, followUp: d }))} />
          </View>
        </Card>
      )}
      {editable && <Button title={saving ? 'Saving…' : 'Save'} disabled={saving || !diag || (!!rx && !dirty)} onPress={save} />}
    </View>
  );
}
