import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, FlatList, KeyboardAvoidingView, PanResponder, Platform, Pressable, Text, TextInput, View } from 'react-native';
// v6 ships this hook only under its UNSTABLE_ name
import { UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/WonPetsAlert';
import { Empty } from '../../components/ui';
import SearchBar from '../../components/common/SearchBar';
import LoadMoreFooter from '../../components/LoadMoreFooter';
import { PageHeader } from '../../components/doctor/DoctorUI';
import { useInfiniteSlice } from '../../hooks/useInfiniteSlice';

type Note = { id: string; title: string; description: string; updatedAt: number };

/** Converts notes saved by earlier versions (`text`, title optional) to title + description. */
const toNote = ({ id, title, description, text, updatedAt }: any): Note => {
  const body: string = description ?? text ?? '';
  if (title) return { id, title, description: body, updatedAt };
  const [first, ...rest] = body.split('\n');
  return { id, title: first, description: rest.join('\n').trim(), updatedAt };
};

const PALETTE = [
  { fg: '#F97316', bg: '#FFF4EA' },
  { fg: '#7C3AED', bg: '#F5F0FF' },
  { fg: '#2584F5', bg: '#EDF5FF' },
  { fg: '#16A865', bg: '#ECFAF2' },
  { fg: '#F43F6B', bg: '#FFEFF3' },
];
const colorFor = (id: string) => PALETTE[Array.from(id).reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTE.length];
const ACTION = 60; // width revealed by a swipe

/** Swipe right to show Edit, swipe left to show Delete. Tap to expand. */
function NoteRow({ note, onEdit, onDelete }: { note: Note; onEdit: () => void; onDelete: () => void }) {
  const c = colorFor(note.id);
  const [expanded, setExpanded] = useState(false);
  const [side, setSide] = useState(0); // 1 = edit showing, -1 = delete showing
  const x = useRef(new Animated.Value(0)).current;
  const offset = useRef(0);

  const slide = (to: number) => {
    offset.current = to;
    setSide(Math.sign(to));
    Animated.spring(x, { toValue: to, useNativeDriver: true, bounciness: 4 }).start();
  };

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => x.setValue(Math.max(-ACTION, Math.min(ACTION, offset.current + g.dx))),
    onPanResponderRelease: (_, g) => {
      const end = offset.current + g.dx;
      slide(end > ACTION / 2 ? ACTION : end < -ACTION / 2 ? -ACTION : 0);
    },
    onPanResponderTerminate: () => slide(offset.current),
  })).current;

  const action = (label: string, icon: 'create-outline' | 'trash-outline', color: string, onPress: () => void, visible: boolean, place: object) => (
    <Pressable onPress={() => { slide(0); onPress(); }} disabled={!visible} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}
      style={[{ position: 'absolute', top: 0, bottom: 0, width: ACTION - 8, opacity: visible ? 1 : 0, alignItems: 'center', justifyContent: 'center' }, place]}>
      <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: color }}>
        <Ionicons name={icon} size={16} color="#fff" />
      </View>
      <Text className="mt-1 text-[10px] font-bold" style={{ color }}>{label}</Text>
    </Pressable>
  );

  // show the matching button while the finger is still dragging
  const [drag, setDrag] = useState(0);
  useEffect(() => {
    const id = x.addListener(({ value }) => setDrag(Math.abs(value) < 2 ? 0 : Math.sign(value)));
    return () => x.removeListener(id);
  }, [x]);
  const showing = drag || side;

  return (
    <View>
      {action('Edit', 'create-outline', '#F97316', onEdit, showing > 0, { left: 0 })}
      {action('Delete', 'trash-outline', '#EF4444', onDelete, showing < 0, { right: 0 })}
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }] }}>
        <Pressable
          onPress={() => (side ? slide(0) : setExpanded((v) => !v))}
          accessibilityState={{ expanded }}
          accessibilityRole="button"
          accessibilityActions={[{ name: 'edit', label: 'Edit' }, { name: 'delete', label: 'Delete' }]}
          onAccessibilityAction={(ev) => (ev.nativeEvent.actionName === 'edit' ? onEdit() : onDelete())}
          className="flex-row gap-3 rounded-3xl p-3.5"
          style={{ backgroundColor: c.bg, borderLeftWidth: 5, borderLeftColor: c.fg }}
        >
          <View className="h-10 w-10 items-center justify-center rounded-2xl bg-white">
            <Ionicons name="bookmark" size={18} color={c.fg} />
          </View>
          <View className="flex-1">
            <Text numberOfLines={expanded ? undefined : 1} className="text-[15px] font-extrabold text-slate-900">{note.title}</Text>
            {expanded && <Text className="mt-1.5 text-[13px] leading-[19px] text-slate-600">{note.description || 'No description added.'}</Text>}
            <Text className="mt-1.5 text-[11px] font-bold" style={{ color: c.fg }}>
              {new Date(note.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </Text>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={c.fg} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

export default function ClinicalNotesScreen({ navigation }: any) {
  const { user } = useAuth();
  const storageKey = `clinical-notes:${user?.id}`;
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false); // stays false if loading fails, so saved notes are never overwritten
  const [editing, setEditing] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const list = notes.filter((n) => `${n.title} ${n.description}`.toLowerCase().includes(q.trim().toLowerCase()));
  const page = useInfiniteSlice(list, 10, q);

  useEffect(() => {
    let live = true;
    setReady(false);
    setNotes([]);
    setEditing(null);
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!live) return;
        setNotes(raw ? JSON.parse(raw).map(toNote) : []);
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

  const startEdit = (note: Note) => { setEditing(note); setTitle(note.title); setDescription(note.description); };
  const canSave = !!title.trim();

  const save = () => {
    if (!editing || !canSave) return;
    const note = { id: editing.id, title: title.trim(), description: description.trim(), updatedAt: Date.now() };
    persist([note, ...notes.filter((n) => n.id !== note.id)], 'Note saved');
  };

  const remove = (id: string) =>
    Alert.alert('Delete note?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => persist(notes.filter((n) => n.id !== id), 'Note deleted') },
    ]);

  const back = () => {
    if (!editing) return;
    if (title.trim() === editing.title && description.trim() === editing.description) return setEditing(null);
    Alert.alert('Discard changes?', 'Your changes have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setEditing(null) },
    ]);
  };

  // while writing, any way of going back (button, phone back, swipe) closes the note first
  usePreventRemove(!!editing, back);

  if (editing) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-cream p-4 gap-3 pb-6">
        <PageHeader icon="document-text" title="Clinical Note" subtitle="Capture the topic and the details." />
        <TextInput value={title} onChangeText={setTitle} autoFocus placeholder="Title"
          className="rounded-2xl border border-orange-100 bg-white px-4 py-3 text-base font-bold text-slate-900" />
        <TextInput value={description} onChangeText={setDescription} multiline textAlignVertical="top" placeholder="Description"
          className="flex-1 rounded-2xl border border-orange-100 bg-white p-4 text-base text-slate-900" />
        <View className="flex-row gap-3">
          <Pressable onPress={back} className="flex-1 h-12 items-center justify-center rounded-2xl border border-orange-200 bg-white">
            <Text className="font-bold text-gray-700">Cancel</Text>
          </Pressable>
          <Pressable onPress={save} disabled={saving || !canSave} className={`flex-1 h-12 items-center justify-center rounded-2xl ${canSave ? 'bg-orange-500' : 'bg-orange-200'}`}>
            <Text className="font-bold text-white">Save</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View className="flex-1 bg-cream">
      <FlatList className="flex-1 bg-cream" contentContainerClassName="p-4 gap-3 pb-28" data={page.items} keyExtractor={(n) => n.id}
        onEndReached={page.loadMore} onEndReachedThreshold={0.4} keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View className="gap-3.5 mb-1">
            <View className="flex-row items-center gap-2">
              <View className="flex-1"><PageHeader icon="document-text" title="Clinical Notes" subtitle="Key topics at your fingertips." /></View>
              <Pressable onPress={() => { setSearching((v) => !v); setQ(''); }} accessibilityRole="button" accessibilityLabel={searching ? 'Close search' : 'Search notes'}
                className="h-11 w-11 items-center justify-center rounded-2xl border border-orange-100 bg-white active:opacity-70">
                <Ionicons name={searching ? 'close' : 'search'} size={20} color="#17213A" />
              </Pressable>
              <Pressable onPress={() => startEdit({ id: String(Date.now()), title: '', description: '', updatedAt: Date.now() })} disabled={!ready} accessibilityRole="button" accessibilityLabel="New note"
                className="h-11 w-11 items-center justify-center rounded-2xl bg-orange-500 active:opacity-80">
                <Ionicons name="add" size={26} color="#fff" />
              </Pressable>
            </View>
            {searching && <SearchBar value={q} onChangeText={setQ} placeholder="Search notes…" />}
            <Text className="text-[12px] text-gray-500">
              {ready ? `${list.length} note${list.length === 1 ? '' : 's'}${list.length ? ' · swipe a card to edit or delete' : ''}` : 'Loading…'}
            </Text>
          </View>
        }
        ListEmptyComponent={ready ? <Empty emoji="📋" title="No clinical notes" body={notes.length ? 'Nothing matches your search.' : 'Tap + to add your first topic.'} /> : undefined}
        renderItem={({ item: n }) => <NoteRow note={n} onEdit={() => startEdit(n)} onDelete={() => remove(n.id)} />}
        ListFooterComponent={ready ? <LoadMoreFooter hasMore={page.hasMore} total={page.total} noun="notes" /> : undefined} />
    </View>
  );
}