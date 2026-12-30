// Small assert tests for pure logic. Run: npm test
// Own helpers: the project has no @types/node, so node:assert would fail typecheck.
const eq = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const assert = { equal: eq, deepEqual: eq };
import { calCategory, calStatusKey, canTickCal, careFormError, dayCats, doctorCategoryOf, trackableOf as trackOf, carePayload, daySummary, monthCells, monthRange, reminderLabel, repeatSummary, shiftMonth, taskFormError, to24, toTimeLabel, trackableOf } from '../src/utils/schedule';
import { appointmentBill, checkoutSummary, deliveryEta, eligibleDoctors, invoiceFileName, shopperPricing } from '../src/utils/orders';
import { clinicAddressLine, displayStatus, isValidOffer, mapsUrl, offerChips, offerMessage } from '../src/data/resell';
import { getDoctorNotificationTarget, getNotificationTarget, getStoreNotificationTarget } from '../src/utils/notificationNavigation';
import { imageStepTarget, resolveSearchTarget, settingsSection } from '../src/utils/searchTarget';
import { searchPages } from '../src/config/searchPages';
import { accessWindow, canShared, completeRequest, nameOf, ownerCountOf, progressOf, rowsForPet, sharedByLabel, sharedRangeItems, sharedSummary, todaysVisitRows } from '../src/utils/sharedAccess';

import { activityLabel, healthColor, healthExplanation, healthLabel, petFormError, vaccinationFormError } from '../src/utils/petAge';
import { currencySymbol, defaultsForCountry, detectRegion, formatMoney, formatMoneyCompact, fromInr, resetRegion, setRates, setRegion, toInr } from '../src/utils/region';
import { breaksError, breaksSummary, dayKey, dayRangeLabel, holidayError, isHolidayLocked, previewStatus, scheduleError } from '../src/utils/availability';
import { compareLabel, consultationState, dailyThought, DAILY_THOUGHTS, examFilesError } from '../src/utils/doctorDashboard';
import { priceLabel } from '../src/utils/storeFilters';
import { countLimitOf, growthChipOf, isFeatureAllowed, lockFor, reportRangeError, storeAddLock } from '../src/utils/planLimits';

// resell: status, offers, maps
assert.equal(displayStatus({ status: 'Sold', isActive: true }), 'Sold');
assert.equal(displayStatus({ status: 'Available', isActive: false }), 'Inactive');
assert.equal(displayStatus({ status: 'Reserved', isActive: true }), 'Available');
assert.deepEqual(offerChips(1000), [{ pct: 5, value: 950 }, { pct: 10, value: 900 }, { pct: 20, value: 800 }]);
assert.equal(isValidOffer('900'), true);
assert.equal(isValidOffer(''), false);
assert.equal(isValidOffer('0'), false);
assert.equal(isValidOffer('abc'), false);
assert.equal(offerMessage('Pug', '₹900'), 'Hi, I\'m interested in "Pug". Would you accept ₹900?');
assert.equal(mapsUrl({ latitude: 17.4, longitude: 78.5, location: 'x' }), 'https://www.google.com/maps/search/?api=1&query=17.4,78.5');
assert.equal(mapsUrl({ location: 'Banjara Hills' }), 'https://www.google.com/maps/search/?api=1&query=Banjara%20Hills');
assert.equal(mapsUrl({ location: '' }), '');

// notification taps that used to do nothing
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/owner/store/orders?open=order&orderId=o1', type: 'Order' }), { name: 'OrderDetail', params: { id: 'o1' } });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/doctor/dashboard', type: 'System' }), { name: 'DoctorMain', params: { screen: 'DoctorHome' } });
assert.deepEqual(getStoreNotificationTarget({ actionUrl: '/storemanager/dashboard', type: 'System' }), { name: 'SMMain', params: { screen: 'SMHome', params: undefined } });
assert.deepEqual(getStoreNotificationTarget({ actionUrl: '/storemanager/orders?open=order&orderId=o1' }), { name: 'SMOrderDetail', params: { id: 'o1' } });

console.log('logic tests passed');

// store: shopper price (server markup wins over the stored base price)
assert.deepEqual(shopperPricing({ price: 100, discount: 10 }), { price: 90, mrp: 100, off: 10 });
assert.deepEqual(shopperPricing({ price: 100 }), { price: 100, mrp: 100, off: 0 });
assert.deepEqual(shopperPricing({ price: 100, discount: 10, customerPrice: 94.5, customerOriginalPrice: 105 }), { price: 94.5, mrp: 105, off: 10 });
assert.deepEqual(shopperPricing({ price: 100, customerPrice: 105, customerOriginalPrice: null }), { price: 105, mrp: 105, off: 0 });
console.log('store pricing tests passed');

// checkout: the server quote wins over cart numbers
const q = { subtotal: 105, discount: 10, shippingCharge: 40, totalAmount: 135, couponCode: 'SAVE10', etaDays: 3, courierName: 'Delhivery', mode: 'shiprocket', distanceKm: null };
assert.deepEqual(checkoutSummary(q, { subtotal: 100, discount: 0, couponCode: '' }), { subtotal: 105, discount: 10, couponCode: 'SAVE10', total: 135 });
assert.deepEqual(checkoutSummary(null, { subtotal: 100, discount: 5, couponCode: 'X' }), { subtotal: 100, discount: 5, couponCode: 'X', total: 95 });
assert.equal(deliveryEta(q), 'Delivery in about 3 days · Delhivery');
assert.equal(deliveryEta({ ...q, mode: 'self', distanceKm: 4 }), 'Delivered by the store · about 4 km away');
assert.equal(deliveryEta({ ...q, mode: 'self' }), 'Delivered by the store');
assert.equal(deliveryEta(null), '');
console.log('checkout tests passed');

