import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../theme';
import { Skeleton, SkeletonScreen } from '../../components/Skeletons';
import { SMTitle, SM_PAD, SM_TINT, numShort } from '../../components/storeManager/SMUI';
import { useRemote } from '../../hooks/useRemote';
import { smService } from '../../services/storeManager.service';
import { useStoreManager } from '../../context/StoreManagerContext';

const load = async () => ({ overview: await smService.overview() });

const ROWS = [
  { title: 'Products', desc: 'Add and edit your store products', key: 'products', unit: 'total', icon: 'cube', tint: 'purple', go: 'SMProducts' },
  { title: 'Reviews', desc: 'Customer reviews and ratings', key: 'reviews', unit: 'total', icon: 'star', tint: 'amber', go: 'SMReviews' },
  { title: 'Coupons & Offers', desc: 'Discounts and promotions', key: 'offers', unit: 'active', icon: 'pricetag', tint: 'green', go: 'SMOffers' },
] as const;

export default function SMManageScreen({ navigation }: any) {
  const { tick } = useStoreManager();
  const ov = useRemote(load, [], tick);
  const count = (key: 'products' | 'orders' | 'reviews' | 'offers') => (ov.data ? numShort(ov.data.overview[key]) : '—');

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName={SM_PAD}
      refreshControl={<RefreshControl refreshing={ov.refreshing} onRefresh={ov.reload} tintColor={colors.primary} />}>
      <SMTitle title="Management" subtitle="Handle all your store data and operations in one place." />

      {ov.loading && !ov.data ? (
        <SkeletonScreen className="gap-3 pt-1">
          <Skeleton className="w-full rounded-3xl" style={{ height: 168 }} />
          {ROWS.map((r) => <Skeleton key={r.key} className="w-full rounded-2xl" style={{ height: 88 }} />)}
        </SkeletonScreen>
      ) : (
        <View className="gap-3 pt-1">
          <Pressable onPress={() => navigation.navigate('SMOrders')} accessibilityRole="button" accessibilityLabel={`Orders, ${count('orders')} total`} className="active:opacity-90">
            <LinearGradient colors={['#FF8A1F', colors.primary, '#E85D00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, overflow: 'hidden', padding: 18 }}>
              <Ionicons name="paw" size={140} color="rgba(255,255,255,0.14)" style={{ position: 'absolute', right: -16, top: -12, transform: [{ rotate: '-18deg' }] }} />
              <Text maxFontSizeMultiplier={1.1} className="text-[17px] font-extrabold text-white">Orders</Text>
              <View className="flex-row items-end gap-2">
                <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[44px] leading-[52px] font-black text-white">{count('orders')}</Text>
                <Text maxFontSizeMultiplier={1.1} className="text-[13px] text-white pb-2">total orders</Text>
              </View>
              <View className="flex-row items-center justify-between gap-3 mt-2">
                <Text maxFontSizeMultiplier={1.1} numberOfLines={2} className="flex-1 text-[12.5px] leading-[18px] text-white">View and manage all customer orders.</Text>
                <View className="bg-white rounded-full px-4 py-2.5">
                  <Text maxFontSizeMultiplier={1.1} className="text-[12.5px] font-extrabold text-primary">Manage orders</Text>
                </View>
              </View>
            </LinearGradient>
          </Pressable>

          {ROWS.map((r) => {
            const t = SM_TINT[r.tint];
            return (
              <Pressable key={r.key} onPress={() => navigation.navigate(r.go)} accessibilityRole="button" accessibilityLabel={`${r.title}, ${count(r.key)} ${r.unit}`}
                className="flex-row items-center gap-3 bg-white rounded-2xl border border-line px-3.5 active:bg-primary-soft" style={{ minHeight: 88 }}>
                <View className="w-12 h-12 rounded-2xl items-center justify-center" style={{ backgroundColor: t.bg }}>
                  <Ionicons name={r.icon} size={22} color={t.fg} />
                </View>
                <View className="flex-1 py-3">
                  <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[15.5px] font-extrabold text-ink">{r.title}</Text>
                  <Text maxFontSizeMultiplier={1.1} numberOfLines={2} className="text-[12px] leading-[17px] text-muted mt-0.5">{r.desc}</Text>
                </View>
                <View className="items-end">
                  <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[22px] leading-7 font-black text-ink">{count(r.key)}</Text>
                  <Text maxFontSizeMultiplier={1.1} className="text-[11px] text-muted">{r.unit}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}