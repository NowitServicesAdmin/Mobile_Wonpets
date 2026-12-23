import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Empty, cn } from '../../components/ui';
import { DashboardSkeleton } from '../../components/Skeletons';
import { WonPetsAlert, toast } from '../../components/WonPetsAlert';
import BottomSheet from '../../components/common/BottomSheet';
import DateFields from '../../components/DateFields';
import { Button } from '../../components/ui';
import { AreaChart, Donut, LoadError, SMCard, SMCardHead, SMPills, SMStat, SMStatGrid, SMTitle, SM_PAD, SM_TINT, changeColor, changeLabel, inr0, inrShort, numShort } from '../../components/storeManager/SMUI';
import { useRemote } from '../../hooks/useRemote';
import { ReportQuery, ReportRange, Reports, smService } from '../../services/storeManager.service';
import { useStoreManager } from '../../context/StoreManagerContext';
import { useSettings } from '../../context/SettingsContext';
import { growthChipOf, isFeatureAllowed, reportRangeError } from '../../utils/planLimits';

const RANGES: ReportRange[] = ['7D', '30D', '3M', '6M', '1Y'];
const localIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

type Tab = 'revenue' | 'orders' | 'products' | 'customers';
const TABS: { key: Tab; label: string }[] = [{ key: 'revenue', label: 'Revenue' }, { key: 'orders', label: 'Orders' }, { key: 'products', label: 'Products' }, { key: 'customers', label: 'Customers' }];
type ViewMode = 'table' | 'chart';
const VIEWS: { key: ViewMode; label: string }[] = [{ key: 'table', label: 'Table' }, { key: 'chart', label: 'Graphs' }];
/** Column widths of the period table: period, revenue, orders, products sold, customers. */
const COLS = [1.3, 1.6, 0.9, 0.8, 1.1];
const TableRow = ({ cells, head, total }: { cells: (string | number)[]; head?: boolean; total?: boolean }) => (
  <View className={cn('flex-row items-center px-3', head ? 'py-2 bg-primary-soft' : 'py-2.5 border-t border-line', total && 'bg-cream')}>
    {cells.map((v, i) => (
      <Text key={i} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit style={{ flex: COLS[i], textAlign: i ? 'right' : 'left' }}
        className={head ? 'text-[10.5px] font-bold text-primary' : cn('text-[12px] text-ink', (total || i === 1) && 'font-extrabold')}>{v}</Text>
    ))}
  </View>
);
const csv = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const stamp = () => new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Plain-text report (what the web PDF contains), for the share sheet. */
const reportText = (r: Reports) => [
  'WONPET - Store Report', `Generated on ${stamp()}`, '',
  `Delivered revenue: ${inr0(r.summary.revenue)}`, `Completed orders: ${r.summary.orders}`, `Products sold: ${r.summary.productsSold}`, `Unique customers: ${r.summary.customers}`, '',
  'MONTHLY TREND', ...r.monthly.map((m) => `${m.month}: ${inr0(m.revenue)} · ${m.orders} orders · ${m.products} products · ${m.customers} customers`), '',
  'TOP PRODUCTS', ...r.topProducts.map((p, i) => `${i + 1}. ${p.name} - ${p.sold} sold - ${inr0(p.revenue)}`),
].join('\n');
/** Spreadsheet-ready CSV (the web Excel export's three sheets, one after another). */
const reportCsv = (r: Reports) => [
  'Metric,Value', `Delivered Revenue (INR),${r.summary.revenue}`, `Completed Orders,${r.summary.orders}`, `Products Sold,${r.summary.productsSold}`, `Unique Customers,${r.summary.customers}`, '',
  'Month,Revenue (INR),Orders,Products Sold,Customers', ...r.monthly.map((m) => [m.month, m.revenue, m.orders, m.products, m.customers].map(csv).join(',')), '',
  'Rank,Product,Units Sold,Revenue (INR)', ...r.topProducts.map((p, i) => [i + 1, p.name, p.sold, p.revenue].map(csv).join(',')),
].join('\n');

