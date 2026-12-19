import React, { useState } from 'react';
import { Image, LayoutAnimation, Platform, Pressable, ScrollView, Text, UIManager, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { cn } from '../ui';
import { Panel, PanelHeader, TONES, type DTone } from './DoctorUI';
import { TrendChart } from './EarningsCharts';
import type { EarningsData, EarningsRange } from '../../services/doctor.service';
import { inr } from '../../utils/orders';
import { compareLabel, dailyThought } from '../../utils/doctorDashboard';

type IconName = keyof typeof Ionicons.glyphMap;

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) UIManager.setLayoutAnimationEnabledExperimental(true);

/** Earnings Trend + Performance Insights range (the web dashboard's filter tiles; the custom range lives on the Earnings page). */
export const DASH_RANGES: { key: Exclude<EarningsRange, 'custom'>; label: string }[] = [
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: '3months', label: 'Last 3 Months' },
  { key: 'year', label: 'This Year' },
];

function RangeChips({ value, onChange }: { value: string; onChange: (r: Exclude<EarningsRange, 'custom'>) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5 pr-2" className="mb-3">
      {DASH_RANGES.map((r) => {
        const on = value === r.key;
        return (
          <Pressable key={r.key} onPress={() => onChange(r.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
            className={cn('px-3 py-1.5 rounded-full border', on ? 'bg-primary border-primary' : 'bg-white border-orange-100')}>
            <Text maxFontSizeMultiplier={1.1} className={cn('text-[11.5px] font-bold', on ? 'text-white' : 'text-ink')}>{r.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Earnings Trend: range chips and the area chart of earnings per day / week / month. */
export function EarningsTrendPanel({ data, range, onRange, onOpen }: { data: EarningsData | null; range: string; onRange: (r: Exclude<EarningsRange, 'custom'>) => void; onOpen: () => void }) {
  const points = (data?.trend ?? []).map((p) => ({ label: p.label, fullLabel: p.fullLabel, value: p.earnings }));
  const hasData = points.some((p) => p.value > 0);
  return (
    <Panel compact>
      <PanelHeader compact icon="layers" title="Earnings Trend" caption={data ? `${inr(data.stats.total)} · ${compareLabel(data.range.key || range)}` : undefined} action="Details" onAction={onOpen} />
      <RangeChips value={range} onChange={onRange} />
      {hasData
        ? <TrendChart data={points} money height={140} />
        : <View className="h-[110px] items-center justify-center rounded-2xl bg-orange-50/60"><Text className="text-[12px] text-muted">No completed consultations in this period.</Text></View>}
    </Panel>
  );
}

function Growth({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <View className={cn('flex-row items-center gap-0.5 rounded-full px-1.5 py-0.5', up ? 'bg-green-100' : 'bg-red-100')}>
      <Ionicons name={up ? 'arrow-up' : 'arrow-down'} size={9} color={up ? '#16A34A' : '#DC2626'} />
      <Text className={cn('text-[9.5px] font-bold', up ? 'text-green-700' : 'text-red-600')}>{Math.abs(value)}%</Text>
    </View>
  );
}

/** One compact insight card (four sit side by side): icon badge, big value, label and a small caption or growth pill. */
function InsightTile({ icon, tone, value, label, sub, growth }: { icon: IconName; tone: DTone; value: string; label: string; sub?: string; growth?: number }) {
  const t = TONES[tone];
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ''}${growth != null ? `, ${growth >= 0 ? 'up' : 'down'} ${Math.abs(growth)} percent` : ''}`}
      className="flex-1 rounded-2xl border border-line bg-white px-1.5 py-2.5 items-center overflow-hidden"
      style={{ shadowColor: '#7C2D12', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }}
    >
      <View className={cn('absolute -right-4 -top-4 w-12 h-12 rounded-full opacity-70', t.pale)} />
      <View className={cn('w-9 h-9 rounded-xl items-center justify-center', t.soft)}><Ionicons name={icon} size={17} color={t.fg} /></View>
      <Text maxFontSizeMultiplier={1.1} className="text-[16px] font-black text-ink mt-2 w-full text-center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text>
      <Text maxFontSizeMultiplier={1.1} className="text-[10.5px] font-bold text-slate-700 mt-0.5 w-full text-center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
      <View className="h-[18px] mt-1 justify-center">
        {growth != null
          ? <Growth value={growth} />
          : <Text maxFontSizeMultiplier={1.1} className="text-[9.5px] text-muted text-center" numberOfLines={1}>{sub || ' '}</Text>}
      </View>
    </View>
  );
}

/** Performance Insights: four separate cards (earnings growth, consultations completed, average consultation, best earning day) for the chosen range. */
export function PerformanceInsights({ data, range }: { data: EarningsData | null; range: string }) {
  const s = data?.stats;
  const best = data?.bestDay;
  const key = data?.range.key || range;
  const label = DASH_RANGES.find((r) => r.key === key)?.label ?? data?.range.label ?? '';
  const growth = s?.totalGrowth ?? 0;
  return (
    <View>
      <View className="flex-row items-center gap-2 mb-3 px-1">
        <View className="w-8 h-8 rounded-full bg-purple-100 items-center justify-center"><Ionicons name="locate" size={15} color="#8B5CF6" /></View>
        <Text maxFontSizeMultiplier={1.1} className="flex-1 text-[15px] font-extrabold text-ink" numberOfLines={1}>Performance Insights</Text>
        {!!label && <View className="rounded-full bg-orange-50 border border-orange-100 px-2.5 py-1"><Text className="text-[10.5px] font-bold text-primary">{label}</Text></View>}
      </View>
      <View className="flex-row gap-2">
        <InsightTile icon="trending-up" tone="green" value={`${growth >= 0 ? '+' : ''}${growth}%`} label="Earnings" sub={compareLabel(key)} />
        <InsightTile icon="calendar-outline" tone="orange" value={String(s?.completed ?? 0)} label="Completed" growth={s?.completedGrowth ?? 0} />
        <InsightTile icon="medkit-outline" tone="blue" value={inr(s?.average ?? 0)} label="Avg. Visit" growth={s?.averageGrowth ?? 0} />
        <InsightTile icon="trophy-outline" tone="purple" value={best ? inr(best.earnings) : '--'} label="Best Day" sub={best ? best.label : 'No data'} />
      </View>
    </View>
  );
}

/* --------------------------------------------------------------- clinical updates ---- */

const CVM_UPDATES = 'https://www.fda.gov/AnimalVeterinary/NewsEvents/CVMUpdates/default.htm';
const ytSearch = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
type Update = { tag: string; title: string; meta: string; url?: string; id?: string; icon?: IconName; tone?: DTone };

// Same items and sources as the web Learning Hub (FDA Center for Veterinary Medicine + dvm360).
const UPDATES: Record<'medicines' | 'topics' | 'videos', Update[]> = {
  medicines: [
    { tag: 'New approval', title: 'First drug approved to delay congestive heart failure in dogs', meta: 'FDA CVM · Dec 19, 2025', url: CVM_UPDATES, icon: 'heart-outline', tone: 'red' },
    { tag: 'Full approval', title: 'First oral treatment for canine lymphoma gets full approval', meta: 'FDA CVM · Jan 16, 2026', url: CVM_UPDATES, icon: 'medical-outline', tone: 'purple' },
    { tag: 'New for cats', title: 'AMODIP (amlodipine) chewable tablets approved for cats', meta: 'FDA CVM · Apr 29, 2026', url: 'https://www.fda.gov/animal-veterinary/product-safety-information/dear-veterinarian-letter-describes-benefits-using-amodip-amlodipine-besylate-tablets-animal-patients', icon: 'medical-outline', tone: 'blue' },
    { tag: 'Behavior', title: 'First drug for noise aversion and separation anxiety in dogs', meta: 'FDA CVM · May 6, 2026', url: CVM_UPDATES, icon: 'bulb-outline', tone: 'green' },
  ],
  topics: [
    { tag: 'Parasitology', title: 'FDA-authorized and approved drugs for New World screwworm', meta: 'dvm360 · Jun 8, 2026', url: 'https://dvm360.com/view/fda-authorized-and-approved-animal-drugs-for-new-world-screwworm', icon: 'bug-outline', tone: 'orange' },
    { tag: 'Emergency use', title: 'First generic drug authorized for screwworm myiasis in dogs and cats', meta: 'dvm360 · Jun 2026', url: 'https://www.dvm360.com/view/fda-authorizes-first-generic-drug-to-combat-nws-myiasis-in-pets', icon: 'bandage-outline', tone: 'red' },
    { tag: 'Stewardship', title: 'FDA finalizes antimicrobial safety guidance for animal drugs', meta: 'FDA CVM · Aug 5, 2026', url: CVM_UPDATES, icon: 'shield-checkmark-outline', tone: 'green' },
    { tag: 'Neurology', title: 'Conditional approval for Chiari-like malformation and syringomyelia in dogs', meta: 'FDA CVM · May 12, 2026', url: CVM_UPDATES, icon: 'bulb-outline', tone: 'purple' },
  ],
  videos: [
    { id: 'b_ubLUo4rTI', tag: 'Technique', title: 'Fear Free cat exam: considerate approach and gentle control', meta: 'Clinical handling' },
    { id: 'VliTIWQgv3U', tag: 'Technique', title: 'Low stress handling: cat sedation technique', meta: 'Clinical handling' },
    { tag: 'CE lecture', title: 'Canine lymphoma: current treatment options', meta: 'Search on YouTube', url: ytSearch('canine lymphoma treatment update veterinary oncology lecture'), icon: 'logo-youtube', tone: 'red' },
    { tag: 'CE lecture', title: 'New World screwworm: clinical briefing for vets', meta: 'Search on YouTube', url: ytSearch('New World screwworm veterinarians clinical briefing'), icon: 'logo-youtube', tone: 'red' },
  ],
};
const TABS: [keyof typeof UPDATES, string][] = [['medicines', 'New Medicines'], ['topics', 'Hot Topics'], ['videos', 'Videos']];

/** Clinical Updates (web Learning Hub): new medicines, hot topics and videos; each opens in the in-app browser. A daily thought sits underneath. */
export function ClinicalUpdates() {
  const [tab, setTab] = useState<keyof typeof UPDATES>('medicines');
  const [expanded, setExpanded] = useState(false); // closed by default
  const toggle = () => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setExpanded((v) => !v); };
  const open = (u: Update) => WebBrowser.openBrowserAsync(u.id ? `https://www.youtube.com/watch?v=${u.id}` : u.url || CVM_UPDATES).catch(() => {});
  return (
    <Panel compact>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`Clinical Updates, ${expanded ? 'collapse' : 'expand'}`} className={cn('flex-row items-center gap-2', expanded && 'mb-2.5')}>
        <View className="w-8 h-8 rounded-full bg-orange-100 items-center justify-center"><Ionicons name="book" size={15} color="#F97316" /></View>
        <View className="flex-1">
          <Text maxFontSizeMultiplier={1.1} className="text-[15px] font-extrabold text-ink" numberOfLines={1}>Clinical Updates</Text>
          {!expanded && <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted" numberOfLines={1}>New medicines, hot topics & videos</Text>}
        </View>
        {expanded && tab !== 'videos' && (
          <Pressable onPress={() => WebBrowser.openBrowserAsync(CVM_UPDATES).catch(() => {})} accessibilityRole="button" className="rounded-full bg-primary-soft px-2.5 py-1 active:opacity-70">
            <Text className="text-xs font-bold text-primary">All FDA updates</Text>
          </Pressable>
        )}
        <View className="w-7 h-7 rounded-full bg-orange-50 items-center justify-center"><Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color="#F97316" /></View>
      </Pressable>
      {expanded && (
        <>
      <View className="flex-row bg-orange-50 rounded-full p-1 mb-3">
        {TABS.map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} className={cn('flex-1 py-1.5 rounded-full items-center', tab === k && 'bg-primary')}>
            <Text maxFontSizeMultiplier={1.1} className={cn('text-[11.5px] font-bold', tab === k ? 'text-white' : 'text-slate-600')}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <View className="gap-2">
        {UPDATES[tab].map((u) => {
          const t = TONES[u.tone ?? 'orange'];
          return (
            <Pressable key={u.title} onPress={() => open(u)} accessibilityRole="link" accessibilityLabel={u.title} className="flex-row items-center gap-3 rounded-2xl border border-line bg-white p-2.5 active:bg-orange-50">
              {u.id
                ? <View className="w-16 h-11 rounded-xl overflow-hidden bg-slate-200 items-center justify-center">
                    <Image source={{ uri: `https://img.youtube.com/vi/${u.id}/hqdefault.jpg` }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />
                    <View className="w-6 h-6 rounded-full bg-black/60 items-center justify-center"><Ionicons name="play" size={12} color="#fff" /></View>
                  </View>
                : <View className={cn('w-11 h-11 rounded-xl items-center justify-center', t.soft)}><Ionicons name={u.icon ?? 'newspaper-outline'} size={19} color={t.fg} /></View>}
              <View className="flex-1">
                <Text className={cn('text-[10px] font-bold uppercase', t.text)} numberOfLines={1}>{u.tag}</Text>
                <Text className="text-[13px] font-bold text-ink leading-[17px]" numberOfLines={2}>{u.title}</Text>
                <Text className="text-[10.5px] text-muted" numberOfLines={1}>{u.meta}</Text>
              </View>
              <Ionicons name="open-outline" size={15} color="#CBD5E1" />
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row items-start gap-1.5 mt-3">
        <Ionicons name="chatbox-ellipses-outline" size={13} color="#F97316" />
        <Text className="flex-1 text-[11px] text-muted leading-4">{dailyThought()}</Text>
      </View>
        </>
      )}
    </Panel>
  );
}