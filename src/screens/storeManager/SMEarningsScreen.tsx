import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Empty, Gradient, cn } from '../../components/ui';
import { DashboardSkeleton } from '../../components/Skeletons';
import { toast } from '../../components/WonPetsAlert';
import {
  AreaChart, LoadError, SMCard, SMCardHead, SMTitle, SM_PAD, SM_TINT, Sparkline, changeColor, changeLabel, inr0, inrShort, numShort,
} from '../../components/storeManager/SMUI';
import { useRemote } from '../../hooks/useRemote';
import { Earnings, smService } from '../../services/storeManager.service';
import { useStoreManager } from '../../context/StoreManagerContext';

type Icon = keyof typeof Ionicons.glyphMap;
type Range = 7 | 30 | 90;
const RANGES: { value: Range; label: string }[] = [{ value: 7, label: '7D' }, { value: 30, label: '30D' }, { value: 90, label: '90D' }];

/** The five stat cards of the web Earnings page (same order, same titles). */
const CARDS: { key: keyof Earnings['stats']; title: string; money: boolean; icon: Icon; tint: keyof typeof SM_TINT }[] = [
  { key: 'revenue', title: 'Total Revenue', money: true, icon: 'wallet', tint: 'green' },
  { key: 'orders', title: 'Delivered Orders', money: false, icon: 'bag-check', tint: 'purple' },
  { key: 'net', title: 'Net Earnings', money: true, icon: 'cash', tint: 'orange' },
  { key: 'payouts', title: 'Total Payouts', money: true, icon: 'card', tint: 'pink' },
  { key: 'pending', title: 'Pending Payout', money: true, icon: 'time', tint: 'blue' },
];
const csv = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** Earnings Overview (web SMEarnings): stat cards, revenue trend (7D / 30D / 90D), earnings breakdown, summary + export. */
export default function SMEarningsScreen({ navigation }: any) {
  const { tick } = useStoreManager();
  const [range, setRange] = useState<Range>(7);
  const q = useRemote(() => smService.earnings(range), [range], tick);
  const d = q.data;

  const exportCsv = async () => {
    const rows = d?.transactions ?? [];
    if (!rows.length) return toast.error('No transactions to export yet.');
    const header = ['Order ID', 'Date', 'Order Status', 'Payment Method', 'Payment Status', 'Gross Sales', 'Coupons Funded', 'Net Amount', 'Payout Status'];
    const lines = rows.map((r) => [r.orderId, new Date(r.date).toLocaleString('en-IN'), r.status, r.paymentMethod, r.paymentStatus, r.gross, r.couponCost, r.net, r.payoutStatus].map(csv).join(','));
    try { await Share.share({ title: 'Store earnings', message: [header.join(','), ...lines].join('\n') }); } catch { toast.error('Could not open the share sheet.'); }
  };

  if (q.loading && !d) return <DashboardSkeleton />;
  if (q.error && !d) return <LoadError message={q.error} onRetry={q.reload} />;
  if (!d) return null;

  const t = d.trend;
  const sm = d.summary;
  const breakdown = d.breakdown.map((b) => ({ label: b.name, value: b.value, color: b.color }));
  const breakdownTotal = breakdown.reduce((s, b) => s + b.value, 0);
  const payoutPct = sm.netEarnings > 0 ? Math.min(100, Math.round((sm.totalPayouts / sm.netEarnings) * 100)) : 0;
  const couponPct = sm.totalRevenue > 0 ? ((sm.couponCost / sm.totalRevenue) * 100).toFixed(1) : '0.0';
  const tiles: { label: string; value: string; icon: Icon; tint: keyof typeof SM_TINT }[] = [
    { label: 'Total Revenue', value: inrShort(sm.totalRevenue), icon: 'wallet', tint: 'green' },
    { label: `Coupons Funded · ${couponPct}%`, value: inrShort(sm.couponCost), icon: 'pricetag', tint: 'purple' },
    { label: 'COD Earnings', value: inrShort(sm.codEarnings), icon: 'cash', tint: 'blue' },
    { label: 'Success Rate', value: `${d.successRate}%`, icon: 'shield-checkmark', tint: 'green' },
  ];

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName={SM_PAD}
      refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.primary} />}>
      <SMTitle title="Earnings Overview" subtitle="Track your store earnings, transactions and payouts."
        right={
          <Pressable onPress={exportCsv} accessibilityRole="button" accessibilityLabel="Export report" className="flex-row items-center gap-1 rounded-xl bg-primary px-3 py-2 active:opacity-80">
            <Ionicons name="download-outline" size={14} color="#fff" /><Text className="text-white font-bold text-[12px]">Export</Text>
          </Pressable>
        } />

      {/* Top stat cards hidden
      <View className="flex-row flex-wrap gap-2">
        {CARDS.map((c, i) => {
          const s = d.stats[c.key];
          const tn = SM_TINT[c.tint];
          const lone = i === CARDS.length - 1;
          return (
            <View key={c.key} className={cn(lone ? 'w-full' : 'w-[48.8%]', 'bg-white rounded-2xl border border-line px-2.5 py-2')}>
              <View className="flex-row items-center gap-2">
                <View style={{ backgroundColor: tn.bg }} className="w-8 h-8 rounded-full items-center justify-center"><Ionicons name={c.icon} size={15} color={tn.fg} /></View>
                <View className="flex-1">
                  <Text className="text-[10.5px] font-semibold text-muted" numberOfLines={1}>{c.title}</Text>
                  <Text className="text-[17px] font-black text-ink leading-[21px]" numberOfLines={1} adjustsFontSizeToFit>{c.money ? inrShort(s.value) : numShort(s.value)}</Text>
                </View>
                <Sparkline values={s.spark} color={tn.fg} width={lone ? 90 : 44} height={22} />
              </View>
              <Text style={{ color: changeColor(s.change) }} className="text-[10.5px] font-bold mt-1">{changeLabel(s.change)} <Text className="text-muted font-normal">vs prev {range}d</Text></Text>
            </View>
          );
        })}
      </View>
      */}

      {/* revenue trend */}
      <SMCard>
        <SMCardHead title="Revenue Trend" caption={`Daily revenue from delivered orders · last ${range} days`}
          right={
            <View className="flex-row bg-cream rounded-full p-0.5 border border-line">
              {RANGES.map((r) => (
                <Pressable key={r.value} onPress={() => setRange(r.value)} accessibilityRole="button" className={cn('px-2.5 py-1 rounded-full', range === r.value && 'bg-primary')}>
                  <Text className={cn('text-[11px] font-bold', range === r.value ? 'text-white' : 'text-muted')}>{r.label}</Text>
                </Pressable>
              ))}
            </View>
          } />
        <View className="flex-row items-center gap-2 mb-1.5">
          <Text className="text-[20px] font-black text-ink">{inrShort(t.periodTotal)}</Text>
          <View style={{ backgroundColor: (t.change ?? 0) >= 0 ? '#DCFCE7' : '#FEE2E2' }} className="rounded-full px-1.5 py-0.5">
            <Text style={{ color: changeColor(t.change) }} className="text-[10.5px] font-bold">{changeLabel(t.change)}</Text>
          </View>
        </View>
        <View>
          <AreaChart data={t.data} format={inrShort} maxLabels={6} height={125} />
          {!t.data.some((x) => x.value > 0) && (
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <Text className="text-[12px] text-muted bg-white/90 rounded-full px-3 py-1.5">No delivered orders in this period yet</Text>
            </View>
          )}
        </View>
        <View className="flex-row mt-2 pt-2 border-t border-line">
          {([['Average Revenue', inrShort(t.average), colors.text], ['Peak Day', inrShort(t.peak), colors.text], ['Growth', changeLabel(t.change), changeColor(t.change)]] as const).map(([k, v, c]) => (
            <View key={k} className="flex-1 items-center"><Text className="text-[10.5px] text-muted">{k}</Text><Text style={{ color: c }} className="text-[14px] font-extrabold">{v}</Text></View>
          ))}
        </View>
      </SMCard>

      {/* earnings breakdown */}
      <SMCard>
        <SMCardHead title="Earnings Breakdown" caption="Where your revenue goes" />
        {breakdown.length ? (
          <View>
            <Text className="text-[26px] leading-8 font-black text-ink">{inrShort(breakdownTotal)}</Text>
            <Text className="text-[11px] text-muted">Total</Text>
            <View className="flex-row h-3 rounded-full overflow-hidden bg-cream gap-0.5 mt-2.5 mb-1">
              {breakdown.filter((x) => x.value > 0).map((x) => <View key={x.label} style={{ flex: x.value, backgroundColor: x.color }} />)}
            </View>
            {breakdown.map((x, i) => (
              <View key={x.label} className={cn('flex-row items-center gap-2.5 py-2.5', i > 0 && 'border-t border-line')}>
                <View style={{ backgroundColor: x.color }} className="w-1.5 h-8 rounded-full" />
                <Text className="flex-1 text-[13px] font-bold text-ink" numberOfLines={2}>{x.label}</Text>
                <View className="items-end">
                  <Text className="text-[14px] font-black text-ink">{inrShort(x.value)}</Text>
                  <Text className="text-[11px] text-muted">{((x.value / (breakdownTotal || 1)) * 100).toFixed(1)}%</Text>
                </View>
              </View>
            ))}
          </View>
        ) : <Empty emoji="🧾" title="Breakdown appears once you have delivered orders." />}
      </SMCard>

      {/* summary */}
      <SMCard>
        <SMCardHead title="Summary" caption={`Performance over the last ${range} days`} />
        <Gradient colorsArr={['#FF8A1F', '#FF6B00']} className="rounded-3xl p-4 overflow-hidden">
          <View className="flex-row items-center justify-between">
            <Text className="text-[13px] font-bold text-white">Net Earnings</Text>
            <View className="flex-row items-center gap-1 rounded-full bg-white px-2.5 py-1">
              <Ionicons name={(t.change ?? 0) < 0 ? 'trending-down' : 'trending-up'} size={12} color={changeColor(t.change)} />
              <Text style={{ color: changeColor(t.change) }} className="text-[11px] font-bold">{changeLabel(t.change)}</Text>
            </View>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit className="text-[32px] leading-10 font-black text-white mt-0.5">{inr0(sm.netEarnings)}</Text>
          <View className="h-2 rounded-full bg-white/30 overflow-hidden mt-3"><View style={{ width: `${payoutPct}%` }} className="h-2 rounded-full bg-white" /></View>
          <Text className="text-[11px] text-white mt-1.5">{payoutPct}% paid out</Text>
          <View className="flex-row bg-white rounded-2xl mt-3 py-2.5">
            {([['Paid out', sm.totalPayouts], ['Pending', sm.pendingPayout]] as const).map(([k, v], i) => (
              <View key={k} className={cn('flex-1 items-center', i > 0 && 'border-l border-line')}>
                <Text className="text-[11px] text-muted">{k}</Text>
                <Text className="text-[16px] font-black text-ink">{inrShort(v)}</Text>
              </View>
            ))}
          </View>
        </Gradient>
        <View className="mt-2">
          {tiles.map((x, i) => (
            <View key={x.label} className={cn('flex-row items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}>
              <View style={{ backgroundColor: SM_TINT[x.tint].bg }} className="w-9 h-9 rounded-xl items-center justify-center"><Ionicons name={x.icon} size={17} color={SM_TINT[x.tint].fg} /></View>
              <Text className="flex-1 text-[13px] font-semibold text-muted">{x.label}</Text>
              <Text className="text-[15px] font-black text-ink">{x.value}</Text>
            </View>
          ))}
        </View>
        <Pressable onPress={() => navigation.navigate('SMReports')} accessibilityRole="button" className="flex-row items-center justify-center gap-1 rounded-2xl bg-primary-soft h-11 mt-2 active:opacity-80">
          <Text className="text-primary font-extrabold text-[13px]">View detailed report</Text><Ionicons name="chevron-forward" size={15} color={colors.primary} />
        </Pressable>
      </SMCard>
    </ScrollView>
  );
}