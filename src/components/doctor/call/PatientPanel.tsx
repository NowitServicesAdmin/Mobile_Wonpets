import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { toast } from '../../WonPetsAlert';
import { errorMessage } from '../../../services/api';
import { callPanelApi } from '../../../services/callPanel.service';

type Tab = 'history' | 'prescription' | 'record';
const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: 'history', label: 'History', icon: 'time-outline' },
  { key: 'prescription', label: 'Add Medicine', icon: 'medkit-outline' },
  { key: 'record', label: 'Record', icon: 'document-text-outline' },
];
const VISIT_TYPES = ['General', 'Vaccination', 'Surgery', 'Follow-up', 'Emergency']; // TODO: load from your visit-types API

type Med = { id: string; name: string; dosage: string; frequency: string; duration: string; startDate: string; reminderTimes: string[] };
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const blankForm = { name: '', dosage: '', frequency: '', duration: '', startDate: '', reminders: '' };
const blankRecord = { symptoms: '', treatment: '', notes: '', visitType: 'General' };
const inp = 'mt-1 bg-orange-50/40 border border-orange-200 rounded-xl px-3 py-2 text-[13px] text-slate-800';
const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString('en-GB') : '—');

// Date helpers: always YYYY-MM-DD in local time (no UTC shift), which is what the backend expects.
const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

// Medicine needs name, frequency and duration before it can be added (backend schema requires frequency + duration).
const medFormValid = (f: typeof blankForm) => !!(f.name.trim() && f.frequency.trim() && f.duration.trim());

function Req() {
  return <Text className="text-red-500"> *</Text>;
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <View>
      <Text className="text-[11px] font-semibold text-slate-600">{label}{required && <Req />}</Text>
      {children}
    </View>
  );
}

function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <Pressable onPress={() => setShow(true)} className={`${inp} flex-row items-center justify-between`}>
        <Text className={`text-[13px] ${value ? 'text-slate-800' : 'text-slate-400'}`}>
          {value ? fromISO(value).toLocaleDateString('en-GB') : 'Select date'}
        </Text>
        <Ionicons name="calendar-outline" size={16} color="#94A3B8" />
      </Pressable>
      {show && (
        <DateTimePicker
          value={value ? fromISO(value) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(e, d) => {
            if (Platform.OS === 'android') setShow(false);
            if (e.type === 'set' && d) onChange(toISO(d));
            if (e.type === 'dismissed') setShow(false);
          }}
        />
      )}
      {show && Platform.OS === 'ios' && (
        <Pressable onPress={() => setShow(false)} className="self-end mt-1 px-3 py-1 rounded-full bg-orange-500">
          <Text className="text-white text-[11px] font-semibold">Done</Text>
        </Pressable>
      )}
    </>
  );
}

