import { SearchRole, SearchTarget, doctorTab, ownerTab, smTab } from '../config/searchPages';

const tab = (screen: string): SearchTarget => ownerTab(screen);

const parseQuery = (qs: string) => {
  const out: Record<string, string> = {};
  qs.split('&').forEach((pair) => {
    if (!pair) return;
    const [k, v = ''] = pair.split('=');
    out[decodeURIComponent(k)] = decodeURIComponent(v);
  });
  return out;
};

/** Where an image-search "next step" opens (web ImageResultNextSteps). null = not available on mobile. */
export function imageStepTarget(step: { type: string; params?: Record<string, string> }): SearchTarget | null {
  const p = step.params || {};
  switch (step.type) {
    case 'store': return ownerTab('Store', { q: p.q || '' });
    case 'resell': return { name: 'Resell', params: { q: p.q || '' } };
    case 'add_to_store': return { name: 'SMProductForm', params: { itemType: p.itemType === 'pet' ? 'pet' : 'product', name: p.name || '', breed: p.breed || '', category: p.categoryId || '' } };
    case 'find_doctor': return { name: 'BookAppointment', params: p.urgency === 'high' ? { mode: 'Emergency' } : undefined };
    default: return null;
  }
}

/** Settings ?focus= / ?tab= hint -> the section key the mobile settings screens open with { open }. */
export function settingsSection(q: Record<string, string>): string | null {
  const hint = (q.focus || q.tab || q.section || q.open || q.view || '').toLowerCase();
  if (!hint) return null;
  if (hint.includes('shared')) return 'shared';
  if (hint.includes('collab')) return 'collaborators';
  if (hint.includes('subscri') || hint.includes('plan') || hint.includes('billing')) return 'subscription';
  if (hint.includes('doc')) return 'documents';
  if (hint.includes('kyc')) return 'kyc';
  if (hint.includes('pickup')) return 'pickup';
  if (hint.includes('notif')) return 'notifications';
  if (hint.includes('invite')) return 'invite';
  if (hint.includes('faq')) return 'faq';
  if (hint.includes('support') || hint.includes('contact')) return 'support';
  if (hint.includes('profile') || hint.includes('additional')) return 'profile';
  return null;
}

/** Owner (pet parent): web /owner/* routes. */
function resolveOwner(path?: string): SearchTarget | null {
  if (!path) return null;
  const [rawPath, qs = ''] = path.split('#')[0].split('?');
  const p = rawPath.replace(/\/+$/, '');
  const q = parseQuery(qs);
  let m: RegExpMatchArray | null;

  if ((m = p.match(/^\/owner\/dashboard\/pets\/([^/]+)$/))) return { name: 'PetProfile', params: { id: m[1] } };
  // pet pages moved to /owner/pets/:id; shared pets (and the old shared dashboard / overview) are listed on the Pets page = the dashboard
  if (p === '/owner/pets/shared/chat') return { name: 'Chat', params: { tab: 'collab', ...(q.ownerId ? { ownerId: q.ownerId } : {}) } };
  // a shared pet opens its shared page; the list itself is part of the dashboard (the web lists them on the Pets page)
  if ((m = p.match(/^\/owner\/pets\/shared\/pets\/([^/]+)\/([^/]+)$/))) return { name: 'SharedPets', params: { ownerId: m[1], petId: m[2] } };
  if (p === '/owner/pets' || p === '/owner/pets/shared' || p === '/owner/pets/shared/overview') return tab('Dashboard');
  if ((m = p.match(/^\/owner\/pets\/([^/]+)$/))) return { name: 'PetProfile', params: { id: m[1] } };
  if (p === '/owner/care') return { name: 'ManageTasks' };
  if (p === '/owner/calendar') return /^\d{4}-\d{2}-\d{2}$/.test(q.date || '') ? { name: 'Calendar', params: { date: q.date } } : { name: 'Calendar' };
  if ((m = p.match(/^\/owner\/store\/product\/([^/]+)$/))) return { name: 'ProductDetail', params: { id: m[1] } };
  if ((m = p.match(/^\/owner\/store\/resell\/product\/([^/]+)$/))) return { name: 'ListingDetail', params: { id: m[1] } };
  if (p === '/owner/store/resell/mylisting') return { name: 'MyListings' };
  if (p === '/owner/store/resell') return { name: 'Resell' };
  if (p === '/owner/store/resell-chat') return { name: 'Chat', params: { tab: 'resell' } };
  if ((m = p.match(/^\/owner\/store\/orders\/([^/]+)$/))) return { name: 'OrderDetail', params: { id: m[1] } };
  if (p === '/owner/store/orders') return q.orderId ? { name: 'OrderDetail', params: { id: q.orderId } } : { name: 'Orders' };
  if (p === '/owner/store/wishlist') return { name: 'Wishlist' };
  if (p === '/owner/store/cart' || p === '/owner/store/checkout') return { name: 'Cart' };
  if (p === '/owner/store') return tab('Store');
  if (p === '/owner/appointments/book') return { name: 'BookAppointment' };
  if (p === '/owner/appointments') return q.appointmentId ? { name: 'AppointmentDetail', params: { id: q.appointmentId } } : tab('Appointments');
  if ((m = p.match(/^\/owner\/appointments\/call\/([^/]+)$/))) return { name: 'AppointmentDetail', params: { id: m[1] } };
  if (p === '/owner/dashboard/chat') return { name: 'Chat' };
  if (p === '/owner/notifications') return { name: 'Notifications' };
  if (p === '/owner/settings') {
    // web links like /owner/settings?focus=collaborators -> open that Profile section
    const key = settingsSection(q);
    return key ? { name: 'Main', params: { screen: 'Settings', params: { open: key, at: Date.now() } } } : tab('Settings');
  }
  if (p === '/owner/dashboard') return tab('Dashboard');
  return null;
}

