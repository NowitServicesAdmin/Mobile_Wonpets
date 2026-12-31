import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';
import { REVENUECAT_IOS_KEY } from '../constants/applinks';

export type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };

export class PaymentCancelled extends Error {
  constructor() { super('Payment was cancelled.'); }
}

/** The store took the purchase but our server did not switch the plan on. */
export class PlanNotActivated extends Error {}

export type RazorpayOptions = {
  keyId: string;
  orderId: string;
  amountPaise: number;
  title: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
};

/** True only when the native Razorpay module is actually present in this binary. */
function hasNativeRazorpay(): boolean {
  try {
    if (NativeModules?.RNRazorpayCheckout) return true;
    const t: any = (TurboModuleRegistry as any)?.get?.('RNRazorpayCheckout');
    return !!t;
  } catch {
    return false;
  }
}

type WebRequest = { opts: RazorpayOptions; resolve: (r: RazorpayResult) => void; reject: (e: Error) => void };
let webHandler: ((req: WebRequest) => void) | null = null;
export function registerRazorpayWebHost(fn: ((req: WebRequest) => void) | null) {
  webHandler = fn;
}

async function payNative(opts: RazorpayOptions): Promise<RazorpayResult> {
  const Checkout: any = require('react-native-razorpay').default;
  return Checkout.open({
    key: opts.keyId,
    order_id: opts.orderId,
    amount: opts.amountPaise,
    currency: 'INR',
    name: 'WON PET PRO',
    description: opts.description,
    prefill: opts.prefill,
    theme: { color: '#FF6B00' },
  });
}

function payWeb(opts: RazorpayOptions): Promise<RazorpayResult> {
  return new Promise((resolve, reject) => {
    if (!webHandler) {
      reject(new Error('Payment screen is not ready. Please restart the app and try again.'));
      return;
    }
    webHandler({ opts, resolve, reject });
  });
}

export async function payWithRazorpay(opts: RazorpayOptions): Promise<RazorpayResult> {
  try {
    if (hasNativeRazorpay()) return await payNative(opts);
    return await payWeb(opts);
  } catch (e: any) {
    if (e instanceof PaymentCancelled) throw e;
    if (e?.code === 0 || e?.code === 2 || /cancel/i.test(e?.description || '')) throw new PaymentCancelled();
    throw new Error(e?.description || e?.message || 'Payment failed. Please try again.');
  }
}
/* ------------------------- iOS: Apple In-App Purchase via RevenueCat ------------------------- */
// Apple only allows digital plans to be sold through In-App Purchase, so iOS never opens Razorpay for them.
export const APPLE_IAP = Platform.OS === 'ios';
const RC_KEY = REVENUECAT_IOS_KEY.trim();

/** Product ids as named in RevenueCat, shared by every role: basic_, pro_ and premium_ + month or year. */
export const appleProductId = (planId: string, billing: 'monthly' | 'yearly') =>
  `${planId}_${billing === 'yearly' ? 'year' : 'month'}`;

let rcConfigured = false;

/** The RevenueCat SDK, signed in as this account. */
async function revenueCat(userId: string) {
  // a Test Store key crashes release builds, so it only works in development builds
  if (!RC_KEY || (!__DEV__ && RC_KEY.startsWith('test_'))) throw new Error('Plans cannot be bought on iPhone yet.');
  const Purchases = require('react-native-purchases').default;
  // flag set in the same tick as configure(), so two calls at once cannot configure twice
  if (!rcConfigured) { Purchases.configure({ apiKey: RC_KEY, appUserID: userId }); rcConfigured = true; }
  else if ((await Purchases.getAppUserID()) !== userId) await Purchases.logIn(userId);
  return Purchases;
}

// Read through Offerings, not getProducts(): Expo Go (RevenueCat's preview mode) only supports Offerings.
async function storePackages(userId: string): Promise<any[]> {
  const Purchases = await revenueCat(userId);
  const { all } = await Purchases.getOfferings();
  return Object.values(all).flatMap((o: any) => o.availablePackages);
}

export type AppleProduct = { priceString: string; currencyCode: string };

/** Every product in any RevenueCat offering, by product id. Its currency says which saved price to show. */
export async function appleProducts(userId: string): Promise<Record<string, AppleProduct>> {
  const packages = await storePackages(userId);
  return Object.fromEntries(packages.map((p) => [p.product.identifier, p.product]));
}

export async function buyWithApple(userId: string, productId: string): Promise<void> {
  const pack = (await storePackages(userId)).find((p) => p.product.identifier === productId);
  if (!pack) throw new Error('This plan is not available in the App Store yet.');
  try {
    await (await revenueCat(userId)).purchasePackage(pack);
  } catch (e: any) {
    if (e?.userCancelled) throw new PaymentCancelled();
    throw new Error(e?.message || 'Payment failed. Please try again.');
  }
}