// care tasks: form rules
const now = new Date(2026, 11, 18, 10, 0);
assert.equal(taskFormError({ title: '', date: '2026-12-19', time: '09:00', repeating: false }, now), 'Title, date and time are required.');
assert.equal(taskFormError({ title: 'Walk', date: '2026-12-19', time: '09:00', repeating: true, endDate: '2026-12-18' }, now), "The repeat end date can't be before the start date.");
assert.equal(taskFormError({ title: 'Walk', date: '2026-12-18', time: '09:00', repeating: false }, now), 'Please choose a date and time in the future.');
assert.equal(taskFormError({ title: 'Walk', date: '2026-12-18', time: '18:30', repeating: true, endDate: '2026-12-20' }, now), '');
assert.equal(taskFormError({ title: 'Walk', date: '2026-12-18', time: '6:30 PM', repeating: false }, now), '');
console.log('care task tests passed');

// collaborator: permission gating, labels, today's rows
assert.equal(canShared(['view_pet_details'], 'view_pet_details'), true);
assert.equal(canShared(['view_pet_details'], 'view_prescriptions'), false);
assert.equal(canShared([], 'view_pet_details'), false);
assert.equal(canShared(undefined, 'view_orders'), true);
assert.equal(sharedSummary(1, 1), '1 pet from 1 owner');
assert.equal(sharedSummary(3, 2), '3 pets from 2 owners');
assert.equal(ownerCountOf([]), 0);
assert.equal(ownerCountOf([{ ownerId: 'a' }, { ownerId: 'a' }, { ownerId: 'b' }]), 2);

