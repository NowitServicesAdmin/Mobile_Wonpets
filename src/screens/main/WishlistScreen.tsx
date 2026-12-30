import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { Empty, cn } from '../../components/ui';
import SearchBar from '../../components/common/SearchBar';
import { useCart } from '../../context/CartContext';
import { ProductCard } from './StoreScreen';
import { WishlistSkeleton } from '../../components/Skeletons';
import type { Product } from '../../data/mock';

// same five options as the web wishlist "Sort by" (mobile drops the web list/grid toggle: it is always a 2-column grid)
export const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'priceLow', label: 'Price ↑' },
  { key: 'priceHigh', label: 'Price ↓' },
  { key: 'nameAZ', label: 'A-Z' },
  { key: 'nameZA', label: 'Z-A' },
];

export function filterSortWishlist(list: Product[], search: string, sort: string): Product[] {
  const q = search.trim().toLowerCase();
  const out = list.filter((p) => !q || p.name.toLowerCase().includes(q));
  const byName = (a: Product, b: Product) => a.name.localeCompare(b.name);
  if (sort === 'priceLow') out.sort((a, b) => a.price - b.price);
  else if (sort === 'priceHigh') out.sort((a, b) => b.price - a.price);
  else if (sort === 'nameAZ') out.sort(byName);
  else if (sort === 'nameZA') out.sort((a, b) => byName(b, a));
  else out.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')); // newest first
  return out;
}

export default function WishlistScreen({ navigation }: any) {
  const { wishlist, wishlistProducts, loaded } = useCart();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const saved = useMemo(() => wishlistProducts.filter((p) => wishlist.includes(p.id)), [wishlistProducts, wishlist]);
  const list = useMemo(() => filterSortWishlist(saved, search, sort), [saved, search, sort]);
  if (!loaded.wishlist) return <WishlistSkeleton />;
  return (
    <FlatList className="flex-1 bg-cream" contentContainerClassName="p-4 pb-8" columnWrapperClassName="gap-3" numColumns={2} removeClippedSubviews={false} data={list} keyExtractor={(p) => p.id}
      ListHeaderComponent={saved.length ? (
        <View className="gap-3 mb-3">
          <SearchBar value={search} onChangeText={setSearch} placeholder={`Search your ${saved.length} saved item${saved.length !== 1 ? 's' : ''}`} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-4">
            {SORTS.map((o) => (
              <Pressable key={o.key} onPress={() => setSort(o.key)} className={cn('px-3.5 py-2 rounded-full border', sort === o.key ? 'bg-primary border-primary' : 'bg-white border-line')}>
                <Text className={cn('font-bold text-xs', sort === o.key ? 'text-white' : 'text-ink')}>{o.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : undefined}
      ListEmptyComponent={saved.length
        ? <Empty emoji="🔍" title="No matches" body="Try a different search." />
        : <Empty emoji="💔" title="No favourites yet" body="Tap the heart on any product to save it here." />}
      renderItem={({ item }) => <ProductCard item={item} navigation={navigation} />} />
  );
}