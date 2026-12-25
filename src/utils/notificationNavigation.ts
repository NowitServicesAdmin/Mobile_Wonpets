import type { SearchTarget } from '../config/searchPages';
import { resolveSearchTarget } from './searchTarget';

const ensureLeadingSlash = (url: string) => (url.startsWith('/') ? url : `/${url}`);
const getQuery = (url: string) => (url.includes('?') ? url.slice(url.indexOf('?')) : '');
const param = (url: string, key: string) => {
  const m = new RegExp(`[?&]${key}=([^&#]+)`).exec(url);
  return m ? decodeURIComponent(m[1]) : null;
};


export function getNotificationTarget(actionUrl?: string | null): SearchTarget | null {
  if (!actionUrl || /^https?:\/\//i.test(actionUrl)) return null;
  let url = ensureLeadingSlash(actionUrl);

  // Legacy scheduler link: appointments/:id
  const legacyAppt = /^\/appointments\/([^/?#]+)/i.exec(url);
  if (legacyAppt) url = `/owner/appointments?open=appointment&appointmentId=${legacyAppt[1]}`;

  // Legacy relative chat links ("dashboard/chat?..." / "chat?...") -> owner chat
  if (/^\/(dashboard\/chat|chat)(\?|$)/.test(url)) url = `/owner/dashboard/chat${getQuery(url)}`;

  // Legacy medicine-reminder link: no /owner/schedule page, it lives on the dashboard
  if (/^\/owner\/schedule(?=[?#]|$)/.test(url)) url = '/owner/dashboard';

  // Pet pages moved from /owner/dashboard/pets/:id to /owner/pets/:id; there is no /care page, care reminders open /owner/care
  url = url.replace(/^\/owner\/dashboard\/pets(?=[/?#]|$)/, '/owner/pets').replace(/^\/care(?=[?#]|$)/, '/owner/care');

  // Old /collaborator/* links (sent before shared pets moved into the owner's own pages) open the owner's pages
  url = url.replace(/^\/collaborator\/chat(?=[?#]|$)/, '/owner/pets/shared/chat');
  url = url.replace(/^\/(collaborator\/(dashboard|overview)|owner\/pets\/shared(\/overview)?)(?=[?#]|$).*/, '/owner/pets');
  url = url.replace(/^\/collaborator\/settings(?=[?#]|$)/, '/owner/settings').replace(/^\/collaborator\/notifications(?=[?#]|$)/, '/owner/notifications');

  // Never send a pet owner to a store-manager page
  if (url.startsWith('/storemanager/')) {
    const orderId = param(url, 'orderId');
    url = orderId ? `/owner/store/orders/${orderId}` : '/owner/store/orders';
  }

  // Owner order notifications: open the order itself
  if (/^\/owner\/store\/orders\?/.test(url) && param(url, 'open') === 'order' && param(url, 'orderId')) {
    url = `/owner/store/orders/${param(url, 'orderId')}`;
  }

  return resolveSearchTarget(url);
}

/**
 * Where a notification opens: the page its actionUrl points to, or - when the server sent no usable link -
 * a sensible page for its type (collaboration -> Shared With Me / Collaborators, reminder -> Dashboard, ...).
 * Returns null for purely informational notifications.
 */
export function getNotificationTargetFor(n: { actionUrl?: string; type?: string; title?: string; body?: string }): SearchTarget | null {
  const direct = getNotificationTarget(n.actionUrl);
  if (direct) return direct;

  const settings = (open: string): SearchTarget => ({ name: 'Main', params: { screen: 'Settings', params: { open, at: Date.now() } } });
  const text = `${n.title ?? ''} ${n.body ?? ''}`.toLowerCase();
  switch (n.type) {
    case 'Collaboration':
      // you were invited / your access changed -> Shared With Me; someone answered YOUR invite -> Collaborators
      return /accepted|declined|rejected|joined|responded/.test(text) ? settings('collaborators') : settings('shared');
    case 'Appointment': return { name: 'Main', params: { screen: 'Appointments' } };
    case 'Order': return { name: 'Orders' };
    case 'Message': return { name: 'Chat' };
    case 'Reminder': return { name: 'Main', params: { screen: 'Dashboard' } };
    default: return null;
  }
}

export function getDoctorNotificationTarget(n: { actionUrl?: string; type?: string }): SearchTarget | null {
  // shared-pet alerts carry owner links; a doctor opens the doctor equivalents (web getNotificationRoute for role doctor)
  const url = (n.actionUrl && !/^https?:\/\//i.test(n.actionUrl) ? n.actionUrl : '')
    .replace(/^\/owner\/pets\/shared(?=\/)/, '/doctor/shared')
    .replace(/^\/owner\/(care|pets(\/[^?#]*)?)(?=[?#]|$)/, '/doctor/shared')
    .replace(/^\/owner\/(dashboard|calendar|settings|notifications)(?=[?#]|$)/, '/doctor/$1');
  const appt = param(url, 'appointmentId');
  if (appt) return { name: 'DoctorAppointment', params: { id: appt } };
  // a doctor's own store orders carry the owner-store link
  if (/^\/(owner|doctor)\/store\/orders(?=[/?#]|$)/.test(url)) {
    const orderId = param(url, 'orderId') || /\/orders\/([^/?#]+)/.exec(url)?.[1];
    return orderId ? { name: 'OrderDetail', params: { id: orderId } } : { name: 'Orders' };
  }
  // the doctor's home, e.g. "Your account is activated"
  if (/^\/doctor(\/dashboard)?\/?(?=[?#]|$)/.test(url)) return { name: 'DoctorMain', params: { screen: 'DoctorHome' } };
  // pets an owner shared with this doctor (/doctor/shared, /doctor/shared/pets/:ownerId/:petId, /doctor/shared/chat?ownerId=...)
  if (/^\/doctor\/shared(?=[/?#]|$)/.test(url)) {
    const shared = resolveSearchTarget(url, 'doctor');
    if (shared) return shared;
  }
  if (/\/chat(\?|$)/.test(url)) return { name: 'Chat' };
  if (/^\/doctor\/(settings|profile|calendar|notifications)(?=[?#]|$)/.test(url)) {
    const page = resolveSearchTarget(url, 'doctor');
    if (page) return page;
  }
  if (/subscri/i.test(url)) return { name: 'DoctorMain', params: { screen: 'DoctorProfile', params: { open: 'subscription', at: Date.now() } } };
  // dashboard sub-pages (availability schedule, prescriptions, records, follow-ups, patients) open their own screen
  if (/^\/doctor\/dashboard\/[a-z]/.test(url)) {
    const page = resolveSearchTarget(url, 'doctor');
    if (page) return page;
  }
  if (/\/doctor\/(schedule|dashboard)/.test(url)) return { name: 'DoctorMain', params: { screen: 'DoctorSchedule' } };
  switch (n.type) {
    case 'Appointment': return { name: 'DoctorMain', params: { screen: 'DoctorSchedule' } };
    case 'Message': return { name: 'Chat' };
    // an owner shared pets with this doctor -> Profile > Shared With Me
    case 'Collaboration': return { name: 'DoctorMain', params: { screen: 'DoctorProfile', params: { open: 'shared', at: Date.now() } } };
    default: return null;
  }
}


/** Store manager: order notifications open the order itself (web link /storemanager/orders?open=order&orderId=…). */
export function getStoreNotificationTarget(n: { actionUrl?: string; type?: string; title?: string; body?: string }): SearchTarget | null {
  const url = n.actionUrl && !/^https?:\/\//i.test(n.actionUrl) ? n.actionUrl : '';
  const orderId = param(url, 'orderId');
  if (orderId) return { name: 'SMOrderDetail', params: { id: orderId } };
  const tab = (screen: string, params?: object): SearchTarget => ({ name: 'SMMain', params: { screen, params } });
  if (/\/(management\/)?orders/.test(url)) return { name: 'SMOrders' };
  if (/\/(management\/)?reviews/.test(url)) return { name: 'SMReviews' };
  if (/\/(management\/)?inventory/.test(url)) return { name: 'SMInventory' };
  if (/\/(management\/)?products/.test(url)) return { name: 'SMProducts' };
  if (/\/(management\/)?(offers|coupons)/.test(url)) return { name: 'SMOffers' };
  if (/\/reports/.test(url)) return { name: 'SMReports' };
  if (/\/earnings/.test(url)) return tab('SMEarnings');
  if (/^\/storemanager(\/dashboard)?\/?(?=[?#]|$)/.test(url)) return tab('SMHome');
  if (/\/settings/.test(url)) return tab('SMProfile', { open: /subscri/i.test(url) ? 'subscription' : /kyc/i.test(url) ? 'kyc' : /document/i.test(url) ? 'documents' : 'store', at: Date.now() });
  const text = `${n.title ?? ''} ${n.body ?? ''}`.toLowerCase();
  switch (n.type) {
    case 'Order': return { name: 'SMOrders' };
    case 'System':
      if (/stock/.test(text)) return { name: 'SMInventory' };
      if (/review/.test(text)) return { name: 'SMReviews' };
      if (/kyc|payout/.test(text)) return tab('SMProfile', { open: 'kyc', at: Date.now() });
      return null;
    default: return null;
  }
}