import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { AppModal } from '../../AppFrame';
import { Ionicons } from '@expo/vector-icons';
import { toast } from '../../WonPetsAlert';
import { errorMessage } from '../../../services/api';
import { doctorService } from '../../../services/doctor.service';
import type { Medicine, Prescription } from './PrescriptionCard';

import useFormDirty from '../../../hooks/useFormDirty';
const blankMed = (): Medicine => ({ name: '', dosage: '', frequency: '', duration: '', notes: '', startDate: '', reminderTimes: [] });
const input = 'bg-white border border-orange-200 rounded-xl px-3 py-2.5 text-[14px] text-slate-900';
const toIso = (d?: string) => (d ? d.substring(0, 10) : '');

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <View className="gap-1.5">
    <Text className="text-[13px] font-medium text-slate-700">{label}</Text>
    {children}
    {!!hint && <Text className="text-[11px] text-gray-400">{hint}</Text>}
  </View>
);

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="bg-white border border-orange-100 rounded-xl p-3.5 gap-3">
    <Text className="font-bold text-slate-800">{title}</Text>
    {children}
  </View>
);

type Appt = { id: string; pet: string; owner?: string; breed?: string; time?: string };

export default function PrescriptionFormSheet({ visible, onClose, onSaved, initial, appointment, appointments = [] }: {
  visible: boolean; onClose: () => void; onSaved?: () => void;
  initial?: Prescription | null;
  /** Locked appointment (video call). */
  appointment?: Appt | null;
  /** Picker list (Prescriptions screen). */
  appointments?: Appt[];
}) {
  const [appointmentId, setAppointmentId] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [instructions, setInstructions] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [status, setStatus] = useState<'Completed' | 'Follow Up'>('Completed');
  const [meds, setMeds] = useState<Medicine[]>([blankMed()]);
  const [saving, setSaving] = useState(false);

  // reset / prefill whenever the sheet opens
  useEffect(() => {
    if (!visible) return;
    setAppointmentId(initial?.appointmentId ?? appointment?.id ?? '');
    setDiagnosis(initial?.diagnosis ?? '');
    setSymptoms(initial?.symptoms ?? '');
    setInstructions(initial?.instructions ?? '');
    setFollowUpDate(toIso(initial?.followUpDate));
    setStatus((initial?.status as any) === 'Follow Up' ? 'Follow Up' : 'Completed');
    setMeds(initial?.medicines?.length ? initial.medicines.map((m) => ({ ...m })) : [blankMed()]);
  }, [visible, initial, appointment?.id]);

  const setMed = (i: number, patch: Partial<Medicine>) => setMeds((all) => all.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const selected = appointment ?? appointments.find((a) => a.id === appointmentId);
  // New: appointment + diagnosis + a medicine. Update: the same AND something changed.
  const dirty = useFormDirty({ appointmentId, diagnosis, symptoms, instructions, followUpDate, status, meds }, `${visible}|${initial?._id ?? 'new'}`);
  const canSave = !!appointmentId && !!diagnosis.trim() && meds.some((m) => m.name.trim()) && (!initial || dirty);

  const submit = async () => {
    if (!appointmentId) return toast.error('Select an appointment');
    if (!diagnosis.trim()) return toast.error('Enter a diagnosis');
    const medicines = meds
      .filter((m) => m.name.trim())
      .map((m) => ({
        name: m.name,
        dosage: m.dosage ?? '',
        frequency: m.frequency ?? '',
        duration: m.duration ?? '',
        notes: m.notes ?? '',
        startDate: m.startDate ?? '',
        reminderTimes: m.reminderTimes ?? [],
      }));
    if (!medicines.length) return toast.error('Add at least one medicine');
    if (followUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) return toast.error('Follow-up date must be YYYY-MM-DD');
    const body = { appointmentId, diagnosis, symptoms, instructions, followUpDate: followUpDate || undefined, status, medicines };
    try {
      setSaving(true);
      if (initial) await doctorService.updatePrescription(initial._id, body);
      else await doctorService.createPrescription(body);
      toast.success(initial ? 'Prescription updated' : 'Prescription saved');
      onSaved?.();
      onClose();
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setSaving(false); }
  };

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/40">
        <View className="bg-[#FFF9F4] rounded-t-3xl max-h-[92%]">
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-orange-200">
            <View>
              <Text className="text-base font-bold text-slate-900">{initial ? 'Edit Prescription' : 'Create Prescription'}</Text>
              <Text className="text-xs text-gray-500">Fill prescription details</Text>
            </View>
            <Pressable onPress={onClose} accessibilityLabel="Close" className="w-9 h-9 rounded-lg bg-white border border-orange-200 items-center justify-center">
              <Ionicons name="close" size={20} color="#475569" />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 gap-3.5 pb-6">
            {!!selected && (
              <View className="bg-orange-500 rounded-xl p-3.5">
                <Text className="text-white text-lg font-bold">{selected.pet}</Text>
                {!!selected.breed && <Text className="text-orange-100">{selected.breed}</Text>}
                <Text className="text-orange-100 mt-1.5">{selected.owner}{selected.time ? ` · ${selected.time}` : ''}</Text>
              </View>
            )}

            {!appointment && (
              <Card title="Appointment">
                {appointments.length === 0 ? (
                  <Text className="text-[13px] text-gray-500">No appointments available.</Text>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                    {appointments.map((a) => {
                      const on = a.id === appointmentId;
                      return (
                        <Pressable key={a.id} onPress={() => setAppointmentId(a.id)} className={`px-3 py-2 rounded-xl border ${on ? 'bg-primary border-primary' : 'bg-white border-orange-200'}`}>
                          <Text className={`text-[13px] font-semibold ${on ? 'text-white' : 'text-slate-700'}`}>{a.pet} • {a.owner}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}
              </Card>
            )}

            <Card title="Diagnosis & Symptoms">
              <Field label="Diagnosis"><TextInput className={input} placeholder="Diagnosis" value={diagnosis} onChangeText={setDiagnosis} /></Field>
              <Field label="Symptoms">
                <TextInput className={`${input} min-h-[90px]`} multiline textAlignVertical="top" placeholder="Enter symptoms..." value={symptoms} onChangeText={setSymptoms} />
              </Field>
            </Card>

            <Card title={`Medicines (${meds.length})`}>
              {meds.map((m, i) => (
                <View key={i} className="border border-orange-100 rounded-lg p-3 bg-orange-50/40 gap-2.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-semibold text-slate-700">Medicine {i + 1}</Text>
                    {meds.length > 1 && (
                      <Pressable onPress={() => setMeds((all) => all.filter((_, j) => j !== i))} accessibilityLabel="Remove medicine" className="w-8 h-8 rounded-lg bg-red-50 items-center justify-center">
                        <Ionicons name="trash-outline" size={16} color="#EF4444" />
                      </Pressable>
                    )}
                  </View>
                  <Field label="Medicine Name"><TextInput className={input} placeholder="Medicine Name" value={m.name} onChangeText={(v) => setMed(i, { name: v })} /></Field>
                  <View className="flex-row gap-2">
                    <View className="flex-1"><Field label="Dosage"><TextInput className={input} placeholder="1 Tablet" value={m.dosage} onChangeText={(v) => setMed(i, { dosage: v })} /></Field></View>
                    <View className="flex-1"><Field label="Frequency"><TextInput className={input} placeholder="Twice Daily" value={m.frequency} onChangeText={(v) => setMed(i, { frequency: v })} /></Field></View>
                  </View>
                  <Field label="Duration"><TextInput className={input} placeholder="7 Days" value={m.duration} onChangeText={(v) => setMed(i, { duration: v })} /></Field>
                  <Field label="Reminder Start Date" hint="YYYY-MM-DD. Leave empty to start from the prescription date.">
                    <TextInput className={input} placeholder="2026-11-28" value={m.startDate ?? ''} onChangeText={(v) => setMed(i, { startDate: v })} />
                  </Field>
                  <Field label="Reminder Times" hint="24-hour time, comma separated. Example: 08:00, 20:00">
                    <TextInput
                      className={input} placeholder="08:00, 20:00" autoCapitalize="none"
                      defaultValue={(m.reminderTimes ?? []).join(', ')}
                      onEndEditing={(e) => setMed(i, { reminderTimes: e.nativeEvent.text.split(',').map((t) => t.trim()).filter(Boolean) })}
                    />
                  </Field>
                  <Field label="Notes"><TextInput className={`${input} min-h-[64px]`} multiline textAlignVertical="top" placeholder="Medicine Instructions..." value={m.notes} onChangeText={(v) => setMed(i, { notes: v })} /></Field>
                </View>
              ))}
              <Pressable onPress={() => setMeds((all) => [...all, blankMed()])} className="py-2.5 rounded-xl bg-orange-100 items-center flex-row justify-center gap-1.5 active:opacity-80">
                <Ionicons name="add" size={16} color="#EA580C" /><Text className="font-bold text-orange-600">Add Medicine</Text>
              </Pressable>
            </Card>

            <Card title="Follow Up">
              <Field label="Follow Up Date" hint="YYYY-MM-DD">
                <TextInput className={input} placeholder="2026-12-05" value={followUpDate} onChangeText={setFollowUpDate} />
              </Field>
              <Field label="Status">
                <View className="flex-row gap-2">
                  {(['Completed', 'Follow Up'] as const).map((s) => (
                    <Pressable key={s} onPress={() => setStatus(s)} className={`flex-1 py-2.5 rounded-xl items-center border ${status === s ? 'bg-primary border-primary' : 'bg-white border-orange-200'}`}>
                      <Text className={`font-semibold text-[13px] ${status === s ? 'text-white' : 'text-slate-700'}`}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              </Field>
            </Card>

            <Card title="Instructions">
              <TextInput className={`${input} min-h-[110px]`} multiline textAlignVertical="top" value={instructions} onChangeText={setInstructions}
                placeholder="Feeding instructions, medication timing, precautions and additional advice..." />
            </Card>
          </ScrollView>

          <View className="flex-row gap-3 px-4 py-3 border-t border-orange-200">
            <Pressable onPress={onClose} className="flex-1 py-3 rounded-xl border border-orange-200 bg-white items-center active:opacity-80">
              <Text className="font-semibold text-slate-700">Cancel</Text>
            </Pressable>
            <Pressable onPress={submit} disabled={saving || !canSave} className={`flex-1 py-3 rounded-xl bg-primary items-center active:opacity-80 ${saving || !canSave ? 'opacity-60' : ''}`}>
              <Text className="font-bold text-white">{saving ? 'Saving…' : initial ? 'Update' : 'Save Prescription'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
}