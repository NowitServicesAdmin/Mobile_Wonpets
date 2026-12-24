import React from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { cn } from '../ui';

/** Icon for a category tile - picked from the name, so new categories added by the admin still get a sensible icon. */
const categoryIcon = (name: string): keyof typeof Ionicons.glyphMap => {
  const n = name.toLowerCase();
  if (n === 'all') return 'grid-outline';
  if (/pet|dog|cat|bird|fish|reptile|aqua/.test(n)) return 'paw-outline';
  if (/food|treat|nutri/.test(n)) return 'fast-food-outline';
  if (/bed|sleep/.test(n)) return 'bed-outline';
  if (/groom|shampoo|bath/.test(n)) return 'cut-outline';
  if (/health|medic|care/.test(n)) return 'medkit-outline';
  if (/toy|play/.test(n)) return 'football-outline';
  if (/access|collar|leash/.test(n)) return 'ribbon-outline';
  return 'pricetag-outline';
};

/** The category row of the Store and Resell screens. `sub` is the second, smaller row (no icons). */
export default function CategoryPills({ items, activeId, onPress, sub }: {
  items: { id: string; name: string }[];
  activeId: string;
  onPress: (id: string) => void;
  sub?: boolean;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {items.map((c) => {
        const on = activeId === c.id;
        return (
          <Pressable
            key={c.id || 'all'}
            onPress={() => onPress(c.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            className={sub
              ? cn('px-4 py-2 rounded-xl', on ? 'bg-primary' : 'bg-white border border-orange-100')
              : cn('flex-row items-center gap-1.5 px-3.5 py-2 rounded-full border', on ? 'border-primary bg-primary' : 'border-orange-100 bg-white')}
          >
            {!sub && <Ionicons name={categoryIcon(c.name)} size={16} color={on ? '#fff' : colors.primary} />}
            <Text className={cn('font-semibold', sub ? 'text-sm' : 'text-[13px]', on ? 'text-white' : 'text-ink')}>{c.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}