// notification / search links: new owner pet routes and the old /collaborator/* links
assert.deepEqual(getNotificationTarget('/owner/pets/abc'), { name: 'PetProfile', params: { id: 'abc' } });
assert.deepEqual(getNotificationTarget('/owner/dashboard/pets/abc'), { name: 'PetProfile', params: { id: 'abc' } });
assert.deepEqual(getNotificationTarget('/collaborator/chat?ownerId=o1'), { name: 'Chat', params: { tab: 'collab', ownerId: 'o1' } });
assert.deepEqual(getNotificationTarget('/owner/pets/shared/chat?ownerId=o2'), { name: 'Chat', params: { tab: 'collab', ownerId: 'o2' } });
assert.deepEqual(getNotificationTarget('/collaborator/dashboard'), { name: 'Pets' });
// a shared pet opens inside the user's own stack (no separate shared mode)
assert.deepEqual(getNotificationTarget('/owner/pets/shared/pets/o1/p1'), { name: 'SharedPets', params: { ownerId: 'o1', petId: 'p1' } });
assert.deepEqual(getNotificationTarget('/owner/pets/shared'), { name: 'Pets' });
assert.equal(searchPages('pet list', 'user')[0]?.go.name, 'Pets');
// doctor: the web "Shared Pets" pages
assert.deepEqual(resolveSearchTarget('/doctor/shared', 'doctor'), { name: 'SharedPets' });
assert.deepEqual(resolveSearchTarget('/doctor/shared/overview', 'doctor'), { name: 'SharedPets' });
assert.deepEqual(resolveSearchTarget('/doctor/shared/pets/o1/p1', 'doctor'), { name: 'SharedPets', params: { ownerId: 'o1', petId: 'p1' } });
assert.deepEqual(resolveSearchTarget('/doctor/shared/chat?ownerId=o9', 'doctor'), { name: 'Chat', params: { tab: 'collab', ownerId: 'o9' } });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/doctor/shared/chat?ownerId=o9' }), { name: 'Chat', params: { tab: 'collab', ownerId: 'o9' } });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/doctor/shared/pets/o1/p1' }), { name: 'SharedPets', params: { ownerId: 'o1', petId: 'p1' } });
// search pages: shared pets, care and pets are reachable for owners, shared pets for doctors; no "collaborator" role any more
assert.equal(searchPages('shared', 'user')[0]?.go.name, 'SharedPets');
assert.equal(searchPages('care', 'user')[0]?.go.name, 'Care');
assert.equal(searchPages('shared', 'doctor')[0]?.go.name, 'SharedPets');
assert.equal(searchPages('shared', 'store_manager').length, 0);
assert.deepEqual(getNotificationTarget('/care'), { name: 'Care' });
assert.equal(sharedByLabel('Priya'), 'Shared by Priya');
assert.equal(sharedByLabel(''), 'Shared by owner');
const appts = [
  { id: 'a1', petId: 'p1', isoDate: '2026-12-18', status: 'Confirmed', time: '10:30 AM', time24: '10:30', reason: 'Checkup', mode: 'Clinic Visit', doctor: 'Dr. Rao', ownerId: 'o1', ownerName: 'Priya' },
  { id: 'a2', petId: 'p1', isoDate: '2026-12-18', status: 'Cancelled', time: '09:00 AM', mode: 'Video Call', ownerId: 'o1', ownerName: 'Priya' },
  { id: 'a3', petId: 'p1', isoDate: '2026-12-19', status: 'Confirmed', time: '09:00 AM', mode: 'Video Call', ownerId: 'o1', ownerName: 'Priya' },
  { id: 'a4', petId: 'p2', isoDate: '2026-12-18', status: 'Completed', time: '08:00 AM', mode: 'Video Call', ownerId: 'o1', ownerName: 'Priya' },
];
const visits = todaysVisitRows(appts, 'p1', '2026-12-18');
assert.equal(visits.length, 1);
assert.equal(visits[0].title, 'Checkup');
assert.equal(visits[0].description, 'Clinic Visit · Dr. Rao');
assert.equal(todaysVisitRows(appts, 'p2', '2026-12-18')[0].status, 'completed');
assert.equal(todaysVisitRows(appts, 'p2', '2026-12-18')[0].title, 'Video Call Appointment');
const rows = [
  { petId: 'p1', time: '6:00 PM', status: 'upcoming' as const, itemType: 'daily' },
  { petId: 'p1', time: '8:00 AM', status: 'completed' as const, itemType: 'daily' },
  { petId: 'p2', time: '7:00 AM', status: 'upcoming' as const, itemType: 'medicine' },
  { petId: 'p1', time: '10:30 AM', status: 'upcoming' as const, itemType: 'appointment' },
];
assert.deepEqual(rowsForPet(rows, 'p1').map((r) => r.time), ['8:00 AM', '10:30 AM', '6:00 PM']);
assert.equal(rowsForPet(rows, 'all').length, 4);
assert.deepEqual(progressOf(rowsForPet(rows, 'p1')), { done: 1, total: 2, left: 1, pct: 50 });
assert.deepEqual(progressOf([]), { done: 0, total: 0, left: 0, pct: 0 });
// shared calendar: access window, "Shared by" prefix, per-owner keys
assert.deepEqual(accessWindow({ startDate: '2026-12-05T00:00:00.000Z', endDate: '2026-12-20', respondedAt: '2026-12-01' }), { first: '2026-12-05', last: '2026-12-20' });
assert.deepEqual(accessWindow({ respondedAt: '2026-12-01' }), { first: '2026-12-01', last: '' });
assert.deepEqual(accessWindow({}), { first: '', last: '' });
const rangeIn = [
  { key: 'care:1:2026-12-04', date: '2026-12-04', description: '' },
  { key: 'care:1:2026-12-05', date: '2026-12-05', description: 'Morning meal' },
  { key: 'care:1:2026-12-20', date: '2026-12-20', description: '' },
  { key: 'care:1:2026-12-21', date: '2026-12-21', description: '' },
];
assert.deepEqual(sharedRangeItems(rangeIn, { id: 'o1', name: 'Priya' }, { first: '2026-12-05', last: '2026-12-20' }).map((i) => [i.key, i.ownerId, i.description]), [['o1:care:1:2026-12-05', 'o1', 'Shared by Priya · Morning meal'], ['o1:care:1:2026-12-20', 'o1', 'Shared by Priya']]);
assert.equal(sharedRangeItems(rangeIn, { id: 'o1', name: 'Priya' }, { first: '', last: '' }).length, 4);
// ticking items off: my own calendar vs a shared pet on the owner's behalf
assert.deepEqual(completeRequest({ itemType: 'care', id: 'c1', petId: 'p1', date: '2026-12-18' }), { method: 'patch', path: '/care/c1/status', body: { status: 'completed', date: '2026-12-18' } });
assert.deepEqual(completeRequest({ itemType: 'care', id: 'c1', petId: 'p1', date: '2026-12-18', time: '08:00' }, true), { method: 'put', path: '/schedules/care/c1/p1/complete', body: { date: '2026-12-18', time: '08:00' } });
assert.deepEqual(completeRequest({ itemType: 'medicine', petId: 'p1', date: '2026-12-18', time: '09:00', prescriptionId: 'rx', medicineIndex: 1 }), { method: 'put', path: '/schedules/medicine/rx/1/p1/complete', body: { time: '09:00', date: '2026-12-18' } });
assert.deepEqual(completeRequest({ itemType: 'daily-task', petId: 'p1', date: '2026-12-18', templateId: 't1' }), { method: 'put', path: '/schedules/daily/t1/p1/complete', body: { date: '2026-12-18' } });
assert.deepEqual(completeRequest({ itemType: 'custom-task', petId: 'p1', date: '2026-12-18', time: '07:00', taskId: 'k1' }, true), { method: 'put', path: '/schedules/owner-task/k1/p1/complete', body: { date: '2026-12-18', time: '07:00' } });
assert.deepEqual(completeRequest({ itemType: 'schedule', id: 's1', petId: 'p1', date: '2026-12-18' }), { method: 'put', path: '/schedules/s1/complete', body: {} });
assert.equal(completeRequest({ itemType: 'appointment', id: 'a1', petId: 'p1', date: '2026-12-18' }), null);
assert.equal(completeRequest({ itemType: 'vaccination', id: 'v1', petId: 'p1', date: '2026-12-18' }, true), null);

