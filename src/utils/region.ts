/**
 * Region settings (country, time zone, currency), same rules as the web utils/localization.js.
 * Prices in the database are in INR. They are shown in the user's currency using the rates
 * from GET /users/region/rates (1 INR = rates[CODE]); payments are still charged in INR.
 * When a currency has no rate yet, amounts stay in INR.
 */

export type Region = { country: string; timeZone: string; currency: string };
export type RegionSource = 'auto' | 'manual';

export const DEFAULT_REGION: Region = { country: 'IN', timeZone: 'Asia/Kolkata', currency: 'INR' };

const COUNTRY_CURRENCY_TEXT = `
IN:INR US:USD CA:CAD MX:MXN GB:GBP IE:EUR AT:EUR BE:EUR CY:EUR EE:EUR FI:EUR FR:EUR DE:EUR GR:EUR IT:EUR
LV:EUR LT:EUR LU:EUR MT:EUR NL:EUR PT:EUR SK:EUR SI:EUR ES:EUR HR:EUR AE:AED SA:SAR QA:QAR KW:KWD OM:OMR
BH:BHD SG:SGD MY:MYR AU:AUD NZ:NZD JP:JPY CN:CNY HK:HKD KR:KRW TH:THB ID:IDR PH:PHP VN:VND LK:LKR NP:NPR
BD:BDT PK:PKR CH:CHF SE:SEK NO:NOK DK:DKK PL:PLN CZ:CZK HU:HUF RO:RON BG:BGN IS:ISK RU:RUB UA:UAH TR:TRY
IL:ILS JO:JOD LB:LBP EG:EGP ZA:ZAR NG:NGN KE:KES GH:GHS TZ:TZS UG:UGX ET:ETB MA:MAD DZ:DZD TN:TND BR:BRL
AR:ARS CL:CLP CO:COP PE:PEN UY:UYU KZ:KZT UZ:UZS MM:MMK KH:KHR MV:MVR BT:BTN AF:AFN IQ:IQD IR:IRR TW:TWD
MU:MUR`;

export const COUNTRY_CURRENCY: Record<string, string> = Object.fromEntries(
  COUNTRY_CURRENCY_TEXT.trim().split(/\s+/).map((pair) => pair.split(':') as [string, string]),
);

const COUNTRY_TZ_TEXT = `
IN:Asia/Kolkata US:America/New_York CA:America/Toronto MX:America/Mexico_City GB:Europe/London IE:Europe/Dublin
AT:Europe/Vienna BE:Europe/Brussels FI:Europe/Helsinki FR:Europe/Paris DE:Europe/Berlin GR:Europe/Athens
IT:Europe/Rome NL:Europe/Amsterdam PT:Europe/Lisbon ES:Europe/Madrid AE:Asia/Dubai SA:Asia/Riyadh QA:Asia/Qatar
KW:Asia/Kuwait OM:Asia/Muscat BH:Asia/Bahrain SG:Asia/Singapore MY:Asia/Kuala_Lumpur AU:Australia/Sydney
NZ:Pacific/Auckland JP:Asia/Tokyo CN:Asia/Shanghai HK:Asia/Hong_Kong KR:Asia/Seoul TH:Asia/Bangkok
ID:Asia/Jakarta PH:Asia/Manila VN:Asia/Ho_Chi_Minh LK:Asia/Colombo NP:Asia/Kathmandu BD:Asia/Dhaka PK:Asia/Karachi
CH:Europe/Zurich SE:Europe/Stockholm NO:Europe/Oslo DK:Europe/Copenhagen PL:Europe/Warsaw CZ:Europe/Prague
HU:Europe/Budapest RO:Europe/Bucharest TR:Europe/Istanbul IL:Asia/Jerusalem EG:Africa/Cairo ZA:Africa/Johannesburg
NG:Africa/Lagos KE:Africa/Nairobi GH:Africa/Accra BR:America/Sao_Paulo AR:America/Argentina/Buenos_Aires
CL:America/Santiago CO:America/Bogota PE:America/Lima RU:Europe/Moscow UA:Europe/Kyiv MV:Indian/Maldives
BT:Asia/Thimphu MM:Asia/Yangon KH:Asia/Phnom_Penh TW:Asia/Taipei MU:Indian/Mauritius`;