/** Doctor: web /doctor/* routes (the server only returns the signed-in doctor's own pages and patients). */
function resolveDoctor(path?: string): SearchTarget | null {
  if (!path) return null;
  const [rawPath, qs = ''] = path.split('#')[0].split('?');
  const p = rawPath.replace(/\/+$/, '');
  const q = parseQuery(qs);
  let m: RegExpMatchArray | null;

  if ((m = p.match(/^\/doctor\/dashboard\/patients\/([^/]+)$/))) return { name: 'PatientDetail', params: { petId: m[1] } };
  // the mobile medical-records list has no per-pet filter, so a pet's records open on that patient
  if ((m = p.match(/^\/doctor\/dashboard\/medical-records\/([^/]+)$/))) return { name: 'PatientDetail', params: { petId: m[1] } };
  if ((m = p.match(/^\/doctor\/schedule\/call\/([^/]+)$/))) return { name: 'DoctorAppointment', params: { id: m[1] } };
  if (p === '/doctor/schedule') return q.appointmentId ? { name: 'DoctorAppointment', params: { id: q.appointmentId } } : doctorTab('DoctorSchedule');
  // pets owners shared with this doctor (web side-nav "Shared Pets")
  if ((m = p.match(/^\/doctor\/shared\/pets\/([^/]+)\/([^/]+)$/))) return { name: 'SharedPets', params: { ownerId: m[1], petId: m[2] } };
  if (p === '/doctor/shared' || p === '/doctor/shared/overview') return { name: 'SharedPets' };
  if (p === '/doctor/shared/chat') return { name: 'Chat', params: { tab: 'collab', ...(q.ownerId ? { ownerId: q.ownerId } : {}) } };
  if (p === '/doctor/dashboard/patients') return doctorTab('DoctorHome'); // the Patients tab is gone
  if (p === '/doctor/dashboard/prescriptions') return { name: 'Prescriptions' };
  if (p === '/doctor/dashboard/medical-records') return { name: 'MedicalRecords' };
  if (p === '/doctor/dashboard/followups') return { name: 'FollowUps' };
  if (p === '/doctor/dashboard/availability-schedule') return { name: 'Availability' };
  if (p === '/doctor/earnings') return { name: 'Earnings' };
  if (p === '/doctor/chat' || p === '/doctor/dashboard/chat') return { name: 'Chat' };
  if (p === '/doctor/notifications') return { name: 'Notifications' };
  // web /doctor/store/* is the owner store without resell
  if ((m = p.match(/^\/doctor\/store\/product\/([^/]+)$/))) return { name: 'ProductDetail', params: { id: m[1] } };
  if ((m = p.match(/^\/doctor\/store\/orders\/([^/]+)$/))) return { name: 'OrderDetail', params: { id: m[1] } };
  if (p === '/doctor/store/orders') return q.orderId ? { name: 'OrderDetail', params: { id: q.orderId } } : { name: 'Orders' };
  if (p === '/doctor/store/wishlist') return { name: 'Wishlist' };
  if (p === '/doctor/store/cart' || p === '/doctor/store/checkout') return { name: 'Cart' };
  if (p === '/doctor/store') return { name: 'Store', params: q.q ? { q: q.q } : undefined };
  if (p === '/doctor/calendar') return { name: 'DoctorCalendar', params: { mode: 'doctor', ...(q.date ? { date: q.date } : {}) } };
  if (p === '/doctor/settings' || p === '/doctor/profile') {
    const key = p === '/doctor/profile' ? 'profile' : settingsSection(q);
    return key ? doctorTab('DoctorProfile', { open: key, at: Date.now() }) : doctorTab('DoctorProfile');
  }
  if (p === '/doctor/dashboard') return doctorTab('DoctorHome');
  return null;
}

