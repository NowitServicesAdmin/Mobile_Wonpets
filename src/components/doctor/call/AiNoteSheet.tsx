import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { AppModal } from '../../AppFrame';
import { toast } from '../../WonPetsAlert';
import { errorMessage } from '../../../services/api';
import { callPanelApi } from '../../../services/callPanel.service';

const MAX_AUTO = 20;
const POLL_MS = 10000;
type Status = 'loading' | 'ready' | 'pending' | 'error';

export default function AiNoteSheet({ visible, appointmentId, petName, onClose }: { visible: boolean; appointmentId: string; petName?: string; onClose: () => void }) {
  const [status, setStatus] = useState<Status>('loading');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const tries = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const attempt = async () => {
    tries.current += 1;
    try {
      const d = await callPanelApi.generateAiNote(appointmentId);
      if (d?.success && d.aiNote) { setNote(d.aiNote); setStatus('ready'); return; }
      if (d?.transcriptReady) setStatus('pending');
      else if (tries.current < MAX_AUTO) { setStatus('loading'); timer.current = setTimeout(attempt, POLL_MS); }
      else setStatus('pending');
    } catch { setStatus('error'); }
  };

  useEffect(() => {
    if (!visible) return;
    tries.current = 0; setStatus('loading'); setNote('');
    attempt();
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [visible, appointmentId]);

  const again = () => { if (timer.current) clearTimeout(timer.current); tries.current = 0; setStatus('loading'); attempt(); };
  const close = () => { if (timer.current) clearTimeout(timer.current); onClose(); };
  const save = async () => {
    try { setSaving(true); await callPanelApi.saveNotes(appointmentId, { aiNote: note }); toast.success('AI note saved'); close(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setSaving(false); }
  };

  return (
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View className="flex-1 items-center justify-center bg-black/50 p-4">
        <View className="w-full bg-white rounded-3xl overflow-hidden">
          <View className="px-5 py-4 bg-orange-100 border-b border-orange-200">
            <Text className="text-lg font-bold text-slate-900">AI Note</Text>
            <Text className="text-xs text-slate-500 mt-0.5">{petName ? `Generated from the call with ${petName}'s owner` : 'Generated from the call transcript'}</Text>
          </View>

          <View className="p-5">
            {status === 'loading' && (
              <View className="items-center py-8">
                <ActivityIndicator color="#F97316" />
                <Text className="text-sm font-semibold text-slate-700 mt-3">Generating the AI note…</Text>
                <Text className="text-xs text-slate-500 mt-1 text-center">This reads the call transcript, which can take a minute.</Text>
              </View>
            )}
            {(status === 'pending' || status === 'error') && (
              <View className="items-center py-6">
                <Text className="text-sm font-semibold text-slate-700">{status === 'pending' ? 'Not ready yet' : 'Something went wrong'}</Text>
                <Text className="text-xs text-slate-500 mt-1 text-center">
                  {status === 'pending' ? "The transcript is still processing, or there wasn't enough conversation to summarize." : "Couldn't reach the server to generate a note."}
                </Text>
                <Pressable onPress={again} className="mt-4 px-4 py-2 rounded-xl bg-orange-500"><Text className="text-white font-semibold text-sm">{status === 'pending' ? 'Check again' : 'Try again'}</Text></Pressable>
              </View>
            )}
            {status === 'ready' && (
              <View>
                <Text className="text-xs font-semibold text-slate-600">Review before saving. Edit anything the AI got wrong.</Text>
                <TextInput value={note} onChangeText={setNote} multiline textAlignVertical="top" className="mt-2 min-h-[160px] rounded-2xl border border-orange-200 bg-orange-50/40 p-3 text-sm text-slate-800" />
              </View>
            )}
          </View>

          <View className="flex-row justify-end gap-3 px-5 py-4 border-t border-orange-100">
            <Pressable onPress={close} className="px-4 py-2.5 rounded-xl border border-orange-200"><Text className="text-sm font-semibold text-slate-700">{status === 'ready' ? 'Skip' : 'Close'}</Text></Pressable>
            {status === 'ready' && (
              <Pressable onPress={save} disabled={saving} className={`px-5 py-2.5 rounded-xl bg-orange-500 ${saving ? 'opacity-60' : ''}`}><Text className="text-white text-sm font-semibold">{saving ? 'Saving...' : 'Save AI Note'}</Text></Pressable>
            )}
          </View>
        </View>
      </View>
    </AppModal>
  );
}