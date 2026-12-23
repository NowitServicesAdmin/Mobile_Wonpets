import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Card, T, cn } from '../ui';
import type { Offer } from '../../data/mock';
import { describeOffer, fmtShortDate, inr } from '../../utils/orders';

/** Coupon tickets for the cart. Eligibility and savings are calculated by the server for the ticked items. */
export default function CartOffers({ offers, appliedCode, onApply, onRemove }: { offers: Offer[]; appliedCode: string; onApply: (code: string) => void; onRemove: () => void }) {
  const [showLocked, setShowLocked] = useState(false);
  if (!offers.length) return null;
  const usable = offers.filter((o) => o.applicable || o.code === appliedCode);
  const locked = offers.filter((o) => !usable.includes(o));

  const ticket = (o: Offer) => {
    const applied = o.code === appliedCode;
    const open = applied || !!o.applicable;
    return (
      <View key={o.id} className={cn('flex-row rounded-2xl border overflow-hidden bg-white', applied ? 'border-green' : open ? 'border-orange-200' : 'border-line')}>
        <View className={cn('w-[68px] items-center justify-center px-1', applied ? 'bg-green' : open ? 'bg-primary' : 'bg-gray-200')}>
          <Text className={cn('text-[17px] font-black', open ? 'text-white' : 'text-muted')} numberOfLines={1} adjustsFontSizeToFit>{o.discountType === 'Percentage' ? `${o.discount}%` : inr(o.discount)}</Text>
          <Text className={cn('text-[10px] font-extrabold', open ? 'text-white' : 'text-muted')}>OFF</Text>
        </View>
        <View className="flex-1 px-3 py-2.5 gap-1">
          <View className="flex-row items-center gap-2">
            <View className="px-2 py-0.5 rounded-md border border-dashed border-primary bg-primary-soft shrink"><Text className="text-primary font-extrabold text-[11px]" numberOfLines={1}>{o.code}</Text></View>
            {o.isBest && !applied && open && <Text className="text-[10px] font-extrabold text-primary">Best offer</Text>}
          </View>
          <Text className="text-[13px] font-extrabold text-ink" numberOfLines={1}>{o.title}</Text>
          <Text className="text-[11px] text-muted">{describeOffer(o)}{o.scopeLabel ? `. ${o.scopeLabel}` : ''}</Text>
          {open
            ? <Text className="text-green font-bold text-[11.5px]">{applied ? 'Applied. ' : ''}You save {inr(o.discountAmount ?? 0)}</Text>
            : !!o.reason && <Text className="text-red font-semibold text-[11px]">{o.reason}</Text>}
          <View className="flex-row items-center justify-between">
            <Text className="text-[10.5px] text-muted">Valid till {fmtShortDate(o.endDate)}</Text>
            {open && (
              <Pressable onPress={applied ? onRemove : () => onApply(o.code)} accessibilityRole="button" className={cn('px-4 py-1.5 rounded-full border', applied ? 'border-red' : 'border-primary bg-primary')}>
                <Text className={cn('font-extrabold text-[11.5px]', applied ? 'text-red' : 'text-white')}>{applied ? 'Remove' : 'Apply'}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <Card className="gap-2.5">
      <View className="flex-row items-center gap-2.5">
        <View className="w-8 h-8 rounded-xl bg-primary-soft items-center justify-center"><Ionicons name="pricetags" size={15} color={colors.primary} /></View>
        <Text className={cn(T.h3, 'flex-1')}>Coupons</Text>
        <Text className={T.small}>{appliedCode ? '1 applied' : `${usable.length} available`}</Text>
      </View>
      {usable.map(ticket)}
      {locked.length > 0 && (
        <Pressable onPress={() => setShowLocked((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showLocked }} className="flex-row items-center justify-center gap-1 py-1">
          <Text className="text-primary font-bold text-[12px]">{showLocked ? 'Hide' : 'Show'} {locked.length} unavailable</Text>
          <Ionicons name={showLocked ? 'chevron-up' : 'chevron-down'} size={14} color={colors.primary} />
        </Pressable>
      )}
      {showLocked && locked.map(ticket)}
    </Card>
  );
}
