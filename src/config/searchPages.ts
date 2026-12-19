import { Ionicons } from '@expo/vector-icons';

/** Where a search result opens. Same shape as navigation.navigate(name, params). */
export type SearchTarget = { name: string; params?: Record<string, any> };

/** Same role keys the web uses for its header search. Shared pets are part of the user and doctor roles. */
export type SearchRole = 'user' | 'doctor' | 'store_manager';

export type SearchPage = {
  title: string;
  keywords: string;
  icon: keyof typeof Ionicons.glyphMap;
  go: SearchTarget;
};

/** Targets inside each role's bottom tabs / stack (the tab screens live under a parent route). */
export const ownerTab = (screen: string, params?: object): SearchTarget => ({ name: 'Main', params: { screen, ...(params ? { params } : {}) } });
export const doctorTab = (screen: string, params?: object): SearchTarget => ({ name: 'DoctorMain', params: { screen, ...(params ? { params } : {}) } });
export const smTab = (screen: string, params?: object): SearchTarget => ({ name: 'SMMain', params: { screen, ...(params ? { params } : {}) } });

/**
 * Quick page links shown in search - one list per role, mirroring the web's config/searchPages.js
 * and pointed at the matching mobile screens (typing "orders" shows "My Orders", etc.).
 * A role only ever sees (and can only search) its OWN pages.
 */
export const OWNER_PAGES: SearchPage[] = [
  { title: 'Dashboard', keywords: 'home pets my pets', icon: 'grid-outline', go: ownerTab('Dashboard') },
  { title: 'Pets', keywords: 'my pets pet list', icon: 'paw-outline', go: ownerTab('Dashboard') },
  { title: 'Shared Pets', keywords: 'shared with me collaborator pets owners', icon: 'people-outline', go: { name: 'SharedPets' } },
  { title: 'Care', keywords: 'tasks care plan feeding medicine routine', icon: 'clipboard-outline', go: { name: 'ManageTasks' } },
  { title: 'Calendar', keywords: 'schedule events dates reminders', icon: 'calendar-number-outline', go: { name: 'Calendar' } },
  { title: 'Appointments', keywords: 'vet visit booking consultation', icon: 'calendar-outline', go: ownerTab('Appointments') },
  { title: 'Book Appointment', keywords: 'new appointment schedule vet', icon: 'add-circle-outline', go: { name: 'BookAppointment' } },
  { title: 'Store', keywords: 'shop products food toys buy', icon: 'bag-handle-outline', go: ownerTab('Store') },
  { title: 'My Orders', keywords: 'orders track delivery purchases', icon: 'receipt-outline', go: { name: 'Orders' } },
  { title: 'Cart', keywords: 'checkout basket', icon: 'cart-outline', go: { name: 'Cart' } },
  { title: 'Wishlist', keywords: 'saved favourites favorites', icon: 'heart-outline', go: { name: 'Wishlist' } },
  { title: 'Resell', keywords: 'sell listing marketplace pre-owned', icon: 'pricetag-outline', go: { name: 'Resell' } },
  { title: 'My Listings', keywords: 'resell my listings sell items', icon: 'albums-outline', go: { name: 'MyListings' } },
  { title: 'Resell Chat', keywords: 'resell messages buyer seller', icon: 'chatbubbles-outline', go: { name: 'Chat', params: { tab: 'resell' } } },
  { title: 'Chat', keywords: 'messages doctor', icon: 'chatbubble-outline', go: { name: 'Chat' } },
  { title: 'Notifications', keywords: 'alerts', icon: 'notifications-outline', go: { name: 'Notifications' } },
  { title: 'Settings', keywords: 'profile account language', icon: 'person-outline', go: ownerTab('Settings') },
  { title: 'Subscription', keywords: 'plan upgrade billing pricing', icon: 'diamond-outline', go: ownerTab('Settings', { open: 'subscription' }) },
  { title: 'Documents', keywords: 'upload identity files', icon: 'folder-open-outline', go: ownerTab('Settings', { open: 'documents' }) },
  { title: 'Collaborators', keywords: 'share access family invite co-owner', icon: 'people-circle-outline', go: ownerTab('Settings', { open: 'collaborators' }) },
  { title: 'Contact & Support', keywords: 'help faq support', icon: 'help-buoy-outline', go: ownerTab('Settings', { open: 'support' }) },
];

