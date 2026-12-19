import type { Offer, OrderStatus } from '../data/mock';
import type { Tone } from '../components/ui';
import { formatMoney } from './region';

/** Only a fallback label - the real delivery charge and ETA come from the server quote at checkout. */
export const DELIVERY_ETA = 'Delivery time is confirmed at checkout';

const toNum = (v: unknown, d = 0) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

/**
 * What a shopper pays. The server adds `customerPrice` (store price + markup) and `customerOriginalPrice`
 * to store products; those win over the stored base price, exactly like web's toShopperProduct/getPricing.
 * Pets have no markup, so they fall through to the plain price/discount maths.
 */
export const shopperPricing = (p: { price?: unknown; discount?: unknown; discountPrice?: unknown; customerPrice?: unknown; customerOriginalPrice?: unknown }) => {
  if (p.customerPrice != null) {
    const price = toNum(p.customerPrice);
    const mrp = toNum(p.customerOriginalPrice, price);
    return { price, mrp, off: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0 };
  }
  const base = toNum(p.price);
  const disc = toNum(p.discount);
  const price = disc > 0 ? toNum(p.discountPrice, Math.round((base - (base * disc) / 100) * 100) / 100) : base;
  return { price, mrp: base, off: disc > 0 ? Math.round(disc) : 0 };
};

type QuoteLike = { subtotal: number; discount: number; shippingCharge: number; totalAmount: number; couponCode?: string; etaDays: number | null; courierName: string | null; mode: string; distanceKm?: number | null };

/** Checkout amounts: the server quote is the single source of truth (markup, coupon, delivery); cart numbers are only a placeholder until it arrives. */
export const checkoutSummary = (quote: QuoteLike | null, cart: { subtotal: number; discount: number; couponCode: string }) => ({
  subtotal: quote ? quote.subtotal : cart.subtotal,
  discount: quote ? quote.discount || 0 : cart.discount,
  couponCode: quote ? quote.couponCode || '' : cart.couponCode,
  total: quote ? quote.totalAmount : cart.subtotal - cart.discount,
});

/** "Delivery in about 3 days · Delhivery" / "Delivered by the store · about 4 km away" / '' (same wording as web). */
export const deliveryEta = (q: QuoteLike | null) => {
  if (!q) return '';
  if (q.mode === 'shiprocket' && q.etaDays) return `Delivery in about ${q.etaDays} day${q.etaDays > 1 ? 's' : ''}${q.courierName ? ` · ${q.courierName}` : ''}`;
  if (q.mode === 'self') return q.distanceKm != null ? `Delivered by the store · about ${q.distanceKm} km away` : 'Delivered by the store';
  return '';
};

/** INR amount shown in the user's currency (Settings > Profile > Region). */
export const inr = (n: number) => formatMoney(n);

export const statusTone: Record<OrderStatus, Tone> = { Pending: 'orange', Processing: 'blue', Shipped: 'purple', Delivered: 'green', Cancelled: 'red' };

export const fmtDateTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

export const fmtShortDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const describeOffer = (o: Offer) => {
  const value = o.discountType === 'Percentage' ? `${o.discount}% off${o.maximumDiscount ? ` (up to ${inr(o.maximumDiscount)})` : ''}` : `${inr(o.discount)} off`;
  return o.minimumOrderAmount > 0 ? `${value} on orders of ${inr(o.minimumOrderAmount)} or more` : value;
};

/** Is the coupon usable for this subtotal, and how much would it save? */
export function evaluateOffer(o: Offer, subtotal: number) {
  if (new Date(o.endDate).getTime() < Date.now()) return { applicable: false, discountAmount: 0, reason: 'This offer has expired' };
  if (subtotal < o.minimumOrderAmount) return { applicable: false, discountAmount: 0, reason: `Add ${inr(o.minimumOrderAmount - subtotal)} more to use this offer` };
  let amount = o.discountType === 'Percentage' ? (subtotal * o.discount) / 100 : o.discount;
  if (o.discountType === 'Percentage' && o.maximumDiscount) amount = Math.min(amount, o.maximumDiscount);
  return { applicable: true, discountAmount: Math.min(Math.round(amount), subtotal), reason: '' };
}

/* ------------------------------ appointment bill ----------------------------- */
/** Same default as the web booking page; the server sends the real value with the slots and recalculates at payment. */
export const DEFAULT_SERVICE_CHARGE = 100;

/** Consultation fee + service charge = what the owner pays for a visit (web BookAppointmentPage "Total to Pay"). */
export function appointmentBill(fee: number | undefined, serviceCharge: number = DEFAULT_SERVICE_CHARGE) {
  const f = Number(fee) || 0;
  const s = Number(serviceCharge) || 0;
  return { fee: f, serviceCharge: s, total: Math.round((f + s) * 100) / 100 };
}

type BookableDoctor = { id: string; distanceKm: number; onlineOnly?: boolean; capabilities: { clinic: boolean; online: boolean; home: boolean } };
/** Doctors who take this visit mode, nearest first - web getEligibleDoctors. Emergency is booked as a clinic visit; online-only doctors can't take clinic or home visits. */
export function eligibleDoctors<T extends BookableDoctor>(doctors: T[], mode: string): T[] {
  return doctors
    .filter((d) => (mode === 'Online' ? d.capabilities.online : !d.onlineOnly && (mode === 'Home Care' ? d.capabilities.home : d.capabilities.clinic)))
    .sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
}

/** File name for a downloaded invoice: "WONPET-Invoice-ORD123.pdf" (only letters, digits, - and _ from the order number). */
export const invoiceFileName = (orderNo: string) => `WONPET-Invoice-${String(orderNo || 'order').replace(/[^\w-]+/g, '') || 'order'}.pdf`;
