import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, Chip, T, cn } from '../ui';
import { WonPetsAlert, toast } from '../WonPetsAlert';
import { Plan } from '../../data/settings';
import { useSettings } from '../../context/SettingsContext';
import { errorMessage } from '../../services/api';
import { settingsService } from '../../services/settings.service';
import { APPLE_IAP, PaymentCancelled, PlanNotActivated, AppleProduct, appleProductId, appleProducts } from '../../utils/razorpay';
import { useAuth } from '../../context/AuthContext';
import { formatIsoDate } from '../../utils/petAge';
import { inr } from '../../utils/orders';
import { getRegion, hasRate, toInr } from '../../utils/region';
import PlanUsageCard from './PlanUsageCard';

const planBg: Record<string, string> = { basic: 'bg-sky-400', pro: 'bg-purple', premium: 'bg-primary' };
/** A saved App Store price in its own currency, e.g. $44.99 or ₹3,999. */
const storeMoney = (value: number, currency: string) => {
  const digits = Number.isInteger(value) ? 0 : 2;
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
};
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Every payment is shown in the user's currency, like all other prices. A charge made in that
// currency keeps its exact figure; anything else uses the INR value the server saved.
type Charge = { amount: number; paidAmount?: number | null; paidCurrency?: string | null; status: string };
const inrOf = (p: Charge) => {
  const mine = getRegion().currency;
  return p.paidCurrency === mine && hasRate(mine) ? toInr(Number(p.paidAmount)) : Number(p.amount) || 0;
};
const totalPaid = (list: Charge[]) => inr(list.filter((p) => p.status === 'paid').reduce((sum, p) => sum + inrOf(p), 0));

/**
 * How plans work (the server enforces every rule here - this screen only explains them):
 *  - active    : the paid plan is running. Other plans stay locked until it is cancelled (prepaid, no refund).
 *  - expiring  : it ends within a few days. "Renew" adds a new period on top, so no days are lost.
 *  - grace     : the end date has passed but everything still works for a few more days. Renewing keeps the original date.
 *  - paused    : the grace period is over. All data is kept, but nothing new can be added until the plan is renewed.
 * An account that had a paid plan is never moved to the free plan - it is reminded to renew instead.
 */
