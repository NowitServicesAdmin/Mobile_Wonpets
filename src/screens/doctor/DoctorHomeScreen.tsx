import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Chip, Gradient, cn } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import AppointmentCard from '../../components/appointments/AppointmentCard';
import RescheduleSheet from '../../components/appointments/RescheduleSheet';
import { DashboardSkeleton } from '../../components/Skeletons';
import { toast } from '../../components/WonPetsAlert';
import { Panel, PanelHeader, TONES, DTone } from '../../components/doctor/DoctorUI';
import CompletableRow, { ROW_EXIT_TOTAL_MS } from '../../components/dashboard/CompletableRow';
import { useRemote } from '../../hooks/useRemote';
import { useDoctorActions } from '../../hooks/useDoctorActions';
import { doctorService } from '../../services/doctor.service';
import { useDoctor } from '../../context/DoctorContext';
import { useManaged } from '../../context/ManagedContext';
import { useChat } from '../../context/ChatContext';
import { useSharedToday } from '../../hooks/useSharedToday';
import { SharedWithMeSection } from '../../components/dashboard/MyPetsSection';
import { useAuth } from '../../context/AuthContext';
import type { Appointment } from '../../data/mock';
import { timeToMinutes } from '../../utils/schedule';
import { inr } from '../../utils/orders';
import PlanEndedBanner from '../../components/settings/PlanEndedBanner';
import ProfileCompletionCard, { DOCTOR_SECTION } from '../../components/ProfileCompletionCard';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { ClinicalUpdates, PerformanceInsights } from '../../components/doctor/DashboardInsights';

type Icon = keyof typeof Ionicons.glyphMap;

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning,' : h < 17 ? 'Good Afternoon,' : 'Good Evening,';
};

// Today's list shows about four visits; any more scroll inside the card instead of stretching the page.
const APPT_ROW_H = 52, APPT_ROW_GAP = 8, APPT_LIST_MAX = APPT_ROW_H * 4 + APPT_ROW_GAP * 3;

/** One of the four tiles in Today at a Glance. */
function OverviewTile({ icon, tone, label, value, sub }: { icon: Icon; tone: DTone; label: string; value: string; sub: string }) {
  const t = TONES[tone];
  return (
    <View className={cn('w-[48.8%] min-h-[82px] flex-row items-center gap-2.5 rounded-2xl p-2.5', t.pale)}>
      <View className={cn('w-10 h-10 rounded-full items-center justify-center', t.soft)}>
        <Ionicons name={icon} size={20} color={t.fg} />
      </View>
      <View className="flex-1">
        <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-slate-600" numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
        <Text maxFontSizeMultiplier={1.1} className="text-[17px] font-extrabold text-slate-900" numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
        <Text maxFontSizeMultiplier={1.1} className="text-[10.5px] text-slate-500" numberOfLines={1} adjustsFontSizeToFit>{sub}</Text>
      </View>
    </View>
  );
}

/** Slim "all done" note shown once the last visit of the day has slid away. */
function DoneNote({ show }: { show: boolean }) {
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!show) { op.setValue(0); return; }
    Animated.timing(op, { toValue: 1, duration: 350, delay: ROW_EXIT_TOTAL_MS, useNativeDriver: true }).start();
  }, [show]);
  if (!show) return null;
  return (
    <Animated.View style={{ opacity: op }} className="flex-row items-center justify-center gap-2 py-4">
      <Text className="text-2xl">🎉</Text>
      <View>
        <Text className="text-[14px] font-bold text-ink">All done for today</Text>
        <Text className="text-[11px] text-muted">Completed visits are tucked away.</Text>
      </View>
    </Animated.View>
  );
}

