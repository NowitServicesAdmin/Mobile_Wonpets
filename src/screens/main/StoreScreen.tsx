import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, Keyboard, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Empty, T, cn } from '../../components/ui';
import { useRememberedState } from '../../hooks/useRememberedState';
import { Product } from '../../data/mock';
import { CarouselSlide, Category, offersService, productsService } from '../../services/store.service';
import OfferCarousel, { OfferTarget } from '../../components/store/OfferCarousel';
import StoreFilterSheet, { StoreFilters, noStoreFilters, storeFilterCount } from '../../components/store/StoreFilterSheet';
import { SORT_OPTIONS, applyStoreFilters, hasPriceFilter, needsClientFilter, priceRangeLabel, sortStoreItems } from '../../utils/storeFilters';
import PetContactSheet from '../../components/store/PetContactSheet';
import LoadMoreFooter from '../../components/LoadMoreFooter';
import { CategoryRowSkeleton, OfferCarouselSkeleton, ProductGridSkeleton } from '../../components/Skeletons';
import { errorMessage } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { toast } from '../../components/WonPetsAlert';
import { searchByPhoto } from '../../utils/imageSearch';
import PhotoItemChips from '../../components/common/PhotoItemChips';
import { VisualSearchItem } from '../../services/shared.service';
import { Suggestion, useSuggestions } from '../../hooks/useSuggestions';
import SuggestionDropdown from '../../components/common/SuggestionDropdown';
import StoreHeader from '../../components/store/StoreHeader';
import CategoryPills from '../../components/common/CategoryPills';
import { inr } from '../../utils/orders';
import { useAuth } from '../../context/AuthContext';

export function ProductCard({ item, navigation }: { item: Product; navigation: any }) {
  const { wishlist, toggleWishlist, addToCart, cartItems } = useCart();
  const [adding, setAdding] = useState(false);
  const [contact, setContact] = useState(false);
  const out = item.stock < 1;
  const isPet = item.itemType === 'pet';
  const inCart = !isPet && cartItems.some((l) => l.product.id === item.id);
  const blocked = adding || (out && !inCart);
  const action = isPet ? { icon: 'call-outline' as const, label: 'Contact' }
    : inCart ? { icon: 'arrow-forward' as const, label: 'Go to cart' }
    : { icon: 'cart-outline' as const, label: adding ? 'Adding…' : 'Add to cart' };
  const onAction = async () => {
    if (isPet) return setContact(true);
    if (inCart) return navigation.navigate('Cart');
    setAdding(true);
    try { if (await addToCart(item.id)) toast.success('Added to cart'); } finally { setAdding(false); }
  };
  // max-w keeps a lone last item half width; the card uses grow (not flex-1) so its height always comes from its content
  return (
    <View className="flex-1 max-w-[48.5%]">
    <Pressable className="grow bg-white rounded-3xl p-2.5 mb-3 gap-[3px] border border-orange-100 shadow-md shadow-orange-500/20 active:opacity-90" onPress={() => navigation.navigate('ProductDetail', { id: item.id })}>
      <View className="h-[120px] rounded-2xl bg-primary-soft items-center justify-center mb-1.5 overflow-hidden">
        {item.image ? <Image source={{ uri: item.image }} className="w-full h-full" resizeMode="contain" /> : <Text className="text-[56px]">{item.emoji}</Text>}
        <Pressable className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white items-center justify-center" onPress={() => toggleWishlist(item.id)} accessibilityLabel="Favourite">
          <Ionicons name={wishlist.includes(item.id) ? 'heart' : 'heart-outline'} size={16} color={colors.red} />
        </Pressable>
        {item.off > 0 && <View className="absolute top-1.5 left-1.5 bg-red rounded-full px-2 py-[3px]"><Text className="text-white text-[10px] font-extrabold">{item.off}% OFF</Text></View>}
        {!!item.badge && <View className="absolute bottom-1.5 left-1.5 bg-primary rounded-full px-2.5 py-[3px]"><Text className="text-white text-[10px] font-bold">{item.badge}</Text></View>}
        {item.itemType === 'pet' && !!item.gender && (
          <View className="absolute bottom-1.5 right-1.5 flex-row items-center gap-0.5 bg-white/90 rounded-full px-2 py-[3px]">
            <Ionicons name={item.gender === 'Male' ? 'male' : 'female'} size={10} color={item.gender === 'Male' ? colors.blue : colors.pink} />
            <Text className="text-[10px] font-bold text-ink">{item.gender}</Text>
          </View>
        )}
        {out && <View className="absolute inset-0 bg-white/70 items-center justify-center"><Text className="text-red font-extrabold text-xs">Out of stock</Text></View>}
      </View>
      <Text className="text-[10px] font-extrabold tracking-widest text-primary uppercase" numberOfLines={1}>{item.brand ?? item.source}</Text>
      <Text className={T.h3} numberOfLines={1}>{item.name}</Text>
      {/* category + stock, like the web store card */}
      <View className="flex-row items-center gap-1">
        <Text className="text-[10px] text-muted flex-shrink" numberOfLines={1}>{item.itemType === 'pet' ? item.breed || item.category : item.category}</Text>
        <Text className={cn('text-[10px] font-semibold', out ? 'text-red' : 'text-green')}>· {out ? 'Out of Stock' : 'In Stock'}</Text>
      </View>
      <View className="flex-row items-baseline gap-1.5">
        <Text className="text-primary text-[19px] font-black">{inr(item.price)}</Text>
      </View>
      {item.mrp > item.price ? <Text className="text-muted text-[11px]">M.R.P.: <Text className="line-through">{inr(item.mrp)}</Text></Text> : <Text className="text-[11px] text-transparent">.</Text>}
      <View className="flex-row items-center gap-1 mt-0.5">
        {item.reviews > 0
          ? <><Ionicons name="star" size={13} color={colors.yellow} /><Text className={T.small}>{item.rating.toFixed(1)} ({item.reviews})</Text></>
          : <Text className={T.small}>No reviews</Text>}
      </View>
      <Pressable disabled={blocked} onPress={onAction} accessibilityRole="button" accessibilityLabel={action.label}
        className={cn('mt-1.5 h-9 flex-row items-center justify-center gap-1.5 rounded-xl border active:opacity-80', inCart ? 'bg-primary-soft border-primary' : 'bg-primary border-primary', blocked && 'opacity-40')}>
        <Ionicons name={action.icon} size={15} color={inCart ? colors.primary : '#fff'} />
        <Text className={cn('text-[12.5px] font-extrabold', inCart ? 'text-primary' : 'text-white')}>{action.label}</Text>
      </Pressable>
    </Pressable>
    {contact && <PetContactSheet visible productId={item.id} petName={item.name} onClose={() => setContact(false)} />}
    </View>
  );
}