export default function SubscriptionSection() {
  const { plans, yearlySaving, subscription: sub, expiredPlan: ended, cancelPlan, restorePlan, buyPlan } = useSettings();
  const { user } = useAuth();
  const [products, setProducts] = useState<Record<string, AppleProduct> | null>(null); // null = still loading
  const [priceError, setPriceError] = useState('');
  const [priceTry, setPriceTry] = useState(0);
  const [pickedBilling, setBilling] = useState<'monthly' | 'yearly' | null>(null); // null = toggle not touched
  const paidBilling = sub?.billing ?? ended?.billing;
  const billing = pickedBilling ?? paidBilling ?? 'monthly';
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [history, setHistory] = useState<Awaited<ReturnType<typeof settingsService.getMyPaymentHistory>> | null>(null);
  const [historyError, setHistoryError] = useState('');
  const lastEndDate = sub?.renewsOn ?? ended?.endedOn;

  // loaded up front (the tab shows the count); reloaded on opening a tab and after a purchase moves the end date
  useEffect(() => {
    let stale = false;
    setHistoryError('');
    settingsService.getMyPaymentHistory()
      .then((list) => { if (!stale) setHistory(list); })
      .catch((e) => { if (!stale) setHistoryError(errorMessage(e, 'Could not load your history.')); });
    return () => { stale = true; };
  }, [tab, lastEndDate]);

  const day = (d?: string) => (d ? formatIsoDate(d.slice(0, 10)) : '-');

  const yearly = (m: number) => Math.round((m * 12 * (1 - yearlySaving / 100)) / 10) * 10; // same rounding as the server

  // iOS asks the App Store which products exist and in which currency this account pays
  useEffect(() => {
    if (!APPLE_IAP || !user?.id) return;
    const ids = plans.filter((p) => p.monthly > 0).flatMap((p) => (['monthly', 'yearly'] as const).map((c) => appleProductId(p.id, c)));
    if (!ids.length) return;
    let stale = false; // the plan list changes once the server answers - ignore the older request
    setProducts(null);
    setPriceError('');
    appleProducts(user.id)
      .then((found) => {
        if (stale) return;
        setProducts(found);
        const missing = ids.filter((id) => !found[id]);
        if (missing.length) setPriceError(__DEV__ ? `Not found in any RevenueCat offering: ${missing.join(', ')}.\nYour offerings contain: ${Object.keys(found).join(', ') || 'no products'}.` : 'Some plan prices are not available right now.');
      })
      .catch((e) => { if (!stale) { setProducts({}); setPriceError(errorMessage(e, 'Could not load prices.')); } });
    return () => { stale = true; };
  }, [plans, user?.id, priceTry]);
  /** Price to show for a paid plan; undefined when the App Store has no such product. */
  const priceOf = (p: Plan, cycle: 'monthly' | 'yearly'): string | undefined => {
    if (!APPLE_IAP) return inr(cycle === 'yearly' ? yearly(p.monthly) : p.monthly);
    const product = products?.[appleProductId(p.id, cycle)];
    if (!product) return undefined;
    const row = savedRow(p, product.currencyCode);
    return row?.[cycle] ? storeMoney(row[cycle], row.currency) : product.priceString;
  };
  // The price saved in our database: for the user's region first, then for the currency the store reports
  // (TestFlight often reports USD even for other countries). No saved row = the App Store's own price.
  const savedRow = (p: Plan, storeCurrency: string) =>
    [getRegion().currency, storeCurrency].map((c) => p.storePrices?.find((r) => r.currency === c)).find(Boolean);
  const paidId = sub?.planId ?? ended?.planId;
  // the paid plan on record - even if it has since been removed from the catalogue (shown by its stored name)
  const paidPlan: Plan | undefined = paidId
    ? plans.find((p) => p.id === paidId) ?? { id: paidId, name: paidId.charAt(0).toUpperCase() + paidId.slice(1), emoji: '🐾', monthly: 0, features: [], color: '#7C3AED' }
    : undefined;
  if (!paidPlan && !plans.length) return <Text className={T.small}>Plans are not available right now.</Text>;

  const cancelled = !!sub?.cancelled;
  const running = !!sub; // active or expiring
  const lockedBySub = running && !cancelled; // other plans stay locked until the current one is cancelled
  const hadPaid = !!paidPlan; // once a paid plan was bought, the free plan is not offered again
  const renewable = (sub?.canRenew ?? false) || !!ended;

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); } catch (e) { WonPetsAlert.error('Something went wrong', errorMessage(e)); } finally { setBusy(false); }
  };
  const onCancel = async () => {
    const r = await WonPetsAlert.confirm(
      'Cancel your plan?',
      `You keep every ${paidPlan!.name} benefit until ${formatIsoDate(sub!.renewsOn)}. No refund is issued, and you can restore it any time before then.${user?.role === 'user' ? ' Buying another plan instead removes your current collaborators.' : ''}`,
      { confirmText: 'Cancel plan', cancelText: 'Keep plan' },
    );
    if (r.isConfirmed) run(cancelPlan, 'Plan cancelled. You keep access until it ends.');
  };
  const pay = async (p: Plan, cycle: 'monthly' | 'yearly', renewal: boolean) => {
    if (busy || p.monthly === 0) return;
    const price = priceOf(p, cycle);
    setBusy(true);
    try {
      await buyPlan(p, cycle);
      WonPetsAlert.success(
        renewal ? 'Plan renewed' : 'Plan activated',
        renewal ? `Your ${p.name} plan is renewed (${price}/${cycle === 'yearly' ? 'year' : 'month'}).` : `You are now on the ${p.name} plan (${price}/${cycle === 'yearly' ? 'year' : 'month'}).`,
      );
    } catch (e) {
      if (e instanceof PaymentCancelled) toast.info('Payment cancelled - your plan was not changed.');
      else if (e instanceof PlanNotActivated) WonPetsAlert.error('Plan not activated', e.message);
      else WonPetsAlert.error('Payment failed', errorMessage(e, 'Could not complete the payment. If money was deducted, please contact support with your payment ID.'));
    } finally {
      setBusy(false);
    }
  };
  const pricesLoading = APPLE_IAP && !products;
  const renewPrice = paidPlan ? priceOf(paidPlan, billing) : undefined;
  const renewTitle = renewPrice ? `Renew ${paidPlan!.name} · ${renewPrice}/${billing === 'yearly' ? 'yr' : 'mo'}` : '';

  // the card can show a different currency from the one the store reports - say so before they buy
  const otherCurrency = APPLE_IAP && plans.some((p) => {
    const product = products?.[appleProductId(p.id, billing)];
    const row = product && savedRow(p, product.currencyCode);
    return !!row && row.currency !== product!.currencyCode;
  });

  // a running plan keeps its card even if it has left the catalogue, so it can still be cancelled or restored
  const cards = sub && paidPlan && !plans.some((p) => p.id === paidPlan.id) ? [paidPlan, ...plans] : plans;

  return (
    <View className="gap-3.5">
      {/* ---------- Active / History tabs ---------- */}
      <View className="flex-row gap-3">
        {(['active', 'history'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}
            className={cn('flex-1 items-center rounded-2xl border py-3.5', tab === t ? 'bg-purple border-purple' : 'bg-white border-line')}>
            <Text className={cn('font-extrabold', tab === t ? 'text-white' : 'text-ink')}>{t === 'active' ? 'Active' : history ? `History (${history.length})` : 'History'}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'active' && (<>
      {/* ---------- plan ended warning ---------- */}
      {!!ended && (
        <View className={cn('rounded-2xl border p-3.5 gap-2', ended.state === 'paused' ? 'border-red/30 bg-red-soft' : 'border-yellow/40 bg-yellow-soft')}>
          <View className="flex-row gap-2.5 items-center">
            <Ionicons name={ended.state === 'paused' ? 'pause-circle' : 'time'} size={26} color={ended.state === 'paused' ? colors.red : colors.yellow} />
            <View className="flex-1">
              <Text className={T.h3}>{ended.state === 'paused' ? 'Your account is paused' : `Your ${paidPlan!.name} plan has ended`}</Text>
              <Text className={T.small}>
                {ended.state === 'paused'
                  ? `Your ${paidPlan!.name} plan ended on ${formatIsoDate(ended.endedOn)}. Your pets and records are safe, but you can't add anything new until you renew.`
                  : `It ended on ${formatIsoDate(ended.endedOn)}. Everything keeps working until ${formatIsoDate(ended.graceEndsOn)} (${plural(ended.graceDaysLeft, 'day')} left). Renew to avoid a pause.`}
              </Text>
            </View>
          </View>
          {ended.state === 'grace' && <Text className={T.small}>Renewing now keeps your original billing date ({formatIsoDate(ended.endedOn)}).</Text>}
          {paidPlan!.monthly > 0 && !!renewPrice && <Button disabled={busy} className="py-2.5" title={renewTitle} onPress={() => pay(paidPlan!, billing, true)} />}
        </View>
      )}

      <PlanUsageCard />

      {/* ---------- billing toggle ---------- */}
      <View className="flex-row self-center bg-white rounded-full p-1 border border-line">
        {(['monthly', 'yearly'] as const).map((b) => (
          <Pressable key={b} onPress={() => setBilling(b)} className={cn('px-5 py-2 rounded-full flex-row items-center gap-1.5', billing === b && 'bg-purple')}>
            <Text className={cn('font-extrabold capitalize', billing === b ? 'text-white' : 'text-ink')}>{b}</Text>
            {b === 'yearly' && yearlySaving > 0 && <Text className={cn('text-[10px] font-bold', billing === b ? 'text-white' : 'text-green')}>Save {yearlySaving}%</Text>}
          </Pressable>
        ))}
      </View>

      {!!priceError && (
        <View className="rounded-2xl border border-yellow/40 bg-yellow-soft p-3 gap-1.5">
          <Text className={T.small}>{priceError}</Text>
          <Pressable onPress={() => setPriceTry((n) => n + 1)}><Text className="text-purple font-bold text-xs">Try again</Text></Pressable>
        </View>
      )}

      {otherCurrency && <Text className={cn(T.small, 'text-center')}>Apple charges in your App Store account's currency. Check the amount on the payment sheet before you confirm.</Text>}

      {/* ---------- plan cards ---------- */}
      {cards.map((p) => {
        const samePlan = p.id === paidId;
        const mine = samePlan && billing === paidBilling; // monthly and yearly are separate
        const isFree = p.monthly === 0 && !samePlan;
        const active = samePlan && !!sub; // the running plan: cancel / restore live on this card
        const onFree = !hadPaid && isFree; // never bought a paid plan
        let label: string;
        let enabled = false;
        let renewal = false;
        if (isFree) label = onFree ? 'Current Plan' : 'Not available after a paid plan';
        else if (samePlan && renewable && p.monthly > 0 && (!cancelled || !!ended)) { label = ended ? `Renew ${p.name}` : 'Renew now'; enabled = true; renewal = true; }
        else if (mine || (samePlan && p.monthly === 0)) label = 'Current Plan';
        else if (lockedBySub) label = 'Cancel current plan first';
        else { label = samePlan ? `Switch to ${billing}` : running || ended ? `Switch to ${p.name}` : `Choose ${p.name}`; enabled = true; }
        const current = mine || onFree;
        const price = isFree ? undefined : priceOf(p, billing);
        if (!isFree && !price && enabled) { label = pricesLoading ? 'Loading price...' : 'Price not available'; enabled = false; }
        const per = billing === 'yearly' ? 'year' : 'month';
        const actual = p.actual ?? 0;
        const strike = actual > p.monthly ? (billing === 'yearly' ? yearly(actual) : actual) : 0; // regular price during an offer
        return (
          <View key={p.id} className={cn('bg-white rounded-3xl p-4 gap-2 border', current ? 'border-2 border-purple' : 'border-line')}>
            <View className="flex-row items-center gap-2.5">
              <Text className="text-[34px]">{p.emoji}</Text><Text className={cn(T.h2, 'flex-1')}>{p.name}</Text>
              {!(samePlan && p.monthly === 0) && <View style={{ backgroundColor: p.color }} className="px-2.5 py-1.5 rounded-lg"><Text className="text-white font-extrabold text-xs">{isFree ? 'FREE' : price ? `${price}/${per}` : pricesLoading ? '...' : 'N/A'}</Text></View>}
            </View>
            {strike > 0 && (
              <View className="flex-row justify-end items-center gap-2">
                <Text className="text-[11px] font-bold text-green">Launch offer</Text>
                <Text className={cn(T.small, 'line-through')}>{inr(strike)}/{per}</Text>
              </View>
            )}
            {p.features.map((f) => <View key={f} className="flex-row gap-2 items-center"><Ionicons name="checkmark" size={16} color={colors.green} /><Text className={cn(T.body, 'flex-1')}>{f}</Text></View>)}
            {active && (
              <View className="flex-row items-center gap-2 mt-1">
                {cancelled ? <Chip label="Cancelled" tone="red" /> : sub!.state === 'expiring' ? <Chip label={`Ends in ${plural(sub!.daysLeft, 'day')}`} tone="yellow" /> : <Chip label="Active" tone="green" />}
                <Text className={cn(T.small, 'flex-1')}>
                  {sub!.billing === 'yearly' ? 'Billed yearly' : 'Billed monthly'} · {cancelled ? 'access until' : 'valid until'} {formatIsoDate(sub!.renewsOn)}
                </Text>
              </View>
            )}
            {active && cancelled ? (
              <>
                {!mine && p.monthly > 0 && <Button title={busy ? 'Please wait...' : label} disabled={!enabled || busy} className={enabled ? planBg[p.id] : undefined} onPress={() => pay(p, billing, renewal)} />}
                <Button disabled={busy} title="Restore plan" onPress={() => run(restorePlan, 'Plan restored')} />
              </>
            ) : (
              <>
                {(!active || !mine || enabled) && <Button title={busy && enabled ? 'Please wait...' : label} disabled={!enabled || busy} className={enabled ? planBg[p.id] : undefined} onPress={() => pay(p, billing, renewal)} />}
                {active && (
                  <Pressable disabled={busy} onPress={onCancel} className="border-[1.5px] border-red rounded-full py-3 items-center">
                    <Text className="text-red font-extrabold">Cancel plan</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        );
      })}

      </>)}

      {/* ---------- full subscription history ---------- */}
      {tab === 'history' && !!history?.length && (
        <View className="bg-purple rounded-3xl p-4 flex-row items-center justify-between gap-3">
          <View>
            <Text className="text-white font-bold text-xs">Total paid</Text>
            <Text className="text-white text-xs">{plural(history.filter((h) => h.status === 'paid').length, 'payment')}</Text>
          </View>
          <Text className="flex-1 text-right text-white font-black text-xl">{totalPaid(history)}</Text>
        </View>
      )}
      {tab === 'history' && (
        <View className="bg-white rounded-3xl p-4 gap-3 border border-line">
          {historyError ? <Text className="text-red text-xs">{historyError}</Text>
          : !history ? <Text className={T.small}>Loading...</Text>
          : !history.length ? <Text className={T.small}>No subscription history yet.</Text>
          : history.map((h) => {
            const now = Date.now();
            const [label, tone] = h.status !== 'paid' ? [h.status, 'red' as const]
              : h.replaced ? ['Cancelled', 'yellow' as const]
              : h.startDate && new Date(h.startDate).getTime() > now ? ['Upcoming', 'yellow' as const]
              : h.endDate && new Date(h.endDate).getTime() > now ? ['Current', 'green' as const]
              : ['Ended', 'red' as const];
            return (
              <View key={h._id} className="border-t border-line pt-3 gap-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className={cn(T.body, 'flex-1 font-extrabold capitalize')}>{h.planName} · {h.billingCycle}{h.notes === 'renewal' ? ' · renewal' : ''}</Text>
                  <Text className="font-extrabold text-ink">{inr(inrOf(h))}</Text>
                </View>
                <Text className={T.small}>{day(h.startDate)} to {day(h.endDate)}</Text>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className={cn(T.small, 'flex-1')}>Paid {day(h.paidAt ?? h.createdAt)}{h.paymentId ? ` · ${h.paymentId}` : ''}</Text>
                  <Chip label={label} tone={tone} />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {tab === 'active' && <Text className={cn(T.small, 'text-center')}>Plans are prepaid and non-refundable. When a plan ends you get a short grace period with full access and reminders - nothing is deleted.</Text>}
    </View>
  );
}