/** Hero card: soft cream gradient, big orange name, round photo and a white quick-stats strip. */
function DoctorHero({ name, image, remaining, next, rate, earned, onNext, onEarnings }: {
  name: string; image?: string | null; remaining: number; next?: Appointment; rate: number; earned: string; onNext: () => void; onEarnings: () => void;
}) {
  return (
    <Gradient colorsArr={['#FFEFCE', '#FFFFFF']} className="rounded-3xl p-3.5 border border-[#F2C46D] overflow-hidden">
      <Chip label={`${remaining} ${remaining === 1 ? 'Appointment' : 'Appointments'} Remaining`} tone="white" />
      <View className="flex-row items-center gap-3 mt-2.5">
        <View className="flex-1">
          <Text maxFontSizeMultiplier={1.1} className="text-[13px] font-semibold text-muted">{greeting()}</Text>
          <Text maxFontSizeMultiplier={1.1} className="text-[22px] font-black text-primary leading-7" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>Dr. {name} 👋</Text>
          <Text maxFontSizeMultiplier={1.1} className="text-[12px] text-muted leading-4 mt-1" numberOfLines={2}>
            {remaining ? 'Your patients are counting on you today. ' : 'No visits left for today. '}<Text className="text-green font-bold">Thank you for caring.</Text> 🧡
          </Text>
        </View>
        <View className="rounded-full p-1 bg-orange-300">
          <View className="rounded-full bg-white p-1"><Avatar image={image} emoji="🩺" size={68} /></View>
        </View>
      </View>
      <View className="flex-row bg-white rounded-2xl border border-line mt-3 py-2">
        <Pressable disabled={!next} onPress={onNext} accessibilityRole="button" className="flex-1 flex-row items-center justify-center gap-2.5 border-r border-line px-2 active:opacity-70">
          <View className="w-9 h-9 rounded-full bg-purple-soft items-center justify-center"><Ionicons name="calendar-outline" size={18} color={colors.purple} /></View>
          <View className="flex-shrink">
            <Text maxFontSizeMultiplier={1.1} className="font-extrabold text-ink text-[15px]" numberOfLines={1}>{next?.time ?? '-'}</Text>
            <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted" numberOfLines={1}>{next ? `Next · ${next.pet}` : 'Next visit'}</Text>
          </View>
        </Pressable>
        <Pressable onPress={onEarnings} accessibilityRole="button" className="flex-1 flex-row items-center justify-center gap-2.5 px-2 active:opacity-70">
          <View className="w-9 h-9 rounded-full bg-green-soft items-center justify-center"><Ionicons name="trending-up" size={18} color={colors.green} /></View>
          <View className="flex-shrink">
            <Text maxFontSizeMultiplier={1.1} className="font-extrabold text-ink text-[15px]" numberOfLines={1}>{rate}%</Text>
            <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted" numberOfLines={1}>{earned} earned</Text>
          </View>
        </Pressable>
      </View>
    </Gradient>
  );
}

