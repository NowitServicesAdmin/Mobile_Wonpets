import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useAppDimensions } from '../AppFrame';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme';
import Popover, { Anchor, measureAnchor, measureModalAnchor, useAnchorRef } from './Popover';

type Icon = keyof typeof Ionicons.glyphMap;
type Option = { key: string; label: string; color?: string };
export type FilterSection = { key: string; title: string; icon: Icon; multi?: boolean; allLabel?: string; options: Option[] };
export type FilterValues = Record<string, string[]>;

function Row({ option, on, multi, onPress }: { option: Option; on: boolean; multi?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
      style={{ backgroundColor: on ? '#FFF1E0' : '#fff' }} className="flex-row items-center gap-2 px-3 py-2.5 rounded-lg">
      {!!option.color && <View style={{ backgroundColor: option.color, width: 8, height: 8, borderRadius: 4 }} />}
      <Text style={{ color: on ? colors.primary : colors.text }} className="flex-1 text-[13px] font-bold">{option.label}</Text>
      {on && <Ionicons name="checkmark" size={16} color={colors.primary} />}
    </Pressable>
  );
}

/** One drop-down box. Its options pop out in their own layer, so nothing underneath moves. */
function Select({ section, picked, open, onOpen, onClose }: { section: FilterSection; picked: string[]; open: boolean; onOpen: (anchor: Anchor) => void; onClose: () => void }) {
  const ref = useAnchorRef();
  const { title, icon, multi, allLabel = 'All', options } = section;
  const summary = !picked.length ? allLabel : picked.length > 1 ? `${picked.length} selected` : options.find((o) => o.key === picked[0])?.label ?? '1 selected';

  return (
    <View style={{ zIndex: open ? 20 : 0, elevation: open ? 20 : 0 }} className="gap-1.5">
      <View className="flex-row items-center gap-2">
        <Ionicons name={icon} size={16} color={colors.text} />
        <Text className="text-[13px] font-extrabold text-ink">{title}</Text>
      </View>
      <View style={{ zIndex: open ? 20 : 0, elevation: open ? 20 : 0 }}>
        <Pressable ref={ref} collapsable={false} onPress={() => open ? onClose() : measureModalAnchor(ref, onOpen)} accessibilityRole="button" accessibilityLabel={`${title}: ${summary}`} accessibilityState={{ expanded: open }}
          style={{ borderColor: open ? colors.primary : '#FDE8D0' }} className="flex-row items-center justify-between h-11 px-3 rounded-xl border bg-white">
          <Text className="flex-1 text-[13px] font-bold text-ink" numberOfLines={1}>{summary}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

/** "Filter" button with a panel of drop-downs. Choices take effect on Apply; an empty list means "All". */
export default function FilterDropdown({ title, sections, value, onApply, compact }: { title: string; sections: FilterSection[]; value: FilterValues; onApply: (v: FilterValues) => void; compact?: boolean }) {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [optionMenu, setOptionMenu] = useState<{ key: string; anchor: Anchor } | null>(null);
  const [draft, setDraft] = useState<FilterValues>(value);
  const ref = useAnchorRef();
  const { width: screenWidth, height } = useAppDimensions();
  const insets = useSafeAreaInsets();
  const count = Object.values(value).reduce((n, v) => n + v.length, 0);

  const open = () => { setDraft(value); setOptionMenu(null); measureAnchor(ref, setAnchor); };
  const close = () => { setAnchor(null); setOptionMenu(null); };
  const menuSection = sections.find((section) => section.key === optionMenu?.key);
  const menuHeight = menuSection ? Math.min((menuSection.options.length + 1) * 40 + 4, height * 0.35) : 0;
  const menuAbove = !!optionMenu && height - Math.max(insets.bottom, 12) - optionMenu.anchor.y - optionMenu.anchor.height - 8 < menuHeight;
  const menuWidth = optionMenu ? Math.min(optionMenu.anchor.width, screenWidth - 24) : 0;
  const menuLeft = optionMenu ? Math.max(12, Math.min(optionMenu.anchor.x, screenWidth - menuWidth - 12)) : 0;
  const pick = (section: FilterSection, key: string) => {
    setDraft((d) => ({
      ...d,
      [section.key]: !key ? [] : !section.multi ? [key] : (d[section.key] ?? []).includes(key) ? (d[section.key] ?? []).filter((item) => item !== key) : [...(d[section.key] ?? []), key],
    }));
    if (!section.multi || !key) setOptionMenu(null);
  };
  const menu = optionMenu && menuSection ? (
    <View
      style={{
        position: 'absolute',
        ...(menuAbove ? { bottom: height - optionMenu.anchor.y + 8 } : { top: optionMenu.anchor.y + optionMenu.anchor.height + 8 }),
        left: menuLeft,
        width: menuWidth,
        maxHeight: height * 0.35,
        zIndex: 100,
        elevation: 24,
        shadowColor: '#7C2D12',
        shadowOpacity: 0.18,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
      }}
      className="rounded-xl border border-orange-100 bg-white overflow-hidden"
    >
      <ScrollView style={{ maxHeight: height * 0.35 }} nestedScrollEnabled>
        <Row option={{ key: '', label: menuSection.allLabel ?? 'All' }} on={!(draft[menuSection.key] ?? []).length} multi={menuSection.multi} onPress={() => pick(menuSection, '')} />
        {menuSection.options.map((o) => <Row key={o.key} option={o} multi={menuSection.multi} on={(draft[menuSection.key] ?? []).includes(o.key)} onPress={() => pick(menuSection, o.key)} />)}
      </ScrollView>
    </View>
  ) : null;

  return (
    <>
      <Pressable ref={ref} collapsable={false} onPress={open} accessibilityRole="button" accessibilityLabel={count ? `Filter, ${count} active` : 'Filter'} accessibilityState={{ expanded: !!anchor }}
        style={{ backgroundColor: '#FFF1E0', borderColor: colors.primary, height: compact ? 36 : 48 }} className="flex-row items-center gap-1.5 px-3 rounded-xl border">
        <Ionicons name="funnel-outline" size={17} color={colors.primary} />
        {!compact && <Text className="text-[13px] font-bold text-ink">Filter</Text>}
        {count > 0 && <View style={{ backgroundColor: colors.primary, minWidth: 18, height: 18, borderRadius: 9 }} className="items-center justify-center px-1"><Text className="text-[10px] font-black text-white">{count}</Text></View>}
        <Ionicons name={anchor ? 'chevron-up' : 'chevron-down'} size={15} color={colors.primary} />
      </Pressable>

      <Popover visible={!!anchor} onClose={close} anchor={anchor} width={300} overlay={menu}>
        <View className="flex-row items-center gap-2 px-1 pb-2.5 border-b border-orange-100">
          <Ionicons name="options-outline" size={20} color={colors.text} />
          <Text className="flex-1 text-[15px] font-extrabold text-ink">{title}</Text>
          <Pressable onPress={() => { setDraft({}); onApply({}); }} hitSlop={8} accessibilityRole="button"><Text className="text-[12px] font-bold text-primary">Clear All</Text></Pressable>
        </View>
        <ScrollView style={{ maxHeight: height * 0.45 }} contentContainerClassName="gap-3 px-1 py-3">
          {sections.map((s) => <Select key={s.key} section={s} picked={draft[s.key] ?? []} open={optionMenu?.key === s.key} onOpen={(a) => setOptionMenu({ key: s.key, anchor: a })} onClose={() => setOptionMenu(null)} />)}
        </ScrollView>
        <View className="flex-row gap-2.5 px-1 pt-2.5 border-t border-orange-100">
          <Pressable onPress={() => setDraft(value)} accessibilityRole="button" className="flex-row items-center justify-center gap-1.5 px-4 h-11 rounded-2xl border border-orange-200 bg-orange-50">
            <Ionicons name="refresh" size={16} color={colors.primary} />
            <Text className="text-[13px] font-bold text-primary">Reset</Text>
          </Pressable>
          <Pressable onPress={() => { onApply(draft); close(); }} accessibilityRole="button" style={{ backgroundColor: colors.primary }} className="flex-1 flex-row items-center justify-center gap-1.5 h-11 rounded-2xl">
            <Ionicons name="funnel-outline" size={16} color="#fff" />
            <Text className="text-[13px] font-bold text-white">Apply Filters</Text>
          </Pressable>
        </View>
      </Popover>
    </>
  );
}