console.log('collaborator tests passed');
// task calendar (web Calender.jsx): colour buckets, progress, month grid
assert.equal(calCategory({ itemType: 'care', careType: 'Walking', date: '' }), 'walk');
assert.equal(calCategory({ itemType: 'care', careType: 'bath', date: '' }), 'grooming');
assert.equal(calCategory({ itemType: 'care', careType: 'something', date: '' }), 'other');
assert.equal(calCategory({ itemType: 'daily-task', category: 'food', date: '' }), 'feeding');
assert.equal(calCategory({ itemType: 'daily-task', category: 'unknown', date: '' }), 'daily');
assert.equal(calCategory({ itemType: 'medicine', date: '' }), 'medication');
assert.equal(calCategory({ itemType: 'custom-task', date: '' }), 'daily');
assert.equal(calCategory({ itemType: 'vaccination', date: '' }), 'vaccine');
assert.deepEqual(trackableOf([{ itemType: 'care' }, { itemType: 'appointment' }, { itemType: 'vaccination' }, { itemType: 'medicine' }]).map((i) => i.itemType), ['care', 'medicine']);
assert.equal(calStatusKey({ itemType: 'care', status: 'upcoming', date: '2026-12-18' }, '2026-12-19'), 'missed');
assert.equal(calStatusKey({ itemType: 'care', status: 'upcoming', date: '2026-12-19' }, '2026-12-19'), 'pending');
assert.equal(calStatusKey({ itemType: 'care', status: 'upcoming', date: '2026-12-20' }, '2026-12-19'), 'scheduled');
assert.equal(calStatusKey({ itemType: 'appointment', status: 'upcoming', date: '2026-12-19' }, '2026-12-19'), null);
assert.equal(calStatusKey({ itemType: 'appointment', status: 'completed', date: '2026-12-19' }, '2026-12-19'), 'completed');
assert.equal(canTickCal({ itemType: 'care', status: 'upcoming', date: '2026-12-18' }, '2026-12-19'), true);
assert.equal(canTickCal({ itemType: 'care', status: 'upcoming', date: '2026-12-20' }, '2026-12-19'), false);
assert.equal(canTickCal({ itemType: 'care', status: 'completed', date: '2026-12-19' }, '2026-12-19'), false);
assert.equal(canTickCal({ itemType: 'appointment', status: 'upcoming', date: '2026-12-19' }, '2026-12-19'), false);
assert.equal(canTickCal({ itemType: 'vaccination', status: 'upcoming', date: '2026-12-19' }, '2026-12-19'), false);
const rex = { _id: 'p1', name: 'Rex' };
const mia = { _id: 'p2', name: 'Mia' };
const dayItems = [
  { itemType: 'care', status: 'completed', date: 'd', pet: rex },
  { itemType: 'appointment', status: 'upcoming', date: 'd', pet: rex },
  { itemType: 'vaccination', status: 'upcoming', date: 'd', pet: rex },
  { itemType: 'medicine', status: 'upcoming', date: 'd', pet: mia, ownerId: 'o1' },
];
const ds = daySummary(dayItems);
assert.deepEqual([ds.total, ds.trackable, ds.done, ds.allDone], [4, 2, 1, false]);
assert.deepEqual(ds.pets.map((p) => [p.name, p.shared]), [['Mia', true], ['Rex', false]]);
assert.deepEqual([ds.own, ds.shared], [{ count: 3, allDone: true }, { count: 1, allDone: false }]);
assert.equal(daySummary([{ itemType: 'care', status: 'completed', date: 'd' }, { itemType: 'medicine', status: 'completed', date: 'd' }]).allDone, true);
// a day with only appointments / vaccinations never turns green
assert.equal(daySummary([{ itemType: 'appointment', status: 'completed', date: 'd' }]).allDone, false);
assert.equal(daySummary([]).allDone, false);
const dec = monthCells(2026, 11); // Dec 2026 starts on a Tuesday
assert.deepEqual([dec.length, dec[0], dec[1], dec[2], dec[32], dec[33]], [35, null, null, 1, 31, null]);
assert.equal(monthCells(2026, 1).length, 28); // Feb 2026: Sunday 1st, 28 days
assert.deepEqual(monthRange(2026, 1), { from: '2026-02-01', to: '2026-02-28' });
assert.deepEqual(monthRange(2028, 1), { from: '2028-02-01', to: '2028-02-29' });
assert.deepEqual(shiftMonth(2026, 0, 1, '2026-01-31'), { y: 2026, m: 1, selected: '2026-02-28' });
assert.deepEqual(shiftMonth(2026, 11, 1, '2026-12-19'), { y: 2027, m: 0, selected: '2027-01-19' });
assert.deepEqual(shiftMonth(2026, 0, -1, '2026-01-05'), { y: 2025, m: 11, selected: '2025-12-05' });
// web /owner/calendar links (search result, notification) open the Calendar screen
assert.deepEqual(resolveSearchTarget('/owner/calendar', 'user'), { name: 'Calendar' });
assert.deepEqual(resolveSearchTarget('/owner/calendar?date=2026-12-24', 'user'), { name: 'Calendar', params: { date: '2026-12-24' } });
assert.deepEqual(getNotificationTarget('/owner/calendar'), { name: 'Calendar' });
assert.equal(searchPages('calendar', 'user').some((p) => p.title === 'Calendar'), true);

console.log('calendar tests passed');

// appointments: bill (fee + service charge), eligible doctors, clinic address
assert.deepEqual(appointmentBill(500, 100), { fee: 500, serviceCharge: 100, total: 600 });
assert.deepEqual(appointmentBill(undefined), { fee: 0, serviceCharge: 100, total: 100 });
assert.deepEqual(appointmentBill(499.99, 0.02), { fee: 499.99, serviceCharge: 0.02, total: 500.01 });
const docs = [
  { id: 'far', distanceKm: 9, capabilities: { clinic: true, online: true, home: false } },
  { id: 'near', distanceKm: 1, capabilities: { clinic: true, online: false, home: true } },
  { id: 'web', distanceKm: 0, onlineOnly: true, capabilities: { clinic: true, online: true, home: true } },
];
assert.deepEqual(eligibleDoctors(docs, 'Clinic Visit').map((d) => d.id), ['near', 'far']);
assert.deepEqual(eligibleDoctors(docs, 'Emergency').map((d) => d.id), ['near', 'far']);
assert.deepEqual(eligibleDoctors(docs, 'Online').map((d) => d.id), ['web', 'far']);
assert.deepEqual(eligibleDoctors(docs, 'Home Care').map((d) => d.id), ['near']);
assert.equal(clinicAddressLine({ clinicName: 'Paws Clinic', address: 'XQ7R+4F, Road 12', city: 'Hyderabad', pincode: 500034 }), 'Paws Clinic, Road 12, Hyderabad, 500034');
assert.equal(clinicAddressLine(null), '');

console.log('appointment tests passed');