export default function PatientPanel({ appointment, appointmentId, onClose }: { appointment: any; appointmentId: string; onClose: () => void }) {
  const petId: string | undefined = appointment?.petId?._id ?? appointment?.petId;
  const [tab, setTab] = useState<Tab>('history');

  // shared by the Add Medicine and Record tabs
  const [diagnosis, setDiagnosis] = useState('');

  // ---- history
  const [history, setHistory] = useState<any[]>([]);
  const [hLoading, setHLoading] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!petId) return;
    setHLoading(true);
    callPanelApi.history(petId)
      .then((d) => { if (d?.success) { setHistory(d.records ?? []); setOpen(d.records?.[0]?._id ?? null); } })
      .catch(() => toast.error('Failed to load patient history.'))
      .finally(() => setHLoading(false));
  }, [petId]);

  // ---- prescription
  const [notes, setNotes] = useState('');
  const [meds, setMeds] = useState<Med[]>([]);
  const [form, setForm] = useState(blankForm);
  const [rxId, setRxId] = useState<string | null>(null);
  const [rxSnap, setRxSnap] = useState({ diagnosis: '', notes: '', meds: [] as Med[] });
  const [rxSave, setRxSave] = useState<'idle' | 'saving' | 'saved'>('idle');

  useEffect(() => {
    callPanelApi.getPrescription(appointmentId).then((d) => {
      if (!d?.success || !d.prescription) return;
      const p = d.prescription;
      const loaded: Med[] = (p.medicines ?? []).map((m: any) => ({
        id: uid(), name: m.name ?? '', dosage: m.dosage ?? '', frequency: m.frequency ?? '', duration: m.duration ?? '',
        startDate: m.startDate ? String(m.startDate).slice(0, 10) : '', reminderTimes: Array.isArray(m.reminderTimes) ? m.reminderTimes : [],
      }));
      setRxId(p._id); setDiagnosis(p.diagnosis ?? ''); setNotes(p.instructions ?? ''); setMeds(loaded);
      setRxSnap({ diagnosis: p.diagnosis ?? '', notes: p.instructions ?? '', meds: loaded });
    }).catch(() => setRxId(null)); // none yet = expected
  }, [appointmentId]);

  const rxDirty = JSON.stringify({ diagnosis, notes, meds }) !== JSON.stringify(rxSnap);
  const setF = (k: keyof typeof blankForm) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const addMed = () => {
    if (!medFormValid(form)) return toast.error('Medicine name, frequency and duration are required.');
    setMeds((m) => [...m, {
      id: uid(), name: form.name.trim(), dosage: form.dosage, frequency: form.frequency.trim(), duration: form.duration.trim(), startDate: form.startDate,
      reminderTimes: form.reminders.split(',').map((t) => t.trim()).filter(Boolean),
    }]);
    setForm(blankForm);
  };
  const saveRx = async () => {
    if (!diagnosis.trim()) return toast.error('Diagnosis is required before saving.');
    if (!meds.length) return toast.error('Add at least one medicine before saving.');
    const payload = {
      appointmentId, diagnosis, instructions: notes,
      medicines: meds.map(({ name, dosage, frequency, duration, startDate, reminderTimes }) => ({ name, dosage, frequency, duration, startDate: startDate || null, reminderTimes })),
    };
    try {
      setRxSave('saving');
      if (rxId) await callPanelApi.updatePrescription(rxId, payload);
      else { const d = await callPanelApi.createPrescription(payload); if (d?.prescription?._id) setRxId(d.prescription._id); }
      setRxSnap({ diagnosis, notes, meds }); setRxSave('saved'); toast.success('Prescription saved');
      setTimeout(() => setRxSave('idle'), 2200);
    } catch (e) { setRxSave('idle'); toast.error(errorMessage(e)); }
  };

  // ---- medical record (diagnosis is the shared one above)
  const [rec, setRec] = useState(blankRecord);
  const [recId, setRecId] = useState<string | null>(null);
  const [recSnap, setRecSnap] = useState({ ...blankRecord, diagnosis: '' });
  const [recSave, setRecSave] = useState<'idle' | 'saving' | 'saved'>('idle');
  useEffect(() => {
    callPanelApi.getRecord(appointmentId).then((d) => {
      if (!d?.success || !d.medicalRecord) return;
      const r = d.medicalRecord;
      const loaded = { symptoms: r.symptoms ?? '', treatment: r.treatment ?? '', notes: r.notes ?? '', visitType: r.visitType ?? 'General' };
      setRecId(r._id); setRec(loaded); setRecSnap({ ...loaded, diagnosis: r.diagnosis ?? '' });
      setDiagnosis((cur) => cur || r.diagnosis || '');
    }).catch(() => setRecId(null));
  }, [appointmentId]);
  const recDirty = JSON.stringify({ ...rec, diagnosis }) !== JSON.stringify(recSnap);
  const saveRec = async () => {
    if (!diagnosis.trim()) return toast.error('Diagnosis is required before saving.');
    const payload = { appointmentId, ...rec, diagnosis };
    try {
      setRecSave('saving');
      if (recId) await callPanelApi.updateRecord(recId, payload);
      else { const d = await callPanelApi.createRecord(payload); if (d?.record?._id) setRecId(d.record._id); }
      setRecSnap({ ...rec, diagnosis }); setRecSave('saved'); toast.success('Medical record saved');
      setTimeout(() => setRecSave('idle'), 2200);
    } catch (e) { setRecSave('idle'); toast.error(errorMessage(e)); }
  };

  const footer = tab === 'prescription'
    ? { dirty: rxDirty, state: rxSave, onSave: saveRx, editing: !!rxId, ready: meds.length ? `${meds.length} medicine${meds.length > 1 ? 's' : ''} ready to save` : 'Notes ready to save', idle: rxId ? 'No changes to save' : 'Add a diagnosis and at least one medicine to save' }
    : tab === 'record'
      ? { dirty: recDirty, state: recSave, onSave: saveRec, editing: !!recId, ready: 'Medical record ready to save', idle: recId ? 'No changes to save' : 'Add a diagnosis to save the medical record' }
      : null;

  const medOk = medFormValid(form);

  return (
    <View className="flex-1 bg-[#FFF9F4] rounded-t-3xl overflow-hidden">
      <View className="flex-row items-center justify-between px-4 py-3 bg-orange-200">
        <View className="flex-1 pr-2">
          <Text className="text-[14px] font-bold text-slate-900" numberOfLines={1}>{appointment?.pet ?? 'Patient'}</Text>
          <Text className="text-[11px] text-slate-600" numberOfLines={1}>
            {appointment?.owner ? `${appointment.owner} · ` : ''}{appointment?.breed ? `${appointment.breed} · ` : ''}{appointment?.age ?? ''}
          </Text>
        </View>
        <Pressable onPress={onClose} accessibilityLabel="Close patient panel" className="w-8 h-8 rounded-full bg-white/80 items-center justify-center">
          <Ionicons name="chevron-down" size={18} color="#334155" />
        </Pressable>
      </View>

      <View className="flex-row gap-1.5 p-1.5 m-2 rounded-2xl bg-orange-50">
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2 ${on ? 'bg-white' : ''}`}>
              <Ionicons name={t.icon} size={14} color={on ? '#EA580C' : '#64748B'} />
              <Text className={`text-[12px] font-semibold ${on ? 'text-orange-600' : 'text-slate-500'}`}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="px-3 pb-4 gap-3">
        {tab === 'history' && (hLoading ? <ActivityIndicator color="#F97316" className="mt-8" /> :
          !history.length ? <Text className="text-center text-xs text-slate-500 mt-8">No history yet. Past appointments for this patient will appear here.</Text> :
          history.map((r) => {
            const isOpen = open === r._id;
            return (
              <View key={r._id} className="bg-white rounded-2xl border border-orange-200 overflow-hidden">
                <Pressable onPress={() => setOpen(isOpen ? null : r._id)} className="flex-row items-start justify-between gap-2 p-4">
                  <View className="flex-1">
                    <Text className="text-[14px] font-bold text-slate-900">{r.diagnosis || 'General Checkup'}</Text>
                    <Text className="text-[11px] text-slate-500 mt-0.5">Seen by {r.doctorId?.name ?? '—'}</Text>
                  </View>
                  <View className="items-end gap-1">
                    <View className="bg-orange-50 border border-orange-100 rounded-full px-2.5 py-0.5"><Text className="text-[11px] font-semibold text-orange-600">{fmt(r.visitDate)}</Text></View>
                    <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={14} color="#94A3B8" />
                  </View>
                </Pressable>
                {isOpen && (
                  <View className="px-4 pb-4 pt-3 gap-2 border-t border-orange-50">
                    {([['Symptoms', r.symptoms], ['Treatment', r.treatment], ['Doctor Notes', r.notes]] as const).map(([k, v]) => (
                      <View key={k}><Text className="text-[11px] font-semibold text-slate-700">{k}</Text><Text className="text-[12px] text-slate-600 mt-0.5">{v || '—'}</Text></View>
                    ))}
                    <View>
                      <Text className="text-[11px] font-semibold text-slate-700 mb-1">Prescription</Text>
                      <View className="bg-orange-50/40 border border-orange-100 rounded-xl px-3 py-2"><Text className="text-[12px] text-slate-700">{r.prescription || '—'}</Text></View>
                    </View>
                    {!!r.followUpDate && <Text className="text-[11px] text-slate-500">Follow up: {fmt(r.followUpDate)}</Text>}
                  </View>
                )}
              </View>
            );
          }))}

        {tab === 'prescription' && (
          <>
            <View className="bg-white rounded-2xl border border-orange-200 p-4">
              <Text className="text-[13px] font-bold text-slate-900">Diagnosis<Req /></Text>
              <TextInput className={inp} placeholder="e.g. Mild gastritis" value={diagnosis} onChangeText={setDiagnosis} />
              <Text className="text-[10px] text-slate-400 mt-1">Required. Also used for the medical record.</Text>
            </View>
            <View className="bg-white rounded-2xl border border-orange-200 p-4">
              <Text className="text-[13px] font-bold text-slate-900">Notes</Text>
              <TextInput className={`${inp} min-h-[80px]`} multiline textAlignVertical="top" placeholder="Consultation notes, advice, or follow-up instructions..." value={notes} onChangeText={setNotes} />
            </View>
            <View className="bg-white rounded-2xl border border-orange-200 p-4 gap-2">
              <Text className="text-[13px] font-bold text-slate-900">Prescribed Medicines</Text>
              {!meds.length ? <Text className="text-xs text-slate-500 text-center py-3">No medicines added yet. Use the form below.</Text> :
                meds.map((m) => (
                  <View key={m.id} className="flex-row items-center justify-between rounded-xl bg-orange-50/60 border border-orange-100 px-3 py-2.5">
                    <View className="flex-1 pr-2">
                      <Text className="text-[13px] font-semibold text-slate-900" numberOfLines={1}>{m.name}{m.dosage ? ` · ${m.dosage}` : ''}</Text>
                      <Text className="text-[11px] text-slate-500">{[m.frequency, m.duration].filter(Boolean).join(' · ') || '—'}</Text>
                    </View>
                    <Pressable onPress={() => setMeds((x) => x.filter((y) => y.id !== m.id))} accessibilityLabel="Remove medicine"><Ionicons name="trash-outline" size={17} color="#F87171" /></Pressable>
                  </View>
                ))}
            </View>
            <View className="bg-white rounded-2xl border border-orange-200 p-4 gap-2">
              <Text className="text-[13px] font-bold text-slate-900">Add Medicine</Text>
              <Field label="Medicine name" required><TextInput className={inp} placeholder="e.g. Amoxicillin" value={form.name} onChangeText={setF('name')} /></Field>
              <View className="flex-row gap-2">
                <View className="flex-1"><Field label="Dosage"><TextInput className={inp} placeholder="250mg" value={form.dosage} onChangeText={setF('dosage')} /></Field></View>
                <View className="flex-1"><Field label="Frequency" required><TextInput className={inp} placeholder="2x/day" value={form.frequency} onChangeText={setF('frequency')} /></Field></View>
              </View>
              <View className="flex-row gap-2">
                <View className="flex-1"><Field label="Duration" required><TextInput className={inp} placeholder="5 days" value={form.duration} onChangeText={setF('duration')} /></Field></View>
                <View className="flex-1"><Field label="Start date"><DateField value={form.startDate} onChange={setF('startDate')} /></Field></View>
              </View>
              <Field label="Reminder times"><TextInput className={inp} autoCapitalize="none" placeholder="08:00, 20:00" value={form.reminders} onChangeText={setF('reminders')} /></Field>
              <Pressable onPress={addMed} disabled={!medOk} className={`mt-1 flex-row items-center justify-center gap-1.5 rounded-xl py-3 ${medOk ? 'bg-orange-500' : 'bg-orange-200'}`}>
                <Ionicons name="add" size={16} color="#fff" /><Text className="text-white font-semibold text-[13px]">Add Medicine</Text>
              </Pressable>
            </View>
          </>
        )}

        {tab === 'record' && (
          <>
            <View className="bg-white rounded-2xl border border-orange-200 p-4">
              <Text className="text-[13px] font-bold text-slate-900 mb-2">Visit Type</Text>
              <View className="flex-row flex-wrap gap-2">
                {VISIT_TYPES.map((v) => (
                  <Pressable key={v} onPress={() => setRec((r) => ({ ...r, visitType: v }))} className={`px-3 py-1.5 rounded-full border ${rec.visitType === v ? 'bg-orange-500 border-orange-500' : 'bg-white border-orange-200'}`}>
                    <Text className={`text-[12px] font-semibold ${rec.visitType === v ? 'text-white' : 'text-slate-700'}`}>{v}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View className="bg-white rounded-2xl border border-orange-200 p-4 gap-3">
              <Field label="Diagnosis" required><TextInput className={inp} placeholder="e.g. Mild gastritis" value={diagnosis} onChangeText={setDiagnosis} /></Field>
              <Field label="Symptoms"><TextInput className={`${inp} min-h-[70px]`} multiline textAlignVertical="top" placeholder="Describe the symptoms observed..." value={rec.symptoms} onChangeText={(v) => setRec((r) => ({ ...r, symptoms: v }))} /></Field>
              <Field label="Treatment"><TextInput className={`${inp} min-h-[70px]`} multiline textAlignVertical="top" placeholder="Treatment given during this visit..." value={rec.treatment} onChangeText={(v) => setRec((r) => ({ ...r, treatment: v }))} /></Field>
            </View>
            <View className="rounded-2xl border border-dashed border-orange-200 bg-orange-50/40 p-3">
              <Text className="text-[11px] text-slate-500 text-center">The AI note is generated from the call transcript once the consultation ends. You can review and save it then.</Text>
            </View>
          </>
        )}
      </ScrollView>

      {footer && (
        <View className="border-t border-orange-100 bg-white px-4 py-3 flex-row items-center justify-between gap-3">
          {!footer.dirty && footer.state === 'idle'
            ? <Text className="flex-1 text-center text-[11px] text-slate-400">{footer.idle}</Text>
            : <>
                <Text className="flex-1 text-[11px] text-slate-500" numberOfLines={1}>{footer.ready}</Text>
                <Pressable onPress={footer.onSave} disabled={footer.state === 'saving'} className={`rounded-2xl px-5 py-2.5 ${footer.state === 'saved' ? 'bg-emerald-500' : 'bg-orange-500'} ${footer.state === 'saving' ? 'opacity-60' : ''}`}>
                  <Text className="text-white font-semibold text-[13px]">
                    {footer.state === 'saved' ? '✓ Saved' : footer.state === 'saving' ? 'Saving…' : footer.editing ? 'Save Changes' : 'Save'}
                  </Text>
                </Pressable>
              </>}
        </View>
      )}
    </View>
  );
}