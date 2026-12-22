import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, T } from '../ui';
import { colors } from '../../theme';

/** View-only medical record card: title and date when closed, details when opened (web history list). */
export default function RecordAccordion({ title, subtitle, date, rows }: {
  title: string; subtitle: string; /** YYYY-MM-DD */ date?: string; rows: [string, string | undefined][];
}) {
  const [open, setOpen] = useState(false);
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || '');
  return (
    <Card>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} className="flex-row items-center gap-2 active:opacity-70">
        <View className="flex-1">
          <Text className={T.h3} numberOfLines={open ? undefined : 1}>{title}</Text>
          <Text className={T.small} numberOfLines={1}>{subtitle}</Text>
        </View>
        {!!d && <View className="bg-primary-soft rounded-full px-3 py-1"><Text className="text-[12px] font-bold text-primary">{`${Number(d[3])}/${Number(d[2])}/${d[1]}`}</Text></View>}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open && (
        <View className="mt-3 pt-3 border-t border-line gap-2.5">
          {rows.map(([label, value]) => (
            <View key={label}>
              <Text className="text-[11px] text-muted uppercase">{label}</Text>
              <Text className="text-[13px] text-ink leading-5">{value || '-'}</Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}