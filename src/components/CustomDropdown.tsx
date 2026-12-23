import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { cn } from './ui';
import { Anchor, measureAnchor, useAnchorRef } from './common/Popover';

export type DropdownOption = { label: string; value: string };

type Props = {
  value: string;
  onChange: (value: string) => void;
  options?: DropdownOption[];
  placeholder?: string;
  searchable?: boolean;
  onCreate?: (label: string) => Promise<void> | void;
  createLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  title?: string;
};

/** Mobile version of the web CustomDropdown: the list drops down from the field, with search + "create" row. */
export default function CustomDropdown({
  value, onChange, options = [], placeholder = 'Select Option', searchable = true,
  onCreate, createLabel = 'Create', loading = false, disabled = false, title,
}: Props) {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [keyboard, setKeyboard] = useState(0);
  const ref = useAnchorRef();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const selected = options.find((o) => o.value === value);
  const q = search.trim().toLowerCase();
  const filtered = options.filter((o) => o.label.toLowerCase().includes(q));
  const canCreate = !!q && !options.some((o) => o.label.toLowerCase() === q);

  const close = () => { Keyboard.dismiss(); setAnchor(null); setSearch(''); };
  // an open keyboard moves the field, so let it close before measuring
  const open = () => {
    const show = () => measureAnchor(ref, setAnchor);
    if (!Keyboard.isVisible()) return show();
    Keyboard.dismiss();
    setTimeout(show, 250);
  };
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const select = (o: DropdownOption) => { onChange(o.value); close(); };
  const create = async () => {
    if (!onCreate || creating || !search.trim()) return;
    try { setCreating(true); await onCreate(search.trim()); close(); } finally { setCreating(false); }
  };

  // where the list goes: under the field, or above it when there isn't room, and always clear of the keyboard
  let place: { top?: number; bottom?: number; left: number; width: number; maxHeight: number } | null = null;
  if (anchor) {
    const width = Math.min(Math.max(anchor.width, 180), screenW - 24);
    const left = Math.max(12, Math.min(anchor.x, screenW - width - 12));
    const top = anchor.y + anchor.height + 4;
    const floor = screenH - Math.max(keyboard, insets.bottom) - 12;
    const below = screenH - insets.bottom - 12 - top;
    const up = below < 260 && anchor.y - insets.top > below;
    const pinned = up || (keyboard > 0 && floor - top < 180);
    const bottom = Math.max(up ? screenH - anchor.y + 4 : 0, keyboard ? keyboard + 12 : 0);
    const room = pinned ? screenH - bottom - insets.top - 12 : floor - top;
    place = { left, width, maxHeight: Math.min(340, room), ...(pinned ? { bottom } : { top }) };
  }

  return (
    <>
      <Pressable
        ref={ref}
        collapsable={false}
        disabled={disabled}
        onPress={open}
        accessibilityRole="button"
        accessibilityState={{ expanded: !!anchor }}
        className={cn(
          'h-12 px-4 rounded-2xl border-[1.5px] border-line flex-row items-center justify-between gap-2',
          disabled ? 'bg-primary-soft opacity-60' : 'bg-white',
        )}
      >
        <Text numberOfLines={1} className={cn('flex-1 text-[15px]', selected ? 'text-ink' : 'text-muted')}>
          {selected ? selected.label : placeholder}
        </Text>
        <Ionicons name={anchor ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>

      <Modal visible={!!anchor} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
        <Pressable className="absolute inset-0" onPress={close} accessibilityLabel="Close" />
        {!!place && (
          <View className="absolute bg-white border border-line rounded-2xl overflow-hidden py-1"
            style={{ ...place, elevation: 14, shadowColor: '#7C2D12', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
            {searchable && (
              <View className="mx-2 my-1 flex-row items-center gap-2 bg-cream border border-line rounded-xl px-3">
                <Ionicons name="search" size={16} color={colors.muted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search..."
                  placeholderTextColor={colors.muted}
                  className="flex-1 py-2.5 text-sm text-ink"
                />
              </View>
            )}
            <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ flexShrink: 1 }}>
              {loading ? (
                <View className="py-5 flex-row items-center justify-center gap-2">
                  <ActivityIndicator color={colors.primary} />
                  <Text className="text-sm text-muted">Loading options...</Text>
                </View>
              ) : filtered.length > 0 ? (
                filtered.map((o) => (
                  <Pressable
                    key={o.value}
                    onPress={() => select(o)}
                    className={cn('px-3.5 py-3 flex-row items-center justify-between active:bg-primary-soft', value === o.value && 'bg-primary-soft')}
                  >
                    <Text className={cn('text-[15px]', value === o.value ? 'text-primary-dark font-bold' : 'text-ink')}>{o.label}</Text>
                    {value === o.value && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                  </Pressable>
                ))
              ) : (
                <Text className="px-3.5 py-4 text-sm text-muted text-center">No options found</Text>
              )}
              {!loading && onCreate && canCreate && (
                <Pressable onPress={create} disabled={creating} className="px-3.5 py-3 flex-row items-center gap-2 border-t border-line">
                  {creating ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="add-circle-outline" size={18} color={colors.primary} />}
                  <Text className="text-primary-dark font-bold text-sm flex-1" numberOfLines={1}>
                    {creating ? 'Adding...' : `${createLabel} "${search.trim()}"`}
                  </Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        )}
      </Modal>
    </>
  );
}