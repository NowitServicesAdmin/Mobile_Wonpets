import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, Chip, T } from '../ui';
import { Category } from '../../services/store.service';
import { Product } from '../../data/mock';
import {
  DISCOUNT_OPTIONS, PRICE_STEPS, RATING_OPTIONS, SORT_OPTIONS, StoreFilters, buildFacets, noStoreFilters, priceLabel, storeFilterCount,
} from '../../utils/storeFilters';

// re-exported so the screen keeps one import
export type { StoreFilters };
export { noStoreFilters, priceLabel, storeFilterCount, PRICE_STEPS };

const Label = ({ children }: { children: string }) => <Text className="text-[11px] font-bold text-muted uppercase mb-2">{children}</Text>;

const PriceInput = ({ placeholder, value, onChange }: { placeholder: string; value: number; onChange: (n: number) => void }) => (
  <View className="flex-1 flex-row items-center bg-white border-[1.5px] border-line rounded-2xl px-3.5">
    <Text className="text-primary font-extrabold mr-1.5">₹</Text>
    <TextInput
      className="flex-1 py-3 text-[15px] text-ink" placeholder={placeholder} placeholderTextColor={colors.muted} keyboardType="number-pad"
      value={value > 0 ? String(value) : ''} onChangeText={(v) => onChange(Number(v.replace(/\D/g, '')) || 0)} maxLength={7}
    />
  </View>
);

/** A chip that dims when choosing it would show nothing (Amazon-style live count). */
const CountChip = ({ label, count, active, onPress }: { label: string; count: number; active: boolean; onPress: () => void }) => (
  <View style={!active && count === 0 ? { opacity: 0.45 } : undefined}>
    <Chip label={`${label} (${count})`} active={active} onPress={onPress} />
  </View>
);

