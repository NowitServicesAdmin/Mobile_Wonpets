import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import type { ProfileCompletion } from '../services/settings.service';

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