// global: search pages / web links / notification links match the web routes
const noAt = (t: any) => JSON.parse(JSON.stringify(t, (k, v) => (k === 'at' ? undefined : v)));
assert.equal(settingsSection({ focus: 'contact' }), 'support');
assert.equal(settingsSection({ focus: 'kyc' }), 'kyc');
assert.equal(settingsSection({ focus: 'pickup' }), 'pickup');
assert.equal(settingsSection({ focus: 'additional' }), 'profile');
assert.equal(settingsSection({}), null);
assert.deepEqual(noAt(resolveSearchTarget('/owner/settings?focus=collaborators', 'user')), { name: 'Main', params: { screen: 'Settings', params: { open: 'collaborators' } } });
assert.deepEqual(noAt(resolveSearchTarget('/doctor/settings?focus=kyc', 'doctor')), { name: 'DoctorMain', params: { screen: 'DoctorProfile', params: { open: 'kyc' } } });
assert.deepEqual(resolveSearchTarget('/doctor/settings', 'doctor'), { name: 'DoctorMain', params: { screen: 'DoctorProfile' } });
assert.deepEqual(resolveSearchTarget('/doctor/calendar', 'doctor'), { name: 'DoctorCalendar', params: { mode: 'doctor' } });
assert.deepEqual(resolveSearchTarget('/doctor/calendar?date=2026-12-24', 'doctor'), { name: 'DoctorCalendar', params: { mode: 'doctor', date: '2026-12-24' } });
// doctor store (web /doctor/store/*)
assert.deepEqual(resolveSearchTarget('/doctor/store', 'doctor'), { name: 'Store', params: undefined });
assert.deepEqual(resolveSearchTarget('/doctor/store?q=collar', 'doctor'), { name: 'Store', params: { q: 'collar' } });
assert.deepEqual(resolveSearchTarget('/doctor/store/product/p9', 'doctor'), { name: 'ProductDetail', params: { id: 'p9' } });
assert.deepEqual(resolveSearchTarget('/doctor/store/orders?orderId=o1', 'doctor'), { name: 'OrderDetail', params: { id: 'o1' } });
assert.deepEqual(resolveSearchTarget('/doctor/store/cart', 'doctor'), { name: 'Cart' });
assert.deepEqual(resolveSearchTarget('/storemanager/orders?orderId=o5', 'store_manager'), { name: 'SMOrderDetail', params: { id: 'o5' } });
assert.deepEqual(resolveSearchTarget('/storemanager/coupons', 'store_manager'), { name: 'SMOffers' });
assert.deepEqual(noAt(resolveSearchTarget('/storemanager/settings?focus=pickup', 'store_manager')), { name: 'SMMain', params: { screen: 'SMProfile', params: { open: 'pickup' } } });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/owner/pets/shared/pets/o1/p1' }), { name: 'SharedPets', params: { ownerId: 'o1', petId: 'p1' } });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/owner/care' }), { name: 'SharedPets' });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/owner/calendar' }), { name: 'DoctorCalendar', params: { mode: 'doctor' } });
assert.deepEqual(getDoctorNotificationTarget({ actionUrl: '/doctor/dashboard/availability-schedule' }), { name: 'Availability' });
assert.deepEqual(getStoreNotificationTarget({ actionUrl: '/storemanager/coupons' }), { name: 'SMOffers' });
assert.deepEqual(getStoreNotificationTarget({ actionUrl: '/storemanager/earnings/reports' }), { name: 'SMReports' });
assert.equal(searchPages('collaborators', 'user')[0].title, 'Collaborators');
assert.equal(searchPages('kyc', 'doctor')[0].title, 'KYC Details');
assert.equal(searchPages('pickup', 'store_manager')[0].title, 'Pickup Address');
assert.equal(searchPages('resell chat', 'user')[0].title, 'Resell Chat');

console.log('global navigation tests passed');

// photo search "what next" steps (web ImageResultNextSteps)
assert.deepEqual(imageStepTarget({ type: 'store', params: { q: 'Beagle', listingType: 'Pets' } }), { name: 'Main', params: { screen: 'Store', params: { q: 'Beagle' } } });
assert.deepEqual(imageStepTarget({ type: 'resell', params: { q: 'Beagle' } }), { name: 'Resell', params: { q: 'Beagle' } });
assert.deepEqual(imageStepTarget({ type: 'add_to_store', params: { itemType: 'pet', name: 'Beagle', breed: 'Beagle', categoryId: 'c1' } }), { name: 'SMProductForm', params: { itemType: 'pet', name: 'Beagle', breed: 'Beagle', category: 'c1' } });
assert.deepEqual(imageStepTarget({ type: 'find_doctor', params: { urgency: 'high' } }), { name: 'BookAppointment', params: { mode: 'Emergency' } });
assert.deepEqual(imageStepTarget({ type: 'find_doctor' }), { name: 'BookAppointment' });
assert.equal(imageStepTarget({ type: 'unknown' }), null);
console.log('image next-step tests passed');

// pets: health / activity scores show "No data" instead of a fake 100%, add / edit form rules
assert.equal(healthLabel(undefined), 'No data');
assert.equal(healthLabel(85), 'Healthy');
assert.equal(healthLabel(60), 'Needs Care');
assert.equal(healthLabel(30), 'Critical');
assert.equal(healthColor(80), '#22C55E');
assert.equal(healthColor(49), '#EF4444');
assert.equal(activityLabel(null), 'No data');
assert.equal(activityLabel(50), 'Moderate');
assert.equal(healthExplanation({ name: 'Rex' }).includes('Right now: No data yet'), true);
assert.equal(healthExplanation({ name: 'Rex', health: 90, healthFactors: [{ label: 'Vaccinations', points: '-10', detail: 'Rabies is overdue' }] }).endsWith('-10 Vaccinations - Rabies is overdue'), true);
const pf = { name: 'Rex', dob: '', gender: 'Male', animalType: 'Dog', breed: 'Pug', weight: '8' };
assert.equal(petFormError(pf, true, '2026-12-19'), 'Date of birth is required.');
assert.equal(petFormError(pf, false, '2026-12-19'), '');
assert.equal(petFormError({ ...pf, dob: '2027-01-01' }, false, '2026-12-19'), "Date of birth can't be in the future.");
assert.equal(petFormError({ ...pf, dob: '2024-01-01', weight: '0' }, true, '2026-12-19'), 'Enter a valid weight.');
assert.equal(petFormError({ ...pf, name: ' ' }, true, '2026-12-19'), 'Please fill all required fields.');
console.log('pet tests passed');