export default function DoctorHomeScreen({ navigation }: any) {
  const { tick } = useDoctor();
  const { user } = useAuth();
  const { hasShared } = useManaged();
  const shared = useSharedToday();
  const { startConversation } = useChat();
  const completion = useProfileCompletion();
  const [resched, setResched] = useState<Appointment | null>(null);
  const dash = useRemote(() => doctorService.dashboard(), [], tick);
  const pending = useRemote(() => doctorService.pending(), [], tick);
  const earnings = useRemote(() => doctorService.earnings({ range: 'month' }), [], tick);
  const reload = () => { dash.reloadQuiet(); pending.reloadQuiet(); earnings.reloadQuiet(); completion.refresh(); };
  const act = useDoctorActions(reload);

  const d = dash.data;
  const today = useMemo(() => (d?.schedule ?? []).filter((a) => a.status !== 'Cancelled').sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time)), [d]);
  const remaining = today.filter((a) => a.status !== 'Completed');
  const completedToday = today.length - remaining.length;
  const completionPct = today.length ? Math.round((completedToday / today.length) * 100) : 0;
  const next = remaining[0];
  const open = (a: Appointment) => navigation.navigate('DoctorAppointment', { id: a.id });
  const requests = pending.data ?? [];

  const reschedule = async (patch: { isoDate: string; time: string }) => {
    if (!resched) return false;
    try { await doctorService.reschedule(resched.id, patch.isoDate, patch.time); toast.success('Appointment moved'); reload(); return true; }
    catch (e: any) { toast.error(e.message); return false; }
  };
  const chatWithOwner = async (ownerId: string) => {
    const cid = await startConversation('collab', ownerId);
    if (cid) navigation.navigate('ChatThread', { conversationId: cid });
  };

  if (dash.loading && !d) return <DashboardSkeleton />;

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="p-3.5 gap-3 pb-8"
      refreshControl={<RefreshControl refreshing={dash.refreshing} onRefresh={() => { dash.reload(); pending.reloadQuiet(); earnings.reloadQuiet(); completion.refresh(); }} tintColor={colors.primary} />}>

      <PlanEndedBanner onRenew={() => navigation.navigate('DoctorProfile', { open: 'subscription', at: Date.now() })} />

      <ProfileCompletionCard completion={completion.data}
        onOpen={(focus) => navigation.navigate('DoctorProfile', { open: DOCTOR_SECTION[focus] ?? 'profile', at: Date.now() })} />

      <DoctorHero
        name={(user?.name ?? 'Doctor').replace(/^dr\.?\s+/i, '').trim().split(' ')[0]} image={user?.profileImage}
        remaining={remaining.length} next={next} rate={d?.stats.completionRate ?? 0} earned={inr(d?.overview.revenue ?? 0)}
        onNext={() => next && open(next)} onEarnings={() => navigation.navigate('Earnings')} />

      {requests.length > 0 && (
        <Panel compact className="border-amber-200">
          <PanelHeader compact icon="notifications" tone="amber" title="Waiting for you" caption={`${requests.length} new request${requests.length === 1 ? '' : 's'}`}
            action={requests.length > 1 ? `View All (${requests.length})` : undefined}
            onAction={() => navigation.navigate('Manage', { screen: 'DoctorSchedule', params: { tab: 'requests' }, initial: false })} />
          <AppointmentCard key={requests[0].id} viewer="doctor" item={requests[0]} onOpen={() => open(requests[0])} actions={act.actionsFor(requests[0])} />
        </Panel>
      )}

      {/* today at a glance */}
      <Panel compact>
        <View className="flex-row items-center gap-2.5 mb-2.5">
          <View className="w-10 h-10 rounded-full bg-orange-50 items-center justify-center">
            <Ionicons name="stats-chart" size={18} color={colors.primary} />
          </View>
          <Text maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit className="flex-1 text-[16px] font-extrabold text-slate-900">Today at a Glance</Text>
          <Pressable onPress={() => navigation.navigate('DoctorCalendar', { mode: 'doctor' })} accessibilityRole="button"
            className="flex-row items-center gap-1.5 rounded-full bg-orange-50 px-3 py-2 active:opacity-70">
            <Ionicons name="calendar-outline" size={14} color={colors.primary} />
            <Text className="text-[12px] font-bold text-orange-600">View Calendar</Text>
          </Pressable>
        </View>

        <View className="flex-row flex-wrap justify-between gap-y-2">
          <OverviewTile icon="calendar-outline" tone="purple" label="Next Appointment" value={next ? next.time : 'None'} sub={next?.pet || 'All done for today'} />
          <OverviewTile icon="time-outline" tone="orange" label="Working Hours" value={`${d?.overview.workingHours ?? 8} hrs`} sub="Today's Shift" />
          <OverviewTile icon="checkmark-circle-outline" tone="green" label="Visits Completed" value={`${completedToday} / ${today.length}`} sub={`${completionPct}% Completion`} />
          <OverviewTile icon="paw" tone="red" label="Appointments Left" value={String(remaining.length)} sub={remaining.length ? 'Pending visits' : 'No pending visits'} />
        </View>

        {/* today's visits - a completed visit slides away */}
        {today.length > 0 && (
          <View className="mt-3">
            <Text className="text-[11px] font-semibold text-muted mb-1.5">{remaining.length} {remaining.length === 1 ? 'visit' : 'visits'} left today</Text>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={remaining.length > 4} style={{ maxHeight: APPT_LIST_MAX }}>
              {today.map((a) => {
                const [hh = '--', mer = ''] = (a.time ?? '').split(' ');
                const isNext = a.id === next?.id;
                return (
                  <CompletableRow key={a.id} done={a.status === 'Completed'} gap={APPT_ROW_GAP}>
                    <Pressable onPress={() => open(a)} accessibilityRole="button" accessibilityLabel={`${a.pet} at ${a.time}`}
                      style={{ height: APPT_ROW_H }} className={cn('flex-row items-center gap-2.5 rounded-2xl border px-2.5 active:opacity-70', isNext ? 'bg-orange-50 border-orange-200' : 'bg-cream border-line')}>
                      <View className="w-[46px] items-center">
                        <Text maxFontSizeMultiplier={1.1} className="text-[13px] font-extrabold text-orange-600">{hh}</Text>
                        <Text maxFontSizeMultiplier={1.1} className="text-[9px] font-bold text-orange-600 uppercase">{mer}</Text>
                      </View>
                      <Avatar image={a.petImage} emoji={a.emoji} size={34} />
                      <View className="flex-1">
                        <Text maxFontSizeMultiplier={1.1} className="text-[13px] font-bold text-slate-900" numberOfLines={1}>{a.pet}</Text>
                        <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-slate-500" numberOfLines={1}>{[a.owner, a.mode].filter(Boolean).join(' • ') || a.reason || 'Consultation'}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={15} color="#CBD5E1" />
                    </Pressable>
                  </CompletableRow>
                );
              })}
            </ScrollView>
            <DoneNote show={remaining.length === 0} />
          </View>
        )}
      </Panel>

      <PerformanceInsights data={earnings.data ?? null} range="month" />

      {hasShared && (
        <SharedWithMeSection
          pets={shared.pets}
          onOpen={(p) => navigation.navigate('SharedPets', { petId: p.id })}
          onChat={(p) => chatWithOwner(p.ownerId)}
          onViewAll={() => navigation.navigate('SharedPets')}
          onChatOwners={() => navigation.navigate('Chat', { tab: 'collab' })}
        />
      )}

      <ClinicalUpdates />

      {resched && <RescheduleSheet visible viewer="doctor" appointment={{ ...resched, doctorId: user?.id }} onClose={() => setResched(null)} onConfirm={reschedule} />}
    </ScrollView>
  );
}