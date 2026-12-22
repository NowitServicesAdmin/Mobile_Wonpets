import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../theme';
import { Button, Card, Field, T } from '../../ui';
import { toast } from '../../WonPetsAlert';
import { errorMessage } from '../../../services/api';
import { doctorService } from '../../../services/doctor.service';
import type { MedicalRecordView } from '../../../services/doctor.mappers';
import { plainText } from '../../../utils/consultation';

type Form = { diagnosis: string; symptoms: string; notes: string; treatment: string };
const fromRecord = (r: MedicalRecordView | null): Form => ({
  diagnosis: r?.diagnosis ?? '', symptoms: r?.symptoms ?? '', notes: plainText(r?.notes ?? ''), treatment: r?.treatment ?? '',
});
const multi = (h: number) => ({ multiline: true, style: { minHeight: h, textAlignVertical: 'top' as const } });

/** Web "Examination" tab: diagnosis, symptoms, examination notes and treatment plan. */
export default function ExaminationTab({ appointmentId, record, visitType, editable, onSaved, onDirty }: {
  appointmentId: string; record: MedicalRecordView | null; visitType: string; editable: boolean;
  onSaved: () => void; onDirty: (dirty: boolean) => void;
}) {
  const [f, setF] = useState<Form>(() => fromRecord(record));
  const [base, setBase] = useState<Form>(() => fromRecord(record));
  const [saving, setSaving] = useState<'draft' | 'update' | null>(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(base);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));

  // take in server changes, but never overwrite what the doctor is still typing
  const serverKey = JSON.stringify(fromRecord(record));
  useEffect(() => {
    const next: Form = JSON.parse(serverKey);
    if (!dirty) setF(next);
    setBase(next);
  }, [serverKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);

  const save = async (kind: 'draft' | 'update') => {
    if (kind === 'update' && !f.diagnosis.trim()) return toast.error('Please enter a diagnosis.');
    setSaving(kind);
    try {
      await doctorService.saveRecord(record?.id, {
        appointmentId,
        diagnosis: f.diagnosis.trim(), symptoms: f.symptoms.trim(), treatment: f.treatment.trim(),
        visitType: record?.visitType || visitType,
        // only send notes that were edited, so web formatting is kept otherwise
        ...(f.notes !== base.notes ? { notes: f.notes } : {}),
      });
      setBase(f);
      toast.success(kind === 'draft' ? 'Draft saved' : 'Examination updated');
      onSaved();
    } catch (e) { toast.error(errorMessage(e)); } finally { setSaving(null); }
  };

  const head = (icon: keyof typeof Ionicons.glyphMap, color: string, title: string) => (
    <View className="flex-row items-center gap-2"><Ionicons name={icon} size={18} color={color} /><Text className={T.h3}>{title}</Text></View>
  );

  return (
    <View className="gap-3.5">
      <Card className="gap-2.5">{head('medkit-outline', colors.primary, 'Diagnosis *')}
        <Field editable={editable} value={f.diagnosis} onChangeText={(t) => set({ diagnosis: t })} placeholder="Enter diagnosis..." />
      </Card>
      <Card className="gap-2.5">{head('pulse-outline', colors.blue, 'Symptoms')}
        <Field editable={editable} value={f.symptoms} onChangeText={(t) => set({ symptoms: t })} placeholder="Enter symptoms..." {...multi(70)} />
      </Card>
      <Card className="gap-2.5">{head('clipboard-outline', colors.purple, 'Examination Notes')}
        <Field editable={editable} value={f.notes} onChangeText={(t) => set({ notes: t })} placeholder="Enter examination notes..." {...multi(110)} />
      </Card>
      <Card className="gap-2.5">{head('list-outline', colors.green, 'Treatment Plan')}
        <Field editable={editable} value={f.treatment} onChangeText={(t) => set({ treatment: t })} placeholder="Enter treatment plan..." {...multi(90)} />
      </Card>
      {editable && (
        <View className="flex-row gap-2.5">
          <Button title={saving === 'draft' ? 'Saving…' : 'Save as Draft'} variant="neutral" className="flex-1" disabled={!!saving || !dirty} onPress={() => save('draft')} />
          <Button title={saving === 'update' ? 'Saving…' : 'Update'} className="flex-1" disabled={!!saving || !dirty || !f.diagnosis.trim()} onPress={() => save('update')} />
        </View>
      )}
    </View>
  );
}
