import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { cn } from '../ui';
import { FilterCard, FilterPill, FilterSheetShell, PriceRange } from '../common/FilterSheetUI';
import { orderedRange } from '../../utils/priceScale';
import { CATEGORY_EMOJI, CONDITIONS, DISTANCE_OPTIONS, PET_CATEGORIES, PRODUCT_CATEGORIES, SORT_OPTIONS } from '../../data/resell';

export type Filters = { location: string; condition: string; min: string; max: string; category: string; type: 'All' | 'Pet' | 'Product'; distance: string };
export const noFilters: Filters = { location: '', condition: 'All', min: '', max: '', category: 'All', type: 'All', distance: 'any' };
export const activeFilterCount = (f: Filters) => [f.location.trim(), f.condition !== 'All', f.min, f.max, f.category !== 'All', f.type !== 'All', f.distance !== 'any'].filter(Boolean).length;

type Sort = (typeof SORT_OPTIONS)[number];

const TYPES = [['All', 'All', 'apps'], ['Pet', 'Pets', 'paw'], ['Product', 'Products', 'bag-handle']] as const;

export default function FilterSheet({ visible, value, sort, onClose, onApply, hasViewer, viewerLabel, listings }: { visible: boolean; value: Filters; sort: Sort; onClose: () => void; onApply: (f: Filters, sort: Sort) => void; hasViewer: boolean; viewerLabel?: string; listings: { price: number; category: string; listingType: string }[] }) {
  const [f, setF] = useState<Filters>(value);
  const [order, setOrder] = useState<Sort>(sort);
  useEffect(() => { if (visible) { setF(value); setOrder(sort); } }, [visible]);
  const set = (p: Partial<Filters>) => setF((x) => ({ ...x, ...p }));
  const cats = f.type === 'Pet' ? PET_CATEGORIES : f.type === 'Product' ? PRODUCT_CATEGORIES : [...PET_CATEGORIES, ...PRODUCT_CATEGORIES];
  const n = activeFilterCount(f) + (order !== 'Recommended' ? 1 : 0);

  const prices = listings.filter((l) => (f.type === 'All' || l.listingType === f.type) && (f.category === 'All' || l.category === f.category)).map((l) => l.price);

  const apply = () => {
    const price = orderedRange(Number(f.min) || 0, Number(f.max) || 0);
    onApply({ ...f, min: price.min ? String(price.min) : '', max: price.max ? String(price.max) : '' }, order);
    onClose();
  };

  return (
    <FilterSheetShell visible={visible} count={n} onClose={onClose} onReset={() => { setF(noFilters); setOrder('Recommended'); }} onApply={apply}>
      <FilterCard icon="swap-vertical" title="Sort by" defaultOpen hint={order}>
        <View className="flex-row flex-wrap justify-between gap-y-2">
          {SORT_OPTIONS.map((o) => <FilterPill key={o} wide label={o} active={order === o} onPress={() => setOrder(o)} />)}
        </View>
      </FilterCard>

      <FilterCard icon="layers" title="Listing type" hint={TYPES.find(([v]) => v === f.type)?.[1]}>
        <View className="flex-row bg-primary-soft rounded-2xl p-1">
          {TYPES.map(([v, label, icon]) => (
            <Pressable key={v} onPress={() => set({ type: v, category: 'All', min: '', max: '' })} accessibilityRole="button" accessibilityState={{ selected: f.type === v }} className={cn('flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-xl', f.type === v ? 'bg-primary' : 'bg-transparent')}>
              <Ionicons name={icon} size={14} color={f.type === v ? '#fff' : colors.muted} />
              <Text className={cn('text-xs font-bold', f.type === v ? 'text-white' : 'text-muted')}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </FilterCard>

      <FilterCard icon="grid" title="Category" hint={f.category}>
        <View className="flex-row flex-wrap" style={{ rowGap: 8, columnGap: '2.66%' }}>
          {['All', ...cats].map((c) => {
            const on = f.category === c;
            return (
              <Pressable key={c} onPress={() => set({ category: c, min: '', max: '' })} accessibilityRole="button" accessibilityLabel={c} accessibilityState={{ selected: on }}
                style={{ width: '23%' }}
                className={cn('items-center py-1.5 px-0.5 rounded-xl border', on ? 'bg-primary-soft border-primary' : 'bg-cream border-line')}>
                <Text className="text-[16px]">{c === 'All' ? '🐾' : CATEGORY_EMOJI[c]}</Text>
                <Text maxFontSizeMultiplier={1.1} className={cn('text-[10px] font-bold', on ? 'text-primary' : 'text-ink')} numberOfLines={1}>{c}</Text>
              </Pressable>
            );
          })}
        </View>
      </FilterCard>

      <FilterCard icon="shield-checkmark" title="Condition" hint={f.condition}>
        <View className="flex-row flex-wrap gap-2">
          {['All', ...CONDITIONS].map((c) => <FilterPill key={c} label={c} active={f.condition === c} onPress={() => set({ condition: c })} />)}
        </View>
      </FilterCard>

      <FilterCard icon="cash" title="Price" hint={f.min && f.max ? `₹${f.min} – ₹${f.max}` : f.min ? `Over ₹${f.min}` : f.max ? `Under ₹${f.max}` : 'Any'}>
        <PriceRange prices={prices} min={Number(f.min) || 0} max={Number(f.max) || 0} onChange={(min, max) => set({ min: min ? String(min) : '', max: max ? String(max) : '' })} />
      </FilterCard>

      <FilterCard icon="navigate" title="Distance" hint={!hasViewer ? 'Turn on location' : DISTANCE_OPTIONS.find((o) => o.value === f.distance)?.label}>
        <View className="flex-row flex-wrap gap-2">
          {hasViewer && <Text className="w-full text-[11px] text-muted">From {viewerLabel || 'your location'}</Text>}
          {DISTANCE_OPTIONS.map((o) => (
            <View key={o.value} style={!hasViewer && o.value !== 'any' ? { opacity: 0.45 } : undefined} pointerEvents={!hasViewer && o.value !== 'any' ? 'none' : 'auto'}>
              <FilterPill label={o.label} active={f.distance === o.value} onPress={() => set({ distance: o.value })} />
            </View>
          ))}
        </View>
      </FilterCard>

      <FilterCard icon="location" title="Location" hint={f.location.trim() || 'Anywhere'}>
        <View className="flex-row items-center bg-cream border border-line rounded-2xl px-3.5">
          <Ionicons name="search-outline" size={17} color={colors.muted} />
          <TextInput className="flex-1 py-2 px-2 text-[13px] text-ink" placeholder="Area or city" placeholderTextColor={colors.muted} value={f.location} onChangeText={(v) => set({ location: v })} />
        </View>
      </FilterCard>
    </FilterSheetShell>
  );
}