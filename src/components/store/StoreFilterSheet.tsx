import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { cn } from '../ui';
import { Category, productsService } from '../../services/store.service';
import { Product } from '../../data/mock';
import { FilterCard, FilterPill, FilterSheetShell, FilterToggle, PriceRange } from '../common/FilterSheetUI';
import { orderedRange } from '../../utils/priceScale';
import {
  DISCOUNT_OPTIONS, RATING_OPTIONS, SORT_OPTIONS, StoreFilters, buildFacets, noStoreFilters, priceRangeLabel, storeFilterCount,
} from '../../utils/storeFilters';

// re-exported so the screen keeps one import
export type { StoreFilters };
export { noStoreFilters, storeFilterCount };

/** Four filled or empty stars, so "3 & up" is read at a glance. */
const Stars = ({ n }: { n: number }) => (
  <View className="flex-row gap-0.5">
    {[1, 2, 3, 4, 5].map((i) => <Ionicons key={i} name={i <= n ? 'star' : 'star-outline'} size={13} color={colors.yellow} />)}
  </View>
);

export default function StoreFilterSheet({
  visible, value, categories, items, storeManagerId, onClose, onApply,
}: { visible: boolean; value: StoreFilters; categories: Category[]; items: Product[]; storeManagerId?: string; onClose: () => void; onApply: (f: StoreFilters) => void }) {
  const [f, setF] = useState<StoreFilters>(value);
  useEffect(() => { if (visible) setF(value); }, [visible, value]);
  const set = (p: Partial<StoreFilters>) => setF((x) => ({ ...x, ...p }));

  const mains = categories.filter((c) => !c.parent);
  const orderedMains = [
    ...mains.filter((c) => /^pets?$/i.test(c.name.trim())),
    ...mains.filter((c) => !/^pets?$/i.test(c.name.trim())),
  ];
  const subs = f.cat ? categories.filter((c) => c.parent === f.cat) : [];
  // the whole catalogue of the chosen category: the screen only holds the pages scrolled so far
  const category = f.sub || f.cat || undefined;
  const [catalog, setCatalog] = useState<{ key: string; items: Product[] } | null>(null);
  const key = `${category ?? ''}|${storeManagerId ?? ''}`;
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    productsService.list({ page: 1, limit: 1000, category, storeManagerId })
      .then((r) => { if (alive) setCatalog({ key, items: r.items }); })
      .catch(() => {}); // offline: fall back to what the screen already has
    return () => { alive = false; };
  }, [visible, key]);
  const pool = catalog?.key === key ? catalog.items : items;
  const facets = useMemo(() => buildFacets(pool, f), [pool, f]);
  const toggleStore = (s: string) => set({ stores: f.stores.includes(s) ? f.stores.filter((x) => x !== s) : [...f.stores, s] });

  const apply = () => {
    const price = orderedRange(f.minPrice, f.maxPrice);
    onApply({ ...f, minPrice: price.min, maxPrice: price.max });
    onClose();
  };

  return (
    <FilterSheetShell visible={visible} count={storeFilterCount(f)} onClose={onClose} onReset={() => setF(noStoreFilters)} onApply={apply}>
      <FilterCard icon="swap-vertical" title="Sort by" defaultOpen hint={SORT_OPTIONS.find((o) => o.value === f.sort)?.label}>
        <View className="flex-row flex-wrap justify-between gap-y-2">
          {SORT_OPTIONS.map((o) => <FilterPill key={o.value} wide label={o.label} active={f.sort === o.value} onPress={() => set({ sort: o.value })} />)}
        </View>
      </FilterCard>

      <FilterCard icon="grid" title="Category" hint={categories.find((c) => c.id === (f.sub || f.cat))?.name ?? 'All'}>
        <View className="flex-row flex-wrap gap-2">
          <FilterPill label="All" active={!f.cat} onPress={() => set({ cat: null, sub: null, minPrice: 0, maxPrice: 0 })} />
          {orderedMains.map((c) => <FilterPill key={c.id} label={c.name} active={f.cat === c.id} onPress={() => set({ cat: c.id, sub: null, minPrice: 0, maxPrice: 0 })} />)}
        </View>
        {subs.length > 0 && (
          <View className="flex-row flex-wrap gap-2 border-t border-orange-100 pt-3">
            <FilterPill label="All" active={!f.sub} onPress={() => set({ sub: null })} />
            {subs.map((c) => <FilterPill key={c.id} label={c.name} active={f.sub === c.id} onPress={() => set({ sub: c.id })} />)}
          </View>
        )}
      </FilterCard>

      <FilterCard icon="cash" title="Price" hint={f.minPrice || f.maxPrice ? priceRangeLabel(f) : 'Any'}>
        <PriceRange prices={pool.map((p) => p.price)} min={f.minPrice} max={f.maxPrice} onChange={(minPrice, maxPrice) => set({ minPrice, maxPrice })} />
      </FilterCard>

      <FilterCard icon="star" title="Customer reviews" hint={f.minRating ? `${f.minRating} stars & up` : 'Any'}>
        <View className="gap-1.5">
          {RATING_OPTIONS.map((r) => {
            const on = f.minRating === r;
            const count = facets.rating[r] ?? 0;
            return (
              <FilterRow key={r} active={on} dim={!on && count === 0} label={`${r} stars and up, ${count} items`} onPress={() => set({ minRating: on ? 0 : r })}>
                <Stars n={r} />
                <Text className="flex-1 text-[12.5px] font-bold text-ink">& up</Text>
                <Text className="text-[12px] text-muted">{count}</Text>
              </FilterRow>
            );
          })}
        </View>
      </FilterCard>

      <FilterCard icon="pricetag" title="Discount" hint={f.minDiscount ? `${f.minDiscount}% or more` : 'Any'}>
        <View className="flex-row flex-wrap justify-between gap-y-2">
          {DISCOUNT_OPTIONS.map((d) => <FilterPill key={d} wide label={`${d}% or more`} count={facets.discount[d] ?? 0} active={f.minDiscount === d} onPress={() => set({ minDiscount: f.minDiscount === d ? 0 : d })} />)}
        </View>
      </FilterCard>

      {(facets.stores.length > 1 || f.stores.length > 0) && (
        <FilterCard icon="storefront" title="Seller / Store" hint={f.stores.join(', ') || 'All'}>
          <View className="flex-row flex-wrap gap-2">
            {facets.stores.map((s) => <FilterPill key={s.label} label={s.label} count={s.count} active={f.stores.includes(s.label)} onPress={() => toggleStore(s.label)} />)}
          </View>
        </FilterCard>
      )}

      <FilterCard icon="options" title="Availability & offers" hint={[f.inStock && 'In stock', f.onSale && 'On sale'].filter(Boolean).join(', ') || 'Any'}>
        <FilterToggle title="In stock only" hint="Hide items that are out of stock." value={f.inStock} onChange={(inStock) => set({ inStock })} />
        <FilterToggle title="On sale only" hint="Show items with a discount." value={f.onSale} onChange={(onSale) => set({ onSale })} />
      </FilterCard>
    </FilterSheetShell>
  );
}

function FilterRow({ active, dim, label, onPress, children }: { active: boolean; dim: boolean; label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} style={dim ? { opacity: 0.45 } : undefined}
      className={cn('flex-row items-center gap-2 px-3 py-2 rounded-xl border', active ? 'bg-primary-soft border-primary' : 'bg-cream border-line')}>
      {children}
      <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={15} color={active ? colors.primary : colors.muted} />
    </Pressable>
  );
}