// orders: invoice file name
assert.equal(invoiceFileName('ORD-1023'), 'WONPET-Invoice-ORD-1023.pdf');
assert.equal(invoiceFileName('#WP 10/510'), 'WONPET-Invoice-WP10510.pdf');
assert.equal(invoiceFileName(''), 'WONPET-Invoice-order.pdf');
console.log('order tests passed');

// care activities (web AddCareActivityForm)
assert.equal(repeatSummary('none'), 'One time');
assert.equal(repeatSummary('daily'), 'Every day');
assert.equal(repeatSummary('custom', [1, 3]), 'Mon, Wed');
assert.equal(repeatSummary('custom', []), 'Selected days');
assert.equal(reminderLabel(null), 'No reminder');
assert.equal(reminderLabel(0), 'At time of activity');
assert.equal(reminderLabel(1440), '1 day before');
assert.equal(to24('9:30 PM'), '21:30');
assert.equal(to24('12:05 AM'), '00:05');
assert.equal(toTimeLabel('21:30'), '09:30 PM');
assert.equal(toTimeLabel('00:00'), '12:00 AM');
const cf = { petId: 'p1', type: 'feeding', name: 'Breakfast', date: '2026-12-20', time: '08:00 AM', repeat: 'none', repeatUntil: '', daysOfWeek: [] as number[], reminder: '15', notes: '' };
const careNow = new Date(2026, 11, 19, 10, 0);
assert.equal(careFormError(cf, careNow), '');
assert.equal(careFormError({ ...cf, type: '' }, careNow), 'Please choose an activity type.');
assert.equal(careFormError({ ...cf, name: ' ' }, careNow), 'Please enter an activity name.');
assert.equal(careFormError({ ...cf, repeat: 'custom' }, careNow), 'Please pick at least one day of the week.');
assert.equal(careFormError({ ...cf, repeat: 'daily', repeatUntil: '2026-12-01' }, careNow), "The repeat end date can't be before the start date.");
assert.equal(careFormError({ ...cf, date: '2026-12-18' }, careNow), 'Please choose a date and time in the future.');
// editing an old activity without touching its schedule is fine
assert.equal(careFormError({ ...cf, date: '2026-12-18', time: '08:00 AM', name: 'Renamed' }, careNow, { date: '2026-12-18', time: '08:00' }), '');
assert.deepEqual(carePayload({ ...cf, repeat: 'custom', daysOfWeek: [5, 1], repeatUntil: '2027-01-31', reminder: 'none', notes: ' half cup ' }),
  { petId: 'p1', type: 'feeding', name: 'Breakfast', date: '2026-12-20', time: '08:00', repeat: 'custom', repeatUntil: '2027-01-31', daysOfWeek: [1, 5], reminderMinutes: null, notes: 'half cup' });
assert.deepEqual(carePayload(cf).repeatUntil, null);
console.log('care activity tests passed');

// region / currency (same rules as the web utils/localization.js)
resetRegion();
setRates({ INR: 1, USD: 0.012, EUR: 0.01 });
assert.equal(formatMoney(1299), '₹1,299');
assert.equal(formatMoney(100000), '₹1,00,000');
assert.equal(formatMoney(99.5), '₹99.50');
assert.equal(currencySymbol(), '₹');
setRegion({ country: 'US', currency: 'USD', timeZone: 'America/New_York' });
assert.equal(formatMoney(1000), '$12');
assert.equal(formatMoney(1299), '$15.59');
assert.equal(currencySymbol(), '$');
assert.equal(Math.round(toInr(12)), 1000);
assert.equal(fromInr(500), 6);
assert.equal(formatMoneyCompact(10000000), '$120K');
assert.equal(priceLabel(1000), 'Under $12');
setRegion({ country: 'JP', currency: 'JPY' }); // no rate yet: stays in INR
assert.equal(formatMoney(500), '₹500');
assert.equal(formatMoney(500, 'EUR'), '€5');
resetRegion();
assert.equal(formatMoneyCompact(250000), '₹2.5L');
assert.equal(formatMoneyCompact(12000), '₹12K');
assert.deepEqual(defaultsForCountry('AE'), { currency: 'AED', timeZone: 'Asia/Dubai' });
assert.deepEqual(detectRegion('Europe/Berlin'), { country: 'DE', timeZone: 'Europe/Berlin', currency: 'EUR' });
assert.deepEqual(detectRegion('America/Los_Angeles'), { country: 'US', timeZone: 'America/Los_Angeles', currency: 'USD' });
assert.equal(detectRegion('Antarctica/Troll'), null);
setRates({ INR: 1 });
console.log('region tests passed');

// populated backend fields shown as names
assert.equal(nameOf({ _id: '64b0c0ffee0000000000abcd', name: 'Dr. Rao' }), 'Dr. Rao');
assert.equal(nameOf('Dr. Mehta'), 'Dr. Mehta');
assert.equal(nameOf('64b0c0ffee0000000000abcd'), undefined);
assert.equal(nameOf({ _id: 'x' }), undefined);
assert.equal(nameOf(null), undefined);
console.log('name field tests passed');