export const COUNTRY_TZ: Record<string, string> = Object.fromEntries(
  COUNTRY_TZ_TEXT.trim().split(/\s+/).map((pair) => {
    const i = pair.indexOf(':');
    return [pair.slice(0, i), pair.slice(i + 1)];
  }),
);

const TZ_COUNTRY: Record<string, string> = {
  ...Object.fromEntries(Object.entries(COUNTRY_TZ).map(([c, tz]) => [tz, c])),
  'Asia/Calcutta': 'IN',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Vancouver': 'CA',
  'Australia/Melbourne': 'AU',
  'Australia/Perth': 'AU',
  'Europe/Kiev': 'UA',
  'Asia/Saigon': 'VN',
};

/** Used when the phone's Intl cannot give a symbol (older Hermes builds). */
const SYMBOLS: Record<string, string> = {
  INR: '₹', USD: '$', CAD: '$', AUD: '$', NZD: '$', SGD: '$', HKD: '$', MXN: '$', TWD: '$',
  EUR: '€', GBP: '£', JPY: '¥', CNY: '¥', KRW: '₩', AED: 'AED', SAR: 'SAR', THB: '฿',
  PHP: '₱', VND: '₫', NGN: '₦', ILS: '₪', TRY: '₺', RUB: '₽', UAH: '₴', BDT: '৳', LKR: 'Rs', NPR: 'Rs', PKR: 'Rs',
};

const state: Region & { rates: Record<string, number> } = { ...DEFAULT_REGION, rates: { INR: 1 } };

export const getRegion = (): Region => ({ country: state.country, timeZone: state.timeZone, currency: state.currency });

export const setRegion = (next: Partial<Region> = {}) => {
  if (next.country) state.country = next.country;
  if (next.timeZone) state.timeZone = next.timeZone;
  if (next.currency) state.currency = next.currency;
};

export const setRates = (rates?: Record<string, number> | null) => {
  if (rates && typeof rates === 'object') state.rates = { ...rates, INR: 1 };
};

/** Back to India / INR (used on sign out). */
export const resetRegion = () => {
  Object.assign(state, DEFAULT_REGION);
};

export const hasRate = (currency: string) => currency === 'INR' || !!state.rates[currency];

const shownCurrency = (wanted?: string) => {
  const c = wanted || state.currency;
  return hasRate(c) ? c : 'INR';
};

const localeTag = () => `en-${state.country}`;

/** Convert an INR amount to the user's currency as a plain number. */
export const fromInr = (inr: number, currency: string = state.currency) => {
  const n = Number(inr);
  if (!Number.isFinite(n)) return 0;
  if (currency === 'INR' || !hasRate(currency)) return n;
  return n * state.rates[currency];
};

/** Turn what the user typed in their currency back into INR (for price filters). */
export const toInr = (amount: number, currency: string = state.currency) => {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  if (currency === 'INR' || !hasRate(currency)) return n;
  return n / state.rates[currency];
};

/** Just the symbol, e.g. "₹", "$", "€" (for labels and placeholders). */
export const currencySymbol = (currency?: string) => {
  const code = shownCurrency(currency);
  if (SYMBOLS[code]) return SYMBOLS[code];
  try {
    const nf = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' } as Intl.NumberFormatOptions);
    const part = typeof nf.formatToParts === 'function' ? nf.formatToParts(0).find((p) => p.type === 'currency') : undefined;
    return part?.value || code;
  } catch {
    return code;
  }
};