export const DOCTOR_PAGES: SearchPage[] = [
  { title: 'Dashboard', keywords: 'home overview', icon: 'grid-outline', go: doctorTab('DoctorHome') },
  { title: 'Calendar', keywords: 'schedule dates events month holidays', icon: 'calendar-number-outline', go: { name: 'DoctorCalendar', params: { mode: 'doctor' } } },
  { title: 'Schedule', keywords: 'appointments calendar consultations', icon: 'calendar-outline', go: doctorTab('DoctorSchedule') },
  { title: 'Shared Pets', keywords: 'shared with me collaborator pets owners', icon: 'people-outline', go: { name: 'SharedPets' } },
  { title: 'Prescriptions', keywords: 'medicine medication', icon: 'document-text-outline', go: { name: 'Prescriptions' } },
  { title: 'Medical Records', keywords: 'history diagnosis', icon: 'flask-outline', go: { name: 'MedicalRecords' } },
  { title: 'Follow-ups', keywords: 'followup follow up', icon: 'calendar-number-outline', go: { name: 'FollowUps' } },
  { title: 'Availability', keywords: 'working hours slots', icon: 'time-outline', go: { name: 'Availability' } },
  { title: 'Earnings', keywords: 'income payout revenue', icon: 'trending-up-outline', go: { name: 'Earnings' } },
  { title: 'Chat', keywords: 'messages owners', icon: 'chatbubble-outline', go: { name: 'Chat' } },
  { title: 'Notifications', keywords: 'alerts', icon: 'notifications-outline', go: { name: 'Notifications' } },
  { title: 'Profile', keywords: 'my profile public doctor details', icon: 'person-circle-outline', go: doctorTab('DoctorProfile', { open: 'profile' }) },
  { title: 'Settings', keywords: 'account', icon: 'person-outline', go: doctorTab('DoctorProfile') },
  { title: 'KYC Details', keywords: 'verification identity bank payout', icon: 'shield-checkmark-outline', go: doctorTab('DoctorProfile', { open: 'kyc' }) },
  { title: 'Subscription', keywords: 'plan upgrade billing pricing', icon: 'diamond-outline', go: doctorTab('DoctorProfile', { open: 'subscription' }) },
  { title: 'Documents', keywords: 'upload certificates licence license files', icon: 'folder-open-outline', go: doctorTab('DoctorProfile', { open: 'documents' }) },
  { title: 'Contact & Support', keywords: 'help faq support', icon: 'help-buoy-outline', go: doctorTab('DoctorProfile', { open: 'support' }) },
];

export const STORE_MANAGER_PAGES: SearchPage[] = [
  { title: 'Dashboard', keywords: 'home overview', icon: 'grid-outline', go: smTab('SMHome') },
  { title: 'Orders', keywords: 'shipments delivery customers order', icon: 'receipt-outline', go: { name: 'SMOrders' } },
  { title: 'Products', keywords: 'catalog items', icon: 'cube-outline', go: { name: 'SMProducts' } },
  { title: 'Categories', keywords: 'category', icon: 'albums-outline', go: { name: 'SMCategories' } },
  { title: 'Inventory', keywords: 'stock', icon: 'layers-outline', go: { name: 'SMInventory' } },
  { title: 'Customers', keywords: 'buyers', icon: 'people-outline', go: { name: 'SMCustomers' } },
  { title: 'Reviews', keywords: 'ratings feedback', icon: 'star-outline', go: { name: 'SMReviews' } },
  { title: 'Coupons', keywords: 'offers discounts promotions', icon: 'pricetag-outline', go: { name: 'SMOffers' } },
  { title: 'Reports', keywords: 'analytics export', icon: 'bar-chart-outline', go: { name: 'SMReports' } },
  { title: 'Earnings', keywords: 'income payout revenue', icon: 'trending-up-outline', go: smTab('SMEarnings') },
  { title: 'Notifications', keywords: 'alerts', icon: 'notifications-outline', go: { name: 'Notifications' } },
  { title: 'Settings', keywords: 'profile account', icon: 'person-outline', go: smTab('SMProfile') },
  { title: 'Pickup Address', keywords: 'courier pickup shipping address', icon: 'cube-outline', go: smTab('SMProfile', { open: 'pickup' }) },
  { title: 'KYC Details', keywords: 'verification identity bank payout', icon: 'shield-checkmark-outline', go: smTab('SMProfile', { open: 'kyc' }) },
  { title: 'Subscription', keywords: 'plan upgrade billing pricing', icon: 'diamond-outline', go: smTab('SMProfile', { open: 'subscription' }) },
  { title: 'Documents', keywords: 'upload licence license files', icon: 'folder-open-outline', go: smTab('SMProfile', { open: 'documents' }) },
  { title: 'Contact & Support', keywords: 'help faq support', icon: 'help-buoy-outline', go: smTab('SMProfile', { open: 'support' }) },
];

const PAGES: Record<SearchRole, SearchPage[]> = {
  user: OWNER_PAGES,
  doctor: DOCTOR_PAGES,
  store_manager: STORE_MANAGER_PAGES,
};

export const searchPages = (query: string, role: SearchRole = 'user'): SearchPage[] => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return (PAGES[role] ?? OWNER_PAGES).filter((p) => `${p.title} ${p.keywords}`.toLowerCase().includes(q)).slice(0, 4);
};