export default function StoreFilterSheet({
  visible, value, categories, items, onClose, onApply,
}: { visible: boolean; value: StoreFilters; categories: Category[]; items: Product[]; onClose: () => void; onApply: (f: StoreFilters) => void }) {
  const [f, setF] = useState<StoreFilters>(value);
  useEffect(() => { if (visible) setF(value); }, [visible, value]);
  const set = (p: Partial<StoreFilters>) => setF((x) => ({ ...x, ...p }));

  const mains = categories.filter((c) => !c.parent);
  const orderedMains = [
    ...mains.filter((c) => /^pets?$/i.test(c.name.trim())),
    ...mains.filter((c) => !/^pets?$/i.test(c.name.trim())),
  ];
  const subs = f.cat ? categories.filter((c) => c.parent === f.cat) : [];
  const facets = useMemo(() => buildFacets(items, f), [items, f]);
  const n = storeFilterCount(f);
  const toggleStore = (s: string) => set({ stores: f.stores.includes(s) ? f.stores.filter((x) => x !== s) : [...f.stores, s] });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/40">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close filters" />
        <View className="bg-white rounded-t-[28px] max-h-[90%]">
          <View className="flex-row justify-between items-center px-5 pt-5 pb-2">
            <View className="flex-row items-center gap-2.5">
              <Text className={T.h2}>Filters</Text>
              {n > 0 && <View className="bg-primary rounded-full min-w-[22px] h-[22px] px-1.5 items-center justify-center"><Text className="text-white text-[11px] font-extrabold">{n}</Text></View>}
            </View>
            <View className="flex-row items-center gap-3">
              {n > 0 && <Pressable hitSlop={8} onPress={() => setF({ ...noStoreFilters, sort: f.sort })}><Text className="text-primary font-bold text-[13px]">Clear all</Text></Pressable>}
              <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.text} /></Pressable>
            </View>
          </View>
          <ScrollView contentContainerClassName="px-5 pb-6 gap-5" keyboardShouldPersistTaps="handled">
            <View>
              <Label>Sort by</Label>
              <View className="flex-row flex-wrap gap-2">
                {SORT_OPTIONS.map((o) => <Chip key={o.value} label={o.label} active={f.sort === o.value} onPress={() => set({ sort: o.value })} />)}
              </View>
            </View>

            <View>
              <Label>Category</Label>
              <View className="flex-row flex-wrap gap-2">
                <Chip label="All" active={!f.cat} onPress={() => set({ cat: null, sub: null })} />
                {orderedMains.map((c) => <Chip key={c.id} label={c.name} active={f.cat === c.id} onPress={() => set({ cat: c.id, sub: null })} />)}
              </View>
            </View>

            {subs.length > 0 && (
              <View>
                <Label>Sub-category</Label>
                <View className="flex-row flex-wrap gap-2">
                  <Chip label="All" active={!f.sub} onPress={() => set({ sub: null })} />
                  {subs.map((c) => <Chip key={c.id} label={c.name} active={f.sub === c.id} onPress={() => set({ sub: c.id })} />)}
                </View>
              </View>
            )}

            <View>
              <Label>Price</Label>
              <View className="flex-row items-center gap-3 mb-3">
                <PriceInput placeholder="Min" value={f.minPrice} onChange={(v) => set({ minPrice: v })} />
                <View className="w-3 h-0.5 bg-line" />
                <PriceInput placeholder="Max" value={f.maxPrice} onChange={(v) => set({ maxPrice: v })} />
              </View>
              <View className="flex-row flex-wrap gap-2">
                <Chip label="Any" active={f.maxPrice === 0 && f.minPrice === 0} onPress={() => set({ minPrice: 0, maxPrice: 0 })} />
                {PRICE_STEPS.map((p) => <Chip key={p} label={priceLabel(p)} active={f.maxPrice === p && f.minPrice === 0} onPress={() => set({ minPrice: 0, maxPrice: p })} />)}
              </View>
            </View>

            <View>
              <Label>Customer reviews</Label>
              <View className="flex-row flex-wrap gap-2">
                <Chip label="Any" active={f.minRating === 0} onPress={() => set({ minRating: 0 })} />
                {RATING_OPTIONS.map((r) => <CountChip key={r} label={`${r}★ & up`} count={facets.rating[r] ?? 0} active={f.minRating === r} onPress={() => set({ minRating: f.minRating === r ? 0 : r })} />)}
              </View>
            </View>

            <View>
              <Label>Discount</Label>
              <View className="flex-row flex-wrap gap-2">
                <Chip label="Any" active={f.minDiscount === 0} onPress={() => set({ minDiscount: 0 })} />
                {DISCOUNT_OPTIONS.map((d) => <CountChip key={d} label={`${d}% off or more`} count={facets.discount[d] ?? 0} active={f.minDiscount === d} onPress={() => set({ minDiscount: f.minDiscount === d ? 0 : d })} />)}
              </View>
            </View>

            {facets.stores.length > 1 || f.stores.length > 0 ? (
              <View>
                <Label>Seller / Store</Label>
                <View className="flex-row flex-wrap gap-2">
                  {facets.stores.map((s) => <CountChip key={s.label} label={s.label} count={s.count} active={f.stores.includes(s.label)} onPress={() => toggleStore(s.label)} />)}
                </View>
              </View>
            ) : null}

            <View className="flex-row items-center justify-between bg-cream rounded-2xl px-4 py-3">
              <View className="flex-1 pr-3">
                <Text className={T.h3}>In stock only</Text>
                <Text className={T.small}>Hide items that are out of stock.</Text>
              </View>
              <Switch value={f.inStock} onValueChange={(v) => set({ inStock: v })} trackColor={{ true: colors.primary, false: '#E5DDD3' }} thumbColor="#fff" />
            </View>

            <View className="flex-row items-center justify-between bg-cream rounded-2xl px-4 py-3">
              <View className="flex-1 pr-3">
                <Text className={T.h3}>On sale only</Text>
                <Text className={T.small}>Show items with a discount.</Text>
              </View>
              <Switch value={f.onSale} onValueChange={(v) => set({ onSale: v })} trackColor={{ true: colors.primary, false: '#E5DDD3' }} thumbColor="#fff" />
            </View>

            <View className="flex-row gap-3">
              <Button className="flex-1" variant="neutral" title="Reset" onPress={() => setF(noStoreFilters)} />
              <Button className="flex-1" title="Apply filters" onPress={() => { onApply(f); onClose(); }} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}