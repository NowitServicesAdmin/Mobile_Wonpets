// Amazon-style filtering for the Store screen - the same rules as the web Store page:
// every filter is applied together, and each option (seller, rating, discount) gets a live count
// that ignores its own selection, so the shopper can see what one more tap would give them.
import { Product } from '../data/mock';
import { formatMoney } from './region';

export const RATING_OPTIONS = [4, 3, 2, 1];
export const DISCOUNT_OPTIONS = [10, 25, 35, 50];
export const PRICE_STEPS = [500, 1000, 2500, 5000, 10000, 25000];

export type StoreSort = 'recommended' | 'price-asc' | 'price-desc' | 'rating' | 'discount' | 'newest';
export const SORT_OPTIONS: { value: StoreSort; label: string }[] = [
  { value: 'recommended', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Avg. Customer Review' },
  { value: 'discount', label: 'Discount: High to Low' },
  { value: 'newest', label: 'Newest Arrivals' },
];

export type StoreFilters = {
  /** main category id (null = all) */
  cat: string | null;
  /** sub-category id under `cat` (null = all of that category) */
  sub: string | null;
  /** 0 = no lower limit */
  minPrice: number;
  /** 0 = no upper limit */
  maxPrice: number;
  /** 0 = any rating */
  minRating: number;
  /** 0 = any discount */
  minDiscount: number;
  /** selected seller / store names */
  stores: string[];
  inStock: boolean;
  onSale: boolean;
  sort: StoreSort;
};

export const noStoreFilters: StoreFilters = {
  cat: null, sub: null, minPrice: 0, maxPrice: 0, minRating: 0, minDiscount: 0, stores: [], inStock: false, onSale: false, sort: 'recommended',
};

export const hasPriceFilter = (f: StoreFilters) => f.minPrice > 0 || f.maxPrice > 0;

/** Number shown on the Filters button (sort is not a filter). */
export const storeFilterCount = (f: StoreFilters) =>
  (f.cat ? 1 : 0) + (hasPriceFilter(f) ? 1 : 0) + (f.minRating ? 1 : 0) + (f.minDiscount ? 1 : 0) + f.stores.length + (f.inStock ? 1 : 0) + (f.onSale ? 1 : 0);

/** Filters that are applied on the phone (everything the API can't do) - or a non-default sort. */
export const needsClientFilter = (f: StoreFilters) =>
  f.minPrice > 0 || f.maxPrice > 0 || f.minRating > 0 || f.minDiscount > 0 || f.stores.length > 0 || f.inStock || f.sort !== 'recommended';

export const priceLabel = (n: number) => `Under ${formatMoney(n)}`;
export const priceRangeLabel = (f: StoreFilters) =>
  f.minPrice > 0 && f.maxPrice > 0 ? `${formatMoney(f.minPrice)} – ${formatMoney(f.maxPrice)}`
  : f.minPrice > 0 ? `Over ${formatMoney(f.minPrice)}` : priceLabel(f.maxPrice);

type Skip = 'price' | 'rating' | 'discount' | 'stores' | 'stock';

/** Applies every filter except the ones named in `skip`. */
export const applyStoreFilters = (items: Product[], f: StoreFilters, skip: Skip[] = []): Product[] =>
  items.filter((p) => {
    if (!skip.includes('price')) {
      if (f.minPrice > 0 && p.price < f.minPrice) return false;
      if (f.maxPrice > 0 && p.price > f.maxPrice) return false;
    }
    if (!skip.includes('rating') && f.minRating && p.rating < f.minRating) return false;
    if (!skip.includes('discount') && f.minDiscount && (p.off || 0) < f.minDiscount) return false;
    if (!skip.includes('stores') && f.stores.length > 0 && !f.stores.includes(p.source)) return false;
    if (!skip.includes('stock') && f.inStock && !(p.stock > 0)) return false;
    return true;
  });

/** Counts shown next to each option in the filter sheet. */
export const buildFacets = (items: Product[], f: StoreFilters) => {
  const counts = new Map<string, number>();
  items.forEach((p) => { if (!counts.has(p.source)) counts.set(p.source, 0); });
  applyStoreFilters(items, f, ['stores']).forEach((p) => counts.set(p.source, (counts.get(p.source) || 0) + 1));
  const stores = [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .filter((s) => s.count > 0 || f.stores.includes(s.label))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const forRating = applyStoreFilters(items, f, ['rating']);
  const rating: Record<number, number> = {};
  RATING_OPTIONS.forEach((n) => { rating[n] = forRating.filter((p) => p.rating >= n).length; });

  const forDiscount = applyStoreFilters(items, f, ['discount']);
  const discount: Record<number, number> = {};
  DISCOUNT_OPTIONS.forEach((n) => { discount[n] = forDiscount.filter((p) => (p.off || 0) >= n).length; });

  return { stores, rating, discount };
};

export const sortStoreItems = (items: Product[], sort: StoreSort): Product[] => {
  const list = [...items];
  const time = (p: Product) => (p.createdAt ? new Date(p.createdAt).getTime() || 0 : 0);
  switch (sort) {
    case 'price-asc': return list.sort((a, b) => a.price - b.price);
    case 'price-desc': return list.sort((a, b) => b.price - a.price);
    case 'rating': return list.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    case 'discount': return list.sort((a, b) => (b.off || 0) - (a.off || 0));
    case 'newest': return list.sort((a, b) => time(b) - time(a));
    default: return list;
  }
};