/** Digits with grouping; INR uses Indian grouping (1,00,000). Whole numbers have no decimals. */
const groupDigits = (value: number, currency: string) => {
  const fixed = Number(value.toFixed(2));
  const decimals = Number.isInteger(fixed) ? 0 : 2;
  try {
    return fixed.toLocaleString(currency === 'INR' ? 'en-IN' : localeTag(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  } catch {
    return fixed.toFixed(decimals);
  }
};

/** Show an amount stored in INR in the user's currency (or `currency`). "₹1,299" / "$15.46". */
export const formatMoney = (inrAmount: number, currency?: string) => {
  const amount = Number(inrAmount);
  const safe = Number.isFinite(amount) ? amount : 0;
  const code = shownCurrency(currency);
  const value = fromInr(safe, code);
  const symbol = currencySymbol(code);
  const digits = groupDigits(Math.abs(value), code);
  const sign = value < 0 ? '-' : '';
  // codes without a symbol read better with a space: "AED 45.20"
  return /^[A-Z]{2,3}$|^Rs$/.test(symbol) ? `${sign}${symbol} ${digits}` : `${sign}${symbol}${digits}`;
};

/** Short form for tight spots: ₹2.5L / ₹12K / $1.2K. */
export const formatMoneyCompact = (inrAmount: number) => {
  const code = shownCurrency();
  const value = fromInr(Number(inrAmount) || 0, code);
  const symbol = currencySymbol(code);
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const trim = (n: number) => String(Number(n.toFixed(1)));
  if (code === 'INR') {
    if (abs >= 1e7) return `${sign}${symbol}${trim(abs / 1e7)}Cr`;
    if (abs >= 1e5) return `${sign}${symbol}${trim(abs / 1e5)}L`;
  } else {
    if (abs >= 1e9) return `${sign}${symbol}${trim(abs / 1e9)}B`;
    if (abs >= 1e6) return `${sign}${symbol}${trim(abs / 1e6)}M`;
  }
  if (abs >= 1e3) return `${sign}${symbol}${trim(abs / 1e3)}K`;
  return `${sign}${symbol}${Math.round(abs)}`;
};

/* ------------------------------------------------------------ settings options ---- */

const displayName = (code: string, type: 'region' | 'currency') => {
  try {
    const DN = (Intl as any).DisplayNames;
    return DN ? new DN(['en'], { type }).of(code) || code : code;
  } catch {
    return code;
  }
};

export const countryName = (code: string) => displayName(code, 'region');
export const currencyName = (code: string) => displayName(code, 'currency');

export const countryOptions = () =>
  Object.keys(COUNTRY_CURRENCY)
    .map((code) => {
      const name = countryName(code);
      return { value: code, label: name === code ? code : `${name} (${code})` };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

export const currencyOptions = () =>
  [...new Set(Object.values(COUNTRY_CURRENCY))]
    .map((code) => {
      const name = currencyName(code);
      const sym = SYMBOLS[code] && SYMBOLS[code] !== code ? ` ${SYMBOLS[code]}` : '';
      return { value: code, label: `${name === code ? code : `${name} (${code})`}${sym}` };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

/** Time zones the app knows (one per supported country), plus `include` (the saved or device zone). */
export const timeZoneOptions = (include?: string) => {
  const zones = [...new Set([...Object.values(COUNTRY_TZ), ...Object.keys(TZ_COUNTRY)])];
  if (include && !zones.includes(include)) zones.unshift(include);
  return zones.sort().map((value) => ({ value, label: value.replace(/_/g, ' ') }));
};

/** Values to suggest when the user picks a country by hand. */
export const defaultsForCountry = (country: string) => ({
  currency: COUNTRY_CURRENCY[country] || state.currency,
  timeZone: COUNTRY_TZ[country] || state.timeZone,
});

export const deviceTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_REGION.timeZone;
  } catch {
    return DEFAULT_REGION.timeZone;
  }
};

/** Region from the phone's time zone, or null when it does not map to a supported country. */
export const detectRegion = (timeZone: string = deviceTimeZone()): Region | null => {
  const country = TZ_COUNTRY[timeZone] || '';
  if (!country || !COUNTRY_CURRENCY[country]) return null;
  return { country, timeZone, currency: COUNTRY_CURRENCY[country] };
};