// calendar month tile dots
assert.deepEqual(dayCats([{ category: 'feeding' }, { category: 'walk' }, { category: 'feeding' }]), { shown: ['feeding', 'walk'], more: 0 });
assert.deepEqual(dayCats([{ category: 'a' }, { category: 'b' }, { category: 'c' }, { category: 'd' }, { category: 'e' }]), { shown: ['a', 'b', 'c'], more: 2 });
assert.deepEqual(dayCats([]), { shown: [], more: 0 });
console.log('calendar tile tests passed');

// doctor availability (web DoctorAvailabilitySchedule.jsx)
assert.equal(dayRangeLabel([1, 2, 3, 4, 5]), 'Mon – Fri');
assert.equal(dayRangeLabel([0, 1, 2, 3, 4, 5, 6]), 'Every day');
assert.equal(dayRangeLabel([1, 3, 6]), 'Mon, Wed, Sat');
assert.equal(dayRangeLabel([]), 'None');
assert.equal(breaksSummary([]), 'None');
assert.equal(breaksSummary([{ name: 'Lunch Break', startTime: '13:00', endTime: '14:00' }]), '1 (Lunch Break)');
assert.equal(breaksSummary([{ name: '', startTime: '13:00', endTime: '14:00' }, { name: 'Tea', startTime: '16:00', endTime: '16:15' }]), '2 breaks');
assert.equal(breaksError([{ name: 'x', startTime: '14:00', endTime: '13:00' }]), 'Break start time must be before end time.');
assert.equal(breaksError([{ name: 'x', startTime: '', endTime: '13:00' }]), 'Please set a start and end time for every break.');
assert.equal(holidayError({ startDate: '2026-12-24', endDate: '2026-12-20' }), 'End date must be after start date.');
assert.equal(holidayError({ startDate: '2026-12-24', endDate: '' }), 'Please select both start and end dates.');
assert.equal(holidayError({ startDate: '2026-12-24', endDate: '2026-12-24' }), '');
assert.equal(isHolidayLocked({ startDate: '2026-12-19', endDate: '2026-12-22' }, '2026-12-19'), true);
assert.equal(isHolidayLocked({ startDate: '2026-12-20', endDate: '2026-12-22' }, '2026-12-19'), false);
assert.equal(dayKey('2026-12-20T00:00:00.000Z'), '2026-12-20');
const hol = [{ startDate: '2026-12-24T00:00:00.000Z', endDate: '2026-12-26T00:00:00.000Z', reason: 'Xmas' }];
assert.equal(previewStatus('2026-12-25', [1, 2, 3, 4, 5], hol), 'holiday');
assert.equal(previewStatus('2026-12-20', [1, 2, 3, 4, 5], hol), 'off'); // a Sunday
assert.equal(previewStatus('2026-12-21', [1, 2, 3, 4, 5], hol), 'work');
assert.equal(scheduleError({ startTime: '18:00', endTime: '10:00', workingDays: [1], breaks: [] }), 'Closing time must be after opening time.');
assert.equal(scheduleError({ startTime: '10:00', endTime: '18:00', workingDays: [], breaks: [] }), 'Pick at least one working day.');
assert.equal(scheduleError({ startTime: '10:00', endTime: '18:00', workingDays: [1], breaks: [] }), '');
console.log('availability tests passed');

// doctor role: dashboard, files, vaccinations, calendar
assert.equal(compareLabel('week'), 'vs. previous week');
assert.equal(compareLabel('3months'), 'vs. previous 3 months');
assert.equal(compareLabel(undefined), 'vs. previous month');
assert.equal(DAILY_THOUGHTS.includes(dailyThought(new Date(2026, 11, 19))), true);
assert.equal(dailyThought(new Date(2026, 11, 19)) === dailyThought(new Date(2026, 11, 20)), false);
assert.equal(consultationState([{ status: 'Completed' }, { status: 'Cancelled' }], false), 'completed');
assert.equal(consultationState([{ status: 'Completed' }, { status: 'Confirmed' }], true), 'upcoming');
assert.equal(consultationState([], false), 'none');
assert.equal(examFilesError(0, [{ name: 'x.pdf', size: 1000, type: 'application/pdf' }]), '');
assert.equal(examFilesError(9, [{ name: 'a.pdf', type: 'application/pdf' }, { name: 'b.pdf', type: 'application/pdf' }]), 'A visit can have up to 10 attachments.');
assert.equal(examFilesError(0, Array.from({ length: 6 }, (_, i) => ({ name: `${i}.pdf`, type: 'application/pdf' }))), 'You can upload up to 5 files at a time.');
assert.equal(examFilesError(0, [{ name: 'big.jpg', size: 6 * 1024 * 1024, type: 'image/jpeg' }]), 'big.jpg is too large. Images must be 5 MB or smaller.');
assert.equal(examFilesError(0, [{ name: 'run.exe', type: 'application/x-msdownload' }]), 'Only JPG, PNG, WEBP, PDF, DOC, DOCX, XLS, XLSX, TXT and CSV files are allowed.');
const vf = { vaccineName: 'Rabies', vaccinationDate: '2026-12-01', nextDueDate: '2027-12-01', doseNumber: '1' };
assert.equal(vaccinationFormError(vf), '');
assert.equal(vaccinationFormError({ ...vf, vaccineName: ' ' }), 'Please enter the vaccine name.');
assert.equal(vaccinationFormError({ ...vf, vaccinationDate: '' }), 'Please choose the vaccination date.');
assert.equal(vaccinationFormError({ ...vf, nextDueDate: '2026-11-01' }), "The next due date can't be before the vaccination date.");
assert.equal(vaccinationFormError({ ...vf, doseNumber: '0' }), 'Dose number must be 1 or more.');
assert.equal(doctorCategoryOf({ appointmentStatus: 'Pending' }), 'd-pending');
assert.equal(doctorCategoryOf({ appointmentStatus: 'Upcoming' }), 'd-confirmed');
assert.equal(doctorCategoryOf({ appointmentStatus: 'Completed' }), 'd-completed');
const calAppts = [{ itemType: 'appointment', status: 'completed' }, { itemType: 'care', status: 'upcoming' }, { itemType: 'vaccination', status: 'upcoming' }];
assert.equal(trackOf(calAppts).length, 1);
assert.equal(trackOf(calAppts, true).length, 2);
console.log('doctor role tests passed');

