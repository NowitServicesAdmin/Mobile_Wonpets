import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { AppModal } from '../AppFrame';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/WonPetsAlert';

type Note = { id: string; text: string; updatedAt: number };

export default function ClinicalNotes({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const storageKey = `clinical-notes:${user?.id}`;
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false); // stays false if loading fails, so saved notes are never overwritten
  const [editing, setEditing] = useState<Note | null>(null);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    setReady(false);
    setNotes([]);
    setEditing(null);
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!live) return;
        setNotes(raw ? JSON.parse(raw) : []);
        setReady(true);
      })
      .catch(() => toast.error('Could not load your notes'));
    return () => { live = false; };
  }, [storageKey]);

  const persist = async (next: Note[], message: string) => {
    setSaving(true);
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      setNotes(next);
      setEditing(null);
      toast.success(message);
    } catch {
      toast.error('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (note: Note) => { setEditing(note); setText(note.text); };

  const save = () => {
    if (!editing || !text.trim()) return;
    const note = { id: editing.id, text: text.trim(), updatedAt: Date.now() };
    persist([note, ...notes.filter((n) => n.id !== note.id)], 'Note saved');
  };

  const remove = (id: string) =>
    Alert.alert('Delete note?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => persist(notes.filter((n) => n.id !== id), 'Note deleted') },
    ]);

  const back = () => {
    if (!editing) return onClose();
    if (text.trim() === editing.text) return setEditing(null);
    Alert.alert('Discard changes?', 'Your changes have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setEditing(null) },
    ]);
  };

  return (
    <AppModal visible={visible} animationType="slide" onRequestClose={back}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-cream">
        <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
          <View className="flex-row items-center px-3 py-3">
            <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" className="w-16">
              <Ionicons name="chevron-back" size={24} color="#17213A" />
            </Pressable>
            <Text className="flex-1 text-center text-lg font-bold text-slate-900">Clinical Notes</Text>
            <View className="w-16 items-end">
              {editing && (
                <Pressable onPress={save} disabled={saving || !text.trim()} hitSlop={12} accessibilityRole="button">
                  <Text className={`text-base font-bold ${text.trim() ? 'text-orange-500' : 'text-gray-300'}`}>Save</Text>
                </Pressable>
              )}
            </View>
          </View>

          {editing ? (
            <TextInput
              value={text}
              onChangeText={setText}
              multiline
              autoFocus
              textAlignVertical="top"
              placeholder="Write your note…"
              className="flex-1 m-4 rounded-2xl border border-orange-100 bg-white p-4 text-base text-slate-900"
            />
          ) : (
            <>
              <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
                {ready && !notes.length && (
                  <Text className="mt-10 text-center text-gray-500">No notes yet. Tap “New note” to write one.</Text>
                )}
                {notes.map((n) => (
                  <Pressable key={n.id} onPress={() => startEdit(n)} className="flex-row gap-3 rounded-2xl border border-orange-100 bg-white p-4 active:opacity-70">
                    <View className="flex-1">
                      <Text numberOfLines={3} className="text-sm text-slate-900">{n.text}</Text>
                      <Text className="mt-2 text-xs text-gray-400">{new Date(n.updatedAt).toLocaleString('en-GB')}</Text>
                    </View>
                    <Pressable onPress={() => remove(n.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete note">
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </Pressable>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable
                onPress={() => startEdit({ id: String(Date.now()), text: '', updatedAt: Date.now() })}
                disabled={!ready}
                accessibilityRole="button"
                className="m-4 h-12 items-center justify-center rounded-2xl bg-orange-500 active:opacity-80"
              >
                <Text className="text-base font-bold text-white">New note</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
}