// Resell constants + types. Listings come from the API (see services/resell.service.ts and context/ResellContext.tsx).
export const PET_CATEGORIES = ['Dog', 'Cat', 'Bird', 'Aquatic Pet', 'Small Pet', 'Reptile'];
export const PRODUCT_CATEGORIES = ['Food', 'Accessories', 'Toys', 'Medicine', 'Health', 'Grooming', 'Beds', 'Cages', 'Clothing', 'Others'];
export const CONDITIONS = ['New', 'Like New', 'Good', 'Fair', 'Used'] as const;
export const AGE_OPTIONS = ['0-3 Months', '3-6 Months', '6-12 Months', '1-2 Years', '2-5 Years', '5+ Years'];
export const BREED_SUGGESTIONS: Record<string, string[]> = {
  Dog: ['Golden Retriever', 'Labrador Retriever', 'German Shepherd', 'Beagle', 'Pug', 'Shih Tzu', 'Indian Pariah'],
  Cat: ['Persian', 'Siamese', 'Maine Coon', 'British Shorthair', 'Indian Billi', 'Bengal'],
  Bird: ['Budgerigar', 'Cockatiel', 'African Grey', 'Lovebird', 'Canary'],
  'Aquatic Pet': ['Goldfish', 'Betta', 'Guppy', 'Angelfish', 'Koi'],
  'Small Pet': ['Rabbit', 'Hamster', 'Guinea Pig', 'Ferret'],
  Reptile: ['Turtle', 'Iguana', 'Gecko', 'Bearded Dragon', 'Ball Python'],
};
export const CATEGORY_EMOJI: Record<string, string> = {
  Dog: '🐕', Cat: '🐈', Bird: '🦜', 'Aquatic Pet': '🐠', 'Small Pet': '🐇', Reptile: '🦎',
  Food: '🍖', Accessories: '🎀', Toys: '🧸', Medicine: '💊', Health: '🩺', Grooming: '✂️', Beds: '🛏️', Cages: '🏠', Clothing: '👕', Others: '📦',
};
export const SORT_OPTIONS = ['Recommended', 'Price: Low to High', 'Price: High to Low', 'Most Viewed', 'Newest Arrivals'] as const; // same as the web; Recommended = nearest first
/** Distance from the buyer (km) - same ranges as the web. "20+" means farther than 20 km. */
export const DISTANCE_OPTIONS = [
  { value: 'any', label: 'Any distance' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
  { value: '20', label: 'Up to 20 km' },
  { value: '20+', label: 'More than 20 km' },
] as const;
export const withinDistance = (l: { distanceKm?: number }, range: string) =>
  range === 'any' || (typeof l.distanceKm === 'number' && (range === '20+' ? l.distanceKm > 20 : l.distanceKm <= Number(range)));
/** Second row of chips under the "Pets" tab. */
export const PET_SUBTABS: Record<string, string> = { All: 'All', Dogs: 'Dog', Cats: 'Cat', Birds: 'Bird', 'Aquatic Pets': 'Aquatic Pet', 'Small Pets': 'Small Pet', Reptiles: 'Reptile' };
export const SAFETY_TIPS = ['Meet the seller in a public place.', 'Check the item condition before payment.', 'Avoid advance payments.', "Verify the pet's health before you pay.", 'Bring a friend or family member along.'];
export const TABS = ['All', 'Pets', 'Accessories', 'Beds', 'Grooming', 'More'] as const;

export type Condition = (typeof CONDITIONS)[number];
export type Listing = {
  id: string; listingType: 'Pet' | 'Product'; title: string; category: string; breed?: string; age?: string; gender?: 'Male' | 'Female'; brand?: string;
  condition: Condition; price: number; originalPrice?: number; quantity: number; location: string; description: string;
  emoji: string; photos: string[]; sellerId: string; status: 'Available' | 'Sold' | 'Reserved'; isActive: boolean; isFeatured: boolean;
  views: number; favouritesCount: number; createdAt: string;
  latitude?: number; longitude?: number;
  /** Km from the buyer - only set when the list was fetched with the buyer's location. */
  distanceKm?: number;
  /** Set by the API mapper. `sellerId` is "me" for your own listings; `sellerUserId` is always the real user id. */
  customCategory?: string; sellerUserId?: string; seller?: Seller;
};
export type Seller = { id?: string; name: string; emoji: string; image?: string; phone: string; since: string; verified?: boolean; listingsCount?: number; soldCount?: number };
export const timeAgo = (iso: string) => {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600000);
  return h < 1 ? 'Just now' : h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

/** Same labels as web: anything not sold or switched off reads as Available. */
export const displayStatus = (l: Pick<Listing, 'status' | 'isActive'>) => (l.status === 'Sold' ? 'Sold' : l.isActive === false ? 'Inactive' : 'Available');

/** Quick offer chips (5/10/20% off the asking price), as on web. */
export const offerChips = (price: number) => [5, 10, 20].map((pct) => ({ pct, value: Math.round(price * (1 - pct / 100)) }));

/** An offer is valid when it is a positive number. */
export const isValidOffer = (text: string) => { const n = Number(text); return text.trim() !== '' && Number.isFinite(n) && n > 0; };

/** Pre-filled chat message for an offer (same wording as web). */
export const offerMessage = (title: string, amountLabel: string) => `Hi, I'm interested in "${title}". Would you accept ${amountLabel}?`;

const PLUS_CODE = /\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b,?\s*/g;

/** One readable clinic address: name, address, city - pincode, without Google plus codes (web clinicToDestination). */
export const clinicAddressLine = (c?: { clinicName?: string; address?: string; city?: string; pincode?: string | number } | null) =>
  !c ? '' : [c.clinicName, c.address, c.city, c.pincode].filter(Boolean).join(', ').replace(PLUS_CODE, '').replace(/\s{2,}/g, ' ').replace(/,\s*,/g, ',').trim().replace(/,$/, '');

/** Google Maps search link: coordinates when the listing has them, else its location text; '' when neither. */
export const mapsUrl = (l: Pick<Listing, 'latitude' | 'longitude' | 'location'>) => {
  const hasCoords = l.latitude != null && l.longitude != null && Number.isFinite(Number(l.latitude)) && Number.isFinite(Number(l.longitude));
  const q = hasCoords ? `${l.latitude},${l.longitude}` : l.location ? encodeURIComponent(l.location) : '';
  return q ? `https://www.google.com/maps/search/?api=1&query=${q}` : '';
};