const PAGE_SIZE = 12;

const orderedMainCategories = (categories: Category[]) => [
  ...categories.filter((c) => /^pets?$/i.test(c.name.trim())),
  ...categories.filter((c) => !/^pets?$/i.test(c.name.trim())),
];

export default function StoreScreen({ navigation, route }: any) {
  const { wishlist, cartCount } = useCart();
  const isDoctor = useAuth().user?.role === 'doctor'; // doctors open the store from their app (no resell)
  const mode = 'Store' as 'Store' | 'ReSell'; // the ReSell pill opens the Resell marketplace screen instead of filtering

  // Coming from an offer banner: Store { storeManagerId, onOffer, category } (same params the web uses)
  const offerStore: string | undefined = route?.params?.storeManagerId;
  const offerOnly: boolean = !!offerStore && !!route?.params?.onOffer;
  const offerCategory: string | undefined = route?.params?.category;

  const initialQ: string = route?.params?.q ?? ''; // set when another screen (e.g. the product page) hands over a search
  // search + filters are remembered, so opening a product and coming back (or leaving the screen and
  // returning) keeps them; they only clear when the user taps Clear. A one-off offer view isn't remembered.
  const remember = !offerStore;
  const [q, setQ] = useRememberedState('store:q', initialQ, remember);
  const [search, setSearch] = useState(q.trim());
  const [filters, setFilters] = useRememberedState<StoreFilters>('store:filters', noStoreFilters, remember);
  const [sheet, setSheet] = useState(false);
  const [allCats, setAllCats] = useState<Category[]>([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [slides, setSlides] = useState<CarouselSlide[]>([]);
  const [slidesLoading, setSlidesLoading] = useState(true);
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [scanning, setScanning] = useState(false); // "search by photo" in progress
  const [photo, setPhoto] = useState<{ term: string; items: VisualSearchItem[] } | null>(null); // everything spotted in the last photo
  const reqId = useRef(0);
  const listRef = useRef<FlatList<Product>>(null);

  const mains = useMemo(() => allCats.filter((c) => !c.parent), [allCats]);
  const orderedMains = useMemo(() => orderedMainCategories(mains), [mains]);
  const subs = useMemo(() => (filters.cat ? allCats.filter((c) => c.parent === filters.cat) : []), [allCats, filters.cat]);
  // a sub-category narrows its parent; otherwise the main category
  const categoryId = filters.sub || filters.cat || undefined;
  // min price / rating / discount / seller / stock / sort are applied on the phone (like the web), so they need the whole list at once
  const clientSide = needsClientFilter(filters);

  const loadMeta = useCallback(() => {
    setCatsLoading(true); setSlidesLoading(true);
    productsService.categories().then(setAllCats, () => {}).finally(() => setCatsLoading(false));
    offersService.carousel().then(setSlides, () => setSlides([])).finally(() => setSlidesLoading(false));
  }, []);
  useEffect(() => { loadMeta(); }, [loadMeta]);

  // a new search handed over by another screen
  useEffect(() => { const t: string | undefined = route?.params?.q; if (t != null) { setQ(t); setSearch(t.trim()); Keyboard.dismiss(); } }, [route?.params?.q]);

  // suggestions while typing - store products only (the same /products/store list the grid uses)
  const sg = useSuggestions(q, async (term): Promise<Suggestion[]> => {
    const r = await productsService.list({ page: 1, limit: 6, search: term, storeManagerId: offerStore });
    return r.items.map((p) => ({ id: p.id, title: p.name, subtitle: `${inr(p.price)}${p.category ? ` · ${p.category}` : ''}`, image: p.image, emoji: p.emoji }));
  });
  const pickSuggestion = (s: Suggestion) => { sg.hide(); Keyboard.dismiss(); navigation.navigate('ProductDetail', { id: s.id }); };
  const runSearch = () => { sg.hide(); Keyboard.dismiss(); setSearch(q.trim()); toTop(); };

  // wait for the user to stop typing before searching
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 400); return () => clearTimeout(t); }, [q]);

  // an offer can point at a main or a sub category - select it (and its parent) once categories are known
  useEffect(() => {
    if (!offerCategory || !allCats.length) return;
    const c = allCats.find((x) => x.id === offerCategory);
    if (!c) return;
    setFilters((f) => ({ ...f, cat: c.parent || c.id, sub: c.parent ? c.id : null }));
  }, [offerCategory, allCats]);

  // page 1 replaces the list (new search / filter); later pages are appended as the user scrolls
  const load = useCallback(async (p: number, append = false) => {
    const id = ++reqId.current;
    if (append) { setLoadingMore(true); setMoreFailed(false); }
    else { setLoading(true); setLoadingMore(false); setMoreFailed(false); setFailed(false); }
    try {
      const r = await productsService.list({
        page: p, limit: clientSide ? 200 : PAGE_SIZE, search, category: categoryId,
        storeManagerId: offerStore, onOffer: offerOnly || filters.onSale,
      });
      if (id !== reqId.current) return; // a newer request replaced this one
      setItems((prev) => (append ? [...prev, ...r.items.filter((n) => !prev.some((x) => x.id === n.id))] : r.items));
      setPage(r.page); setTotalPages(r.totalPages); setTotal(r.total);
    } catch (e) {
      if (id !== reqId.current) return;
      if (append) { setMoreFailed(true); toast.error(errorMessage(e)); }
      else { setItems([]); setFailed(true); toast.error(errorMessage(e)); }
    } finally { if (id === reqId.current) { setLoading(false); setLoadingMore(false); } }
  }, [search, categoryId, filters.onSale, offerStore, offerOnly, clientSide]);
  // any change to search / filters starts again from page 1
  useEffect(() => { load(1); }, [load]);

  const hasMore = page < totalPages;
  const loadMore = useCallback(() => {
    if (clientSide || loading || loadingMore || moreFailed || !hasMore) return;
    load(page + 1, true);
  }, [loading, loadingMore, moreFailed, hasMore, page, load]);

  const toTop = () => listRef.current?.scrollToOffset({ offset: 0, animated: true });
  const applyFilters = (f: StoreFilters) => { setFilters(f); toTop(); };
  const clearAll = () => { setFilters(noStoreFilters); setQ(''); if (offerStore) navigation.setParams({ storeManagerId: undefined, onOffer: undefined, category: undefined }); };

  // camera icon: take / pick a photo, the backend returns a term that really exists in the store
  const photoSearch = async () => {
    if (scanning) return;
    setScanning(true);
    const r = await searchByPhoto('store');
    setScanning(false);
    if (!r) return;
    setFilters(noStoreFilters); // clear anything that would hide the match
    if (offerStore) navigation.setParams({ storeManagerId: undefined, onOffer: undefined, category: undefined });
    setQ(r.searchTerm);
    setSearch(r.searchTerm); // no need to wait for the typing debounce
    setPhoto({ term: r.searchTerm, items: r.items ?? [] });
    toTop();
  };

  // tap another item that was in the photo
  const pickPhotoItem = (it: VisualSearchItem) => {
    setFilters(noStoreFilters);
    setQ(it.searchTerm);
    setSearch(it.searchTerm);
    setPhoto((p) => (p ? { ...p, term: it.searchTerm } : p));
    toTop();
  };

  const openOffer = (t: OfferTarget) => {
    if (t.kind === 'product') return navigation.navigate('ProductDetail', { id: t.id });
    if (t.kind === 'products') return navigation.navigate('OfferProducts', { ids: t.ids, title: t.title });
    // store / category: filter this screen (a plain store link just opens the store with that manager's products)
    setQ('');
    navigation.setParams({ storeManagerId: t.storeManagerId, onOffer: t.storeManagerId ? true : undefined, category: t.kind === 'category' ? t.category : undefined });
    if (t.kind !== 'category') setFilters(noStoreFilters);
    toTop();
  };

  const filterCount = storeFilterCount(filters);
  const hasAnything = filterCount > 0 || !!search || !!offerStore;
  const storeName = items[0]?.source;
  const shown = useMemo(() => (clientSide ? sortStoreItems(applyStoreFilters(items, filters), filters.sort) : items), [clientSide, items, filters]);
  const shownTotal = clientSide ? shown.length : total;
  const activeCatName = allCats.find((c) => c.id === filters.cat)?.name;
  const heading = offerStore ? (offerOnly ? 'Products on Offer' : 'Store Products') : filters.sub ? allCats.find((c) => c.id === filters.sub)?.name : activeCatName ?? 'All Listings';

  return (
    <View className="flex-1 bg-cream">
      <StoreHeader
        navigation={navigation}
        onBack={isDoctor && navigation.getState?.()?.type !== 'tab' ? () => navigation.goBack() : undefined}
        actions={[
          { icon: 'clipboard-outline', label: 'My orders', onPress: () => navigation.navigate('Orders') },
          { icon: 'heart-outline', label: 'Favourites', onPress: () => navigation.navigate('Wishlist'), badge: wishlist.length },
          { icon: 'cart-outline', label: 'Cart', onPress: () => navigation.navigate('Cart'), badge: cartCount },
        ]}
        search={{ value: q, onChangeText: (t) => { setQ(t); sg.show(); }, onFocus: sg.show, onSubmit: runSearch, onCamera: photoSearch, scanning }}
        suggestions={sg.visible ? <SuggestionDropdown label="Store" items={sg.items} loading={sg.loading} query={q} onPick={pickSuggestion} onSeeAll={runSearch} /> : undefined}
      />
      <FlatList
        ref={listRef}
        className="flex-1 bg-cream"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="p-4 pb-8"
        columnWrapperClassName="gap-3"
        numColumns={2}
        removeClippedSubviews={false} // Android can misplace grid rows after more are appended
        data={loading ? [] : shown}
        keyExtractor={(p) => p.id}
        refreshing={refreshing}
        onRefresh={async () => { setRefreshing(true); loadMeta(); await load(1); setRefreshing(false); }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={loading || failed ? undefined : <LoadMoreFooter loading={loadingMore} hasMore={clientSide ? false : hasMore} failed={moreFailed} onRetry={loadMore} total={shownTotal} noun="items" />}
        ListEmptyComponent={
          loading ? <ProductGridSkeleton count={6} />
          : failed ? <Empty emoji="📡" title="Couldn't load the store" body="Check your connection and pull down to try again." />
          : <Empty emoji="🔍" title="Nothing found" body={hasAnything ? 'Try a different search, or clear the filters.' : 'There are no listings yet.'} />
        }
        ListHeaderComponent={
          <View className="gap-3 mb-3">
            {photo && <PhotoItemChips items={photo.items} activeTerm={photo.term} query={q} onPick={pickPhotoItem} />}

            <View className="flex-row items-center gap-2.5">
              <View className="flex-row bg-white border border-line rounded-full p-1">
                {(isDoctor ? (['Store'] as const) : (['Store', 'ReSell'] as const)).map((m) => (
                  <Pressable key={m} onPress={() => (m === 'ReSell' ? navigation.navigate('Resell') : undefined)} className={cn('px-[18px] py-1.5 rounded-full', mode === m && 'bg-primary')}>
                    <Text className={cn('font-extrabold', mode === m ? 'text-white' : 'text-muted')}>{m}</Text>
                  </Pressable>
                ))}
              </View>
              <View className="flex-1" />
              <Pressable onPress={() => setSheet(true)} accessibilityLabel="Filters" className={cn('flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 active:bg-primary-soft', filterCount > 0 ? 'bg-primary-soft border-primary' : 'bg-white border-line')}>
                <Ionicons name="options-outline" size={17} color={colors.primary} />
                <Text className="font-bold text-primary-dark text-[13px]">Filters{filterCount > 0 ? ` (${filterCount})` : ''}</Text>
              </Pressable>
            </View>

            {slidesLoading ? <OfferCarouselSkeleton /> : <OfferCarousel slides={slides} onOpen={openOffer} />}

            {!!offerStore && (
              <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-200 bg-primary-soft px-4 py-3">
                <Text className="text-sm text-ink flex-shrink">Showing {offerOnly ? 'products on offer' : 'products'} from <Text className="font-bold text-primary-dark">{storeName || 'this store'}</Text></Text>
                <Pressable onPress={clearAll}><Text className="text-sm font-bold text-primary">View all</Text></Pressable>
              </View>
            )}

            {catsLoading ? <CategoryRowSkeleton /> : (
              <CategoryPills
                items={[{ id: '', name: 'All' }, ...orderedMains]}
                activeId={filters.cat ?? ''}
                onPress={(id) => setFilters((f) => ({ ...f, cat: id && f.cat !== id ? id : null, sub: null }))}
              />
            )}

            {subs.length > 0 && (
              <CategoryPills sub items={[{ id: '', name: 'All' }, ...subs]} activeId={filters.sub ?? ''} onPress={(id) => setFilters((f) => ({ ...f, sub: id || null }))} />
            )}

            {(hasPriceFilter(filters) || filters.onSale || filters.minRating > 0 || filters.minDiscount > 0 || filters.stores.length > 0 || filters.inStock || filters.sort !== 'recommended') && (
              <View className="flex-row flex-wrap gap-2">
                {([
                  hasPriceFilter(filters) && { k: 'price', label: priceRangeLabel(filters), off: { minPrice: 0, maxPrice: 0 } },
                  filters.minRating > 0 && { k: 'rating', label: `${filters.minRating}★ & up`, off: { minRating: 0 } },
                  filters.minDiscount > 0 && { k: 'discount', label: `${filters.minDiscount}% off or more`, off: { minDiscount: 0 } },
                  ...filters.stores.map((st) => ({ k: `store-${st}`, label: st, off: { stores: filters.stores.filter((x) => x !== st) } })),
                  filters.inStock && { k: 'stock', label: 'In stock', off: { inStock: false } },
                  filters.onSale && { k: 'sale', label: 'On sale', off: { onSale: false } },
                  filters.sort !== 'recommended' && { k: 'sort', label: `Sort: ${SORT_OPTIONS.find((o) => o.value === filters.sort)?.label ?? ''}`, off: { sort: 'recommended' as const } },
                ].filter(Boolean) as { k: string; label: string; off: Partial<StoreFilters> }[]).map((t) => (
                  <Pressable key={t.k} onPress={() => setFilters((f) => ({ ...f, ...t.off }))} accessibilityLabel={`Remove ${t.label}`} className="flex-row items-center gap-1 bg-primary-soft rounded-full px-3 py-1.5">
                    <Text className="text-xs font-bold text-primary-dark">{t.label}</Text><Ionicons name="close" size={13} color={colors.primaryDark} />
                  </Pressable>
                ))}
              </View>
            )}

            <View className="flex-row items-baseline justify-between">
              <Text className={T.h2}>{heading}</Text>
              <View className="flex-row items-baseline gap-3">
                {filterCount > 0 && <Pressable hitSlop={8} onPress={() => setFilters(noStoreFilters)}><Text className="text-primary font-bold text-[13px]">Clear filters</Text></Pressable>}
                {!loading && !failed && <Text className={T.small}>{shownTotal} {shownTotal === 1 ? 'item' : 'items'}</Text>}
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => <ProductCard item={item} navigation={navigation} />}
      />
      <StoreFilterSheet visible={sheet} value={filters} categories={allCats} items={items} storeManagerId={offerStore} onClose={() => setSheet(false)} onApply={applyFilters} />
    </View>
  );
}