/** Reports & Analytics (web ReportsPage): delivered totals, monthly trend per metric, top products, export. */
export default function SMReportsScreen() {
  const { tick } = useStoreManager();
  const [period, setPeriod] = useState<ReportQuery>({ range: '30D' });
  const q = useRemote(() => smService.reports(period), [period.range, period.startDate, period.endDate], tick);
  const [tab, setTab] = useState<Tab>('revenue');
  const [view, setView] = useState<ViewMode>('table');
  const [newest, setNewest] = useState(true);
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState({ startDate: '', endDate: '' });
  const today = localIso();
  const draftError = reportRangeError(draft.startDate, draft.endDate, today);
  // plan: "basic" analysis shows the summary only; export is its own switch (web usePlanLimits)
  const { limits } = useSettings();
  const canExport = isFeatureAllowed(limits?.limits, 'reportExport');
  const hasAdvanced = limits?.limits?.reportAnalysis !== 'basic';
  const periodLabel = period.range === 'custom' && period.startDate && period.endDate ? `${shortDate(period.startDate)} – ${shortDate(period.endDate)}` : period.range;

  if (q.loading && !q.data) return <DashboardSkeleton />;
  if (q.error && !q.data) return <LoadError message={q.error} onRetry={q.reload} />;
  const r = q.data!;
  const s = r.summary;

  // monthly buckets are "Jan 2026"-style, daily / weekly ones are short already
  const series = r.monthly.map((m) => ({ label: r.granularity === 'Monthly' ? m.month.slice(0, 3) : m.month, value: m[tab] }));
  const total = tab === 'revenue' ? inrShort(s.revenue) : numShort(tab === 'orders' ? s.orders : tab === 'products' ? s.productsSold : s.customers);
  const fmt = tab === 'revenue' ? inrShort : numShort;
  // growth vs the previous period of the same length, worked out by the server
  const growth = (k: 'revenue' | 'orders' | 'products' | 'customers') => growthChipOf(r.growth[k]);
  const soldTotal = s.productsSold || r.topProducts.reduce((a, p) => a + p.sold, 0);
  const PIE = ['#F97316', '#8B5CF6', '#22C55E', '#3B82F6', '#EC4899', '#F59E0B'];
  /* Top stats hidden
  const stats: SMStat[] = [
    { title: 'Revenue', value: inrShort(s.revenue), icon: 'cash', ...SM_TINT.orange, chip: growth('revenue') },
    { title: 'Orders', value: numShort(s.orders), icon: 'bag-check', ...SM_TINT.purple, chip: growth('orders') },
    { title: 'Products Sold', value: numShort(s.productsSold), icon: 'cube', ...SM_TINT.green, chip: growth('products') },
    { title: 'Customers', value: numShort(s.customers), icon: 'people', ...SM_TINT.blue, chip: growth('customers') },
  ];
  */

  // the table lists only the periods that had activity, like the web table
  const active = r.monthly.filter((m) => m.revenue || m.orders || m.products || m.customers);
  const rows = newest ? [...active].reverse() : active;
  const change = r.growth[tab];

  const share = async (kind: 'text' | 'csv') => {
    if (!canExport) return WonPetsAlert.error('Upgrade required', "Report export isn't included in your current plan. Upgrade your plan to download reports.");
    try {
      await Share.share({ title: 'WONPET Store Report', message: kind === 'csv' ? reportCsv(r) : reportText(r) });
    } catch { toast.error('Could not open the share sheet.'); }
  };

  const label = TABS.find((t) => t.key === tab)?.label;
  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName={SM_PAD}
      refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.primary} />}>
      <SMTitle title="Reports & Analytics" subtitle="Track your store performance and insights"
        right={
          <View className="flex-row gap-1.5">
            {([['text', 'PDF', 'document-text', '#EF4444'], ['csv', 'Excel', 'grid', '#16A34A']] as const).map(([k, l, icon, fg]) => (
              <Pressable key={k} onPress={() => share(k)} accessibilityRole="button" accessibilityLabel={`Export ${l}`} className="flex-row items-center gap-1 rounded-xl border border-line bg-white px-2.5 py-1.5 active:bg-primary-soft">
                <Ionicons name={icon} size={14} color={fg} /><Text className="text-[11.5px] font-bold text-ink">{l}</Text>
              </Pressable>
            ))}
          </View>
        } />
      <View className="flex-row flex-wrap items-center gap-1.5">
        {RANGES.map((k) => (
          <Pressable key={k} onPress={() => setPeriod({ range: k })} accessibilityRole="button" accessibilityState={{ selected: period.range === k }}
            className={cn('px-3 py-1.5 rounded-full border', period.range === k ? 'bg-primary border-primary' : 'bg-white border-line')}>
            <Text className={cn('text-[11.5px] font-bold', period.range === k ? 'text-white' : 'text-muted')}>{k}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => { setDraft({ startDate: period.startDate ?? '', endDate: period.endDate ?? '' }); setCustomOpen(true); }} accessibilityRole="button" accessibilityLabel="Custom date range"
          className={cn('flex-row items-center gap-1 px-3 py-1.5 rounded-full border', period.range === 'custom' ? 'bg-primary border-primary' : 'bg-white border-line')}>
          <Ionicons name="calendar-outline" size={12} color={period.range === 'custom' ? '#fff' : colors.muted} />
          <Text className={cn('text-[11.5px] font-bold', period.range === 'custom' ? 'text-white' : 'text-muted')}>{period.range === 'custom' ? periodLabel : 'Custom'}</Text>
        </Pressable>
      </View>
      {/* <SMStatGrid stats={stats} /> */}
      <SMPills value={view} onChange={setView} options={VIEWS} />

      {view === 'chart' ? (<>
      <SMCard>
        <SMPills value={tab} onChange={setTab} options={TABS} />
        <View className="flex-row items-center justify-between mt-2.5 mb-1">
          <View><Text className="text-[13px] font-extrabold text-ink">{label} Overview</Text><Text className="text-[11px] text-muted">{r.granularity} report · {periodLabel}</Text></View>
          <View className="items-end">
            <Text className="text-[18px] font-black text-ink">{total}</Text>
            {change !== null && <Text style={{ color: changeColor(change) }} className="text-[10.5px] font-bold">{changeLabel(change)} vs previous</Text>}
          </View>
        </View>
        {!hasAdvanced
          ? <Empty emoji="🔒" title="Advanced analysis is locked" body="Your plan shows the summary only. Upgrade your plan to see the trend chart and top products." />
          : series.length ? <AreaChart data={series} format={fmt} height={130} /> : <Empty emoji="📈" title="No data yet" body="Delivered orders build up this chart." />}
      </SMCard>

      <SMCard>
        <SMCardHead title="Top Selling Products" caption="Best performers in the selected period" />
        {!hasAdvanced ? <Empty emoji="🔒" title="Upgrade to see top products" /> : r.topProducts.length ? (
          <View className="flex-row items-center gap-3">
            <Donut size={110} stroke={15} centerValue={soldTotal} centerLabel="Sold"
              data={r.topProducts.map((p, i) => ({ label: p.name, value: p.sold, color: PIE[i % PIE.length] }))} />
            <View className="flex-1 gap-2">
              {r.topProducts.map((p, i) => (
                <View key={p.id} className="flex-row items-center gap-1.5">
                  <View style={{ backgroundColor: PIE[i % PIE.length] }} className="w-2.5 h-2.5 rounded-full" />
                  <View className="flex-1"><Text className="text-[12px] font-semibold text-ink" numberOfLines={1}>{p.name}</Text><Text className="text-[10.5px] text-muted">{numShort(p.sold)} sold</Text></View>
                  <Text className="text-[12.5px] font-bold text-ink">{soldTotal ? Math.round((p.sold / soldTotal) * 100) : 0}%</Text>
                </View>
              ))}
            </View>
          </View>
        ) : <Empty emoji="📦" title="No sales available" body="Nothing sold in this period." />}
      </SMCard>
      </>) : (
        <View className="bg-white rounded-2xl border border-line overflow-hidden">
          <View className="flex-row items-center justify-between px-3 py-2.5">
            <View><Text className="text-[13px] font-extrabold text-ink">{r.granularity} report</Text><Text className="text-[11px] text-muted">{periodLabel} · {rows.length} period{rows.length === 1 ? '' : 's'}</Text></View>
            {hasAdvanced && (
              <Pressable onPress={() => setNewest((v) => !v)} accessibilityRole="button" accessibilityLabel={`Sorted ${newest ? 'newest' : 'oldest'} first, tap to reverse`} className="flex-row items-center gap-1 rounded-xl border border-line px-2.5 py-1.5 active:bg-primary-soft">
                <Ionicons name="swap-vertical" size={13} color={colors.primary} /><Text className="text-[11.5px] font-bold text-ink">{newest ? 'Newest' : 'Oldest'}</Text>
              </Pressable>
            )}
          </View>
          {!hasAdvanced
            ? <Empty emoji="🔒" title="Advanced analysis is locked" body="Upgrade your plan to see the period table." />
            : rows.length ? (<>
              <TableRow head cells={['Period', 'Revenue', 'Orders', 'Sold', 'Customers']} />
              {rows.map((m) => <TableRow key={m.month} cells={[m.month, inr0(m.revenue), m.orders, m.products, m.customers]} />)}
              <TableRow total cells={['Total', inr0(s.revenue), s.orders, s.productsSold, s.customers]} />
            </>) : <Empty emoji="📋" title="No data yet" body="Delivered orders in this period show up here." />}
        </View>
      )}

      <BottomSheet visible={customOpen} onClose={() => setCustomOpen(false)} title="Custom range"
        footer={<Button disabled={!!draftError} title="Apply" onPress={() => { setPeriod({ range: 'custom', ...draft }); setCustomOpen(false); }} />}>
        <View className="gap-3">
          <DateFields label="Start date" value={draft.startDate} max={draft.endDate || today} onChange={(d) => setDraft((x) => ({ ...x, startDate: d }))} />
          <DateFields label="End date" value={draft.endDate} min={draft.startDate || undefined} max={today} onChange={(d) => setDraft((x) => ({ ...x, endDate: d }))} />
          {!!draftError && !!(draft.startDate && draft.endDate) && <Text className="text-[11.5px] text-red-500">{draftError}</Text>}
        </View>
      </BottomSheet>
    </ScrollView>
  );
}