/** Store manager: web /storemanager/* routes. */
function resolveStoreManager(path?: string): SearchTarget | null {
  if (!path) return null;
  const [rawPath, qs = ''] = path.split('#')[0].split('?');
  const p = rawPath.replace(/\/+$/, '');
  const q = parseQuery(qs);

  // current web routes (the /management/* ones are older links still found in notifications)
  if (p === '/storemanager/orders') return q.orderId ? { name: 'SMOrderDetail', params: { id: q.orderId } } : { name: 'SMOrders' };
  if (p === '/storemanager/products') return q.productId ? { name: 'SMProductForm', params: { id: q.productId } } : { name: 'SMProducts' };
  if (p === '/storemanager/reviews') return { name: 'SMReviews' };
  if (p === '/storemanager/coupons') return { name: 'SMOffers' };
  if (p === '/storemanager/earnings/reports') return { name: 'SMReports' };
  if (p === '/storemanager/management/orders') return q.orderId ? { name: 'SMOrderDetail', params: { id: q.orderId } } : { name: 'SMOrders' };
  if (p === '/storemanager/management/products') return q.productId ? { name: 'SMProductForm', params: { id: q.productId } } : { name: 'SMProducts' };
  if (p === '/storemanager/management/categories') return { name: 'SMCategories' };
  if (p === '/storemanager/management/inventory') return { name: 'SMInventory' };
  if (p === '/storemanager/management/customers') return { name: 'SMCustomers' };
  if (p === '/storemanager/management/reviews') return { name: 'SMReviews' };
  if (p === '/storemanager/management/offers') return { name: 'SMOffers' };
  if (p === '/storemanager/management/reports') return { name: 'SMReports' };
  if (p === '/storemanager/management') return smTab('SMManage');
  if (p === '/storemanager/earnings') return smTab('SMEarnings');
  if (p === '/storemanager/notifications') return { name: 'Notifications' };
  if (p === '/storemanager/settings') {
    const key = settingsSection(q);
    return key ? smTab('SMProfile', { open: key, at: Date.now() }) : smTab('SMProfile');
  }
  if (p === '/storemanager/dashboard') return smTab('SMHome');
  return null;
}

/**
 * Search results come back from the server as WEB routes (e.g. /owner/store/product/123 or /doctor/dashboard/patients/42).
 * This turns one into the mobile screen that shows the same thing for the signed-in role.
 * Returns null when the web page has no mobile screen.
 */
export function resolveSearchTarget(path?: string, role: SearchRole = 'user'): SearchTarget | null {
  switch (role) {
    case 'doctor': return resolveDoctor(path);
    case 'store_manager': return resolveStoreManager(path);
    default: return resolveOwner(path);
  }
}