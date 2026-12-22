import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useProfileCompletion } from '../hooks/useProfileCompletion';
import { colors } from '../theme';
import type { ProfileCompletion } from '../services/settings.service';

/** Backend section key -> profile page to open. */
export const DOCTOR_SECTION: Record<string, string> = { profile: 'profile', additional: 'clinic', documents: 'documents', kyc: 'kyc' };
export const SM_SECTION: Record<string, string> = { profile: 'profile', additional: 'store', documents: 'documents', kyc: 'kyc' };

type Props = {
  completion: ProfileCompletion | null;
  /** Called with the backend section key (`profile`, `additional`, `documents`, `kyc`) of the next unfinished step. */
  onOpen: (focus: string) => void;
};

/** Simple "Complete your profile" card: percentage, progress bar and the next step. The whole card is one tap.
 *  Renders nothing until the profile is loaded, and disappears once everything is filled in. */
export default function ProfileCompletionCard({ completion, onOpen }: Props) {
  if (!completion || completion.completed) return null;

  const pending = completion.sections.filter((s) => !s.completed);
  const next = pending[0];
  if (!next) return null;

  const pct = Math.max(0, Math.min(100, completion.percentage));
  const more = pending.length > 1 ? ` · ${pending.length} steps left` : '';

  return (
    <Pressable
      onPress={() => onOpen(next.focus)}
      accessibilityRole="button"
      accessibilityLabel={`Complete your profile, ${pct} percent done. Next: ${next.label}`}
      className="flex-row items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-3.5 active:opacity-80"
    >
      <View className="w-10 h-10 rounded-xl bg-orange-100 items-center justify-center">
        <Ionicons name="person-circle-outline" size={22} color={colors.primary} />
      </View>

      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <Text maxFontSizeMultiplier={1.1} className="text-[14px] font-bold text-ink">Complete your profile</Text>
          <Text maxFontSizeMultiplier={1.1} className="text-[13px] font-extrabold text-primary">{pct}%</Text>
        </View>

        <View className="h-1.5 rounded-full bg-orange-100 overflow-hidden mt-1.5">
          <View className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </View>

        <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted mt-1.5" numberOfLines={1}>
          Next: {next.label} ({next.done}/{next.total}){more}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={colors.primary} />
    </Pressable>
  );
}

function Requirement({ done, title, text }: { done: boolean; title: string; text: string }) {
  return (
    <View className="flex-row items-start gap-3 rounded-2xl border border-orange-100 bg-orange-50 p-3">
      <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={done ? '#22C55E' : colors.primary} />
      <View className="flex-1">
        <Text className="text-[14px] font-bold text-ink">{title}</Text>
        <Text className="text-[12px] text-muted mt-0.5">{text}</Text>
      </View>
    </View>
  );
}

function LockedScreen({ children }: { children: React.ReactNode }) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { data, failed, refresh } = useProfileCompletion();

  if (!data) {
    return (
      <View className="flex-1 items-center justify-center gap-3 px-8 bg-white">
        {failed ? (
          <>
            <Text className="text-[13px] text-muted text-center">We could not check your account status.</Text>
            <Pressable onPress={refresh} accessibilityRole="button" className="rounded-xl bg-primary px-5 py-3 active:opacity-80">
              <Text className="text-[13px] font-bold text-white">Try again</Text>
            </Pressable>
          </>
        ) : <ActivityIndicator color={colors.primary} />}
      </View>
    );
  }

  const verified = data.approvalStatus === 'approved';
  if (verified && data.completed) return <>{children}</>;

  const rejected = data.approvalStatus === 'rejected';
  const pending = data.sections.filter((s) => !s.completed);
  const next = pending[0];

  const openSettings = () => {
    const doctor = user?.role === 'doctor';
    const open = (doctor ? DOCTOR_SECTION : SM_SECTION)[next.focus] ?? 'profile';
    navigation.navigate(doctor ? 'DoctorMain' : 'SMMain', { screen: doctor ? 'DoctorProfile' : 'SMProfile', params: { open, at: Date.now() } });
  };

  return (
    <ScrollView className="flex-1 bg-white" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingBottom: 120 }}>
      <View className="items-center">
        <View className="w-16 h-16 rounded-3xl bg-orange-100 items-center justify-center">
          <Ionicons name="lock-closed" size={28} color={colors.primary} />
        </View>
        <Text className="text-[19px] font-extrabold text-ink mt-4">This page is locked</Text>
        <Text className="text-[13px] text-muted text-center mt-1">You need a verified account and a 100% complete profile to use it.</Text>
      </View>

      <View className="gap-2 mt-5">
        <Requirement
          done={data.completed}
          title={`Profile ${data.percentage}% complete`}
          text={data.completed ? 'All details are filled in.' : `Pending: ${pending.map((s) => `${s.label} (${s.done}/${s.total})`).join(', ')}`}
        />
        <Requirement
          done={verified}
          title={verified ? 'Account verified' : rejected ? 'Verification rejected' : 'Verification needed'}
          text={verified ? 'Approved by WonPets.' : rejected ? 'Please contact WonPets support.' : 'WonPets has to review and approve your account.'}
        />
      </View>

      {!!next && (
        <Pressable onPress={openSettings} accessibilityRole="button" className="rounded-2xl bg-primary py-3.5 items-center mt-5 active:opacity-80">
          <Text className="text-[14px] font-bold text-white">Complete profile</Text>
        </Pressable>
      )}
      <Pressable onPress={refresh} accessibilityRole="button" className="rounded-2xl border border-orange-200 py-3.5 items-center mt-2 active:opacity-80">
        <Text className="text-[14px] font-bold text-primary">Check again</Text>
      </Pressable>
    </ScrollView>
  );
}

/** Wraps a doctor / store manager screen: until verified with a 100% profile it shows what is missing instead.
 *  Call it outside components (module level), so the screen is not remounted on every render. */
export function withProviderGate<P extends object>(Screen: React.ComponentType<P>) {
  return function Gated(props: P) {
    return <LockedScreen><Screen {...props} /></LockedScreen>;
  };
}