// ---- store manager: plan limits (web usePlanLimits), report periods ----
const planOf = (limits: any, usage: any = {}, defs: any[] = []) => ({ planName: 'Basic', isFreePlan: false, planState: 'active' as const, limits, usage, overLimit: [], defs });
assert.equal(lockFor(null, 'maxProducts').locked, false);
assert.equal(countLimitOf({ maxProducts: null }, 'maxProducts'), null);
assert.equal(countLimitOf({ maxProducts: '20' }, 'maxProducts'), 20);
assert.equal(isFeatureAllowed({}, 'reportExport'), true);
assert.equal(isFeatureAllowed({ reportExport: false }, 'reportExport'), false);
assert.equal(lockFor(planOf({ maxProducts: 5 }, { maxProducts: 4 }), 'maxProducts').locked, false);
const full = lockFor(planOf({ maxProducts: 5 }, { maxProducts: 5 }, [{ key: 'maxProducts', label: 'Products', type: 'count', noun: 'products' }]), 'maxProducts');
assert.equal(full.locked, true);
assert.equal(full.message, 'Your plan allows 5 products. Upgrade your plan to add more.');
assert.equal(lockFor(planOf({ maxProducts: null }, { maxProducts: 999 }), 'maxProducts').locked, false);
assert.equal(lockFor(planOf({ maxOffers: 2 }, { maxOffers: 0 }), 'maxOffers', 2).locked, true);
const tog = lockFor(planOf({ reportExport: false }, {}, [{ key: 'reportExport', label: 'Report export', type: 'toggle' }]), 'reportExport');
assert.equal(tog.code, 'PLAN_FEATURE_LOCKED');
assert.equal(tog.message, "Report export isn't included in your current plan. Upgrade your plan to use it.");
assert.equal(storeAddLock(planOf({ maxProducts: 1, maxPetListings: 3 }, { maxProducts: 1, maxPetListings: 0 })).add.locked, false);
assert.equal(storeAddLock(planOf({ maxProducts: 1, maxPetListings: 3 }, { maxProducts: 1, maxPetListings: 0 })).product.locked, true);
assert.equal(storeAddLock(planOf({ maxProducts: 1, maxPetListings: 1 }, { maxProducts: 1, maxPetListings: 1 })).add.locked, true);
assert.equal(reportRangeError('', '2026-12-01', '2026-12-19'), 'Choose both dates');
assert.equal(reportRangeError('2026-12-10', '2026-12-01', '2026-12-19'), 'Start date must be before the end date');
assert.equal(reportRangeError('2026-12-10', '2026-12-25', '2026-12-19'), "End date can't be in the future");
assert.equal(reportRangeError('2026-12-01', '2026-12-19', '2026-12-19'), null);
assert.equal(growthChipOf(null), undefined);
assert.deepEqual(growthChipOf(12), { label: '+12%', up: true });
assert.deepEqual(growthChipOf(-3), { label: '-3%', up: false });
console.log('store manager tests passed');

// consultation: Start / Join window and the 24h edit lock
import { canJoinCall, canStartNow, editState, plainText } from '../src/utils/consultation';
const visit = { status: 'Confirmed', mode: 'Online', isoDate: '2026-12-21', time24: '17:00' };
const at = (h: number, m: number) => new Date(2026, 11, 21, h, m).getTime();
assert.equal(canStartNow(visit, at(16, 49)), false);
assert.equal(canStartNow(visit, at(16, 50)), true);
assert.equal(canJoinCall(visit, at(16, 0)), false);
assert.equal(canJoinCall(visit, at(17, 30)), true);
assert.equal(canJoinCall({ ...visit, status: 'In Progress' }, at(9, 0)), true);
assert.equal(canJoinCall({ ...visit, mode: 'Clinic Visit' }, at(17, 0)), false);
const done = { ...visit, status: 'Completed', completedAt: new Date(at(18, 0)).toISOString() };
assert.equal(editState(done, at(18, 0) + 86400000 - 1).editable, true);
assert.equal(editState(done, at(18, 0) + 86400000).locked, true);
assert.equal(editState({ ...visit, status: 'In Progress' }).editable, true);
assert.equal(editState(visit).editable, false);
assert.equal(plainText('<p>Ears <b>clean</b></p><ul><li>No mites</li></ul>'), 'Ears clean\n• No mites');
assert.equal(plainText('a < b'), 'a < b');
console.log('consultation tests passed');

// price slider (Store + Resell filters)
import { orderedRange } from '../src/utils/priceScale';
assert.deepEqual(orderedRange(5000, 1000), { min: 1000, max: 5000 });
assert.deepEqual(orderedRange(5000, 0), { min: 5000, max: 0 });
console.log('price slider tests passed');

// app update gate (min / max version)
import { compareVersions, updateKind } from '../src/utils/version';
assert.equal(compareVersions('1.10.0', '1.9.9') > 0, true);
assert.equal(compareVersions('1.1', '1.1.0'), 0);
assert.equal(updateKind('1.1.0', '1.2.0', '1.3.0'), 'force');
assert.equal(updateKind('1.1.0', '1.1.0', '1.2.0'), 'optional');
assert.equal(updateKind('1.1.0', '1.0.0', '1.1.0'), null);
assert.equal(updateKind('2.0.0', '1.0.0', '1.1.0'), null);
console.log('version gate tests passed');