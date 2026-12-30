import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Card, Chip, Tone, cn } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { MENU_TONE, MenuTone } from '../../components/common/MenuRow';
import { WonPetsAlert } from '../../components/WonPetsAlert';
import { FormSkeleton } from '../../components/Skeletons';
import DoctorProfileForm from '../../components/doctor/DoctorProfileForm';
import KycSection, { KYC_STATUS } from '../../components/doctor/KycSection';
import StoreDetailsSection from '../../components/storeManager/StoreDetailsSection';
import PickupSection, { PICKUP_STATUS } from '../../components/storeManager/PickupSection';
import { Badge } from '../../components/storeManager/SMUI';
import DocumentsSection from '../../components/settings/DocumentsSection';
import SubscriptionSection from '../../components/settings/SubscriptionSection';
import NotificationsSection from '../../components/settings/NotificationsSection';
import InviteSection from '../../components/settings/InviteSection';
import FaqSection from '../../components/settings/FaqSection';
import ContactSection from '../../components/settings/ContactSection';
import LegalSection from '../../components/settings/LegalSection';
import RegionSection from '../../components/settings/RegionSection';
import { versionFooter } from '../../config/version';
import { STORE_DOCUMENT_TYPES, STORE_FAQS, STORE_NOTIFICATION_KEYS } from '../../data/settings';
import { KycStatus, kycService } from '../../services/kyc.service';
import { Pickup, smService } from '../../services/storeManager.service';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useStoreManager } from '../../context/StoreManagerContext';
import { headerLocation } from '../../utils/location';

type IconName = keyof typeof Ionicons.glyphMap;
type Key = 'profile' | 'store' | 'pickup' | 'kyc' | 'subscription' | 'documents' | 'prefs' | 'invite' | 'region' | 'faq' | 'support' | 'legal';

/** Same sections, names and order as the web Settings page for a store manager. */
const sections: Record<Key, { title: string; icon: IconName }> = {
  profile: { title: 'Profile', icon: 'person-outline' },
  prefs: { title: 'Notifications', icon: 'notifications-outline' },
  store: { title: 'Additional Information', icon: 'storefront-outline' },
  subscription: { title: 'Subscription', icon: 'card-outline' },
  kyc: { title: 'KYC Details', icon: 'card-outline' },
  pickup: { title: 'Pickup Address', icon: 'cube-outline' },
  documents: { title: 'Documents', icon: 'document-text-outline' },
  invite: { title: 'Invite', icon: 'person-add-outline' },
  region: { title: 'Region, time & currency', icon: 'globe-outline' },
  faq: { title: 'FAQ', icon: 'help-circle-outline' },
  support: { title: 'Contact & Support', icon: 'headset-outline' },
  legal: { title: 'Terms & Policies', icon: 'shield-checkmark-outline' },
};
const toKey = (k?: string): Key | null => (k && k in sections ? (k as Key) : null);
// sections that draw their own cards
const NO_CARD: Key[] = ['profile', 'store', 'pickup', 'kyc', 'prefs'];
const SERVER_BACKED: Key[] = ['store', 'subscription', 'documents', 'prefs'];

type Item =
  | { kind: 'page'; key: Key; title: string; hint: string; icon: IconName; tone: MenuTone }
  | { kind: 'route'; route: string; title: string; hint: string; icon: IconName; tone: MenuTone };
const page = (key: Key, hint: string, tone: MenuTone): Item => ({ kind: 'page', key, title: sections[key].title, hint, icon: sections[key].icon, tone });

const LIST: Item[] = [
  page('prefs', 'Order emails and alerts', 'yellow'),
  page('store', 'Store name, category, GST, address', 'orange'),
  page('subscription', 'Plans & billing', 'purple'),
  page('kyc', 'Bank details to receive payouts', 'green'),
  page('pickup', 'Where couriers collect your parcels', 'blue'),
  page('documents', 'Business licence, GST, identity', 'purple'),
  page('invite', 'Invite friends to WONPET', 'orange'),
  // HIDDEN (language & region): page('region', 'Country, time zone and currency', 'blue'),
  page('faq', 'Quick answers', 'purple'),
  page('support', 'We are here to help', 'green'),
  page('legal', 'Terms, privacy, refund & versions', 'blue'),
];

/** Profile tab for store managers - same layout as the owner / doctor Profile: a profile card, grouped rows,
 *  each row opens as its own page inside the tab (web Settings sections). Open with { open: 'kyc' } (any key) to jump to a section. */
export default function SMProfileScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { user, signOut } = useAuth();
  const { info, documents, ready, subscription, expiredPlan, plans } = useSettings();
  const { tick } = useStoreManager();
  const [open, setOpen] = useState<Key | null>(toKey(route.params?.open));
  const [kyc, setKyc] = useState<KycStatus | null>(null);
  const [pickup, setPickup] = useState<Pickup['status'] | null>(null);
  const scroll = useRef<any>(null);

  const place = headerLocation(info, user?.location);

  useEffect(() => { const k = toKey(route.params?.open); if (k) setOpen(k); }, [route.params?.open, route.params?.at]);
  useEffect(() => { scroll.current?.scrollTo?.({ y: 0, animated: false }); }, [open]);
  useEffect(() => {
    if (!open || !focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setOpen(null); return true; });
    return () => sub.remove();
  }, [open, focused]);
  useEffect(() => navigation.addListener('tabPress', () => { if (open && navigation.isFocused()) setOpen(null); }), [navigation, open]);
  useEffect(() => {
    if (open) return;
    kycService.get().then((d) => setKyc(d.status)).catch(() => {});
    smService.pickup().then((p) => setPickup(p.status)).catch(() => {});
  }, [open, tick]);

  const logout = async () => {
    const r = await WonPetsAlert.logout('Log out?', 'You will need to sign in again to manage your store.');
    if (r.isConfirmed) signOut();
  };

  const docsDone = STORE_DOCUMENT_TYPES.filter((d) => documents[d.key]).length;
  const rowValue = (it: Item): { text?: string; chip?: { label: string; tone: Tone } ; badge?: { label: string; tone: 'slate' | 'amber' | 'green' | 'red' } } => {
    if (it.kind !== 'page') return {};
    if (it.key === 'kyc' && kyc) return { chip: KYC_STATUS[kyc] };
    if (it.key === 'pickup' && pickup) return { badge: PICKUP_STATUS[pickup] };
    if (it.key === 'documents' && ready) return { text: `${docsDone}/${STORE_DOCUMENT_TYPES.length}` };
    if (it.key === 'subscription' && ready) return subscription ? (subscription.state === 'expiring' && !subscription.cancelled ? { chip: { label: 'Renew soon', tone: 'yellow' as Tone } } : { text: plans.find((p) => p.id === subscription.planId)?.name ?? subscription.planId }) : expiredPlan ? { chip: expiredPlan.state === 'paused' ? { label: 'Paused', tone: 'red' as Tone } : { label: 'Renew', tone: 'yellow' as Tone } } : { text: 'Free' };
    return {};
  };

  const renderRow = (it: Item, index: number) => {
    const t = MENU_TONE[it.tone];
    const v = rowValue(it);
    return (
      <Pressable key={it.kind === 'page' ? it.key : it.route} onPress={() => (it.kind === 'page' ? setOpen(it.key) : navigation.navigate(it.route))}
        accessibilityRole="button" accessibilityLabel={it.title} className={cn('flex-row items-center gap-3 px-3 py-2.5 active:bg-cream', index > 0 && 'border-t border-line')}>
        <View className={cn('w-9 h-9 rounded-xl items-center justify-center', t.box)}><Ionicons name={it.icon} size={19} color={t.fg} /></View>
        <View className="flex-1">
          <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[15px] font-extrabold text-ink">{it.title}</Text>
          <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[12px] text-muted">{it.hint}</Text>
        </View>
        {!!v.chip && <Chip label={v.chip.label} tone={v.chip.tone} />}
        {!!v.badge && <Badge label={v.badge.label} tone={v.badge.tone} />}
        {!!v.text && <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[12px] font-semibold text-muted max-w-[90px]">{v.text}</Text>}
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
    );
  };
  const body = () => {
    if (!open) return null;
    if (!ready && SERVER_BACKED.includes(open)) return <Card className="border-line"><FormSkeleton fields={3} /></Card>;
    const el = {
      profile: <DoctorProfileForm />,
      store: <StoreDetailsSection />,
      pickup: <PickupSection onOpenStore={() => setOpen('store')} onStatus={setPickup} />,
      kyc: <KycSection onStatus={setKyc} />,
      subscription: <SubscriptionSection />,
      documents: <DocumentsSection types={STORE_DOCUMENT_TYPES} />,
      prefs: <NotificationsSection only={STORE_NOTIFICATION_KEYS} />,
      invite: <InviteSection />,
      region: <RegionSection />,
      faq: <FaqSection fallback={STORE_FAQS} />,
      support: <ContactSection />,
      legal: <LegalSection />,
    }[open];
    return NO_CARD.includes(open) ? el : <Card className="border-line">{el}</Card>;
  };

  return (
    <View className="flex-1 bg-cream">
      <View style={{ paddingTop: insets.top + 8 }} className="px-4 pb-2.5 bg-cream border-b border-line">
        <View className="flex-row items-center h-[38px]">
          {open ? (
            <Pressable onPress={() => setOpen(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back" className="w-[38px] h-[38px] rounded-xl bg-white border border-line items-center justify-center active:opacity-70">
              <Ionicons name="arrow-back" size={19} color={colors.text} />
            </Pressable>
          ) : <View className="w-[38px]" />}
          <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="flex-1 text-center text-[19px] font-black text-ink px-2">{open ? sections[open].title : 'Settings'}</Text>
          <View className="w-[38px]" />
        </View>
      </View>

      <ScrollView ref={scroll} className="flex-1" contentContainerClassName="p-3 gap-2.5 pb-4" keyboardShouldPersistTaps="handled">
        {open ? body() : (
          <>
            <Pressable onPress={() => setOpen('profile')} accessibilityRole="button" accessibilityLabel="Edit profile" className="flex-row items-center gap-3 bg-white rounded-3xl border border-line p-3.5 active:opacity-80">
              <View className="rounded-full p-0.5 bg-orange-300"><View className="rounded-full bg-white p-0.5"><Avatar image={user?.profileImage} emoji="🏪" size={60} /></View></View>
              <View className="flex-1">
                <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[18px] font-black text-ink">{user?.name ?? 'Store manager'}</Text>
                <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-[12px] text-muted">{user?.email || user?.phone}</Text>
                <View className="flex-row items-center gap-2 mt-1.5">
                  <Chip label={info.storeName?.trim() || 'Store Manager'} tone="orange" />
                  {!!place && (
                    <View className="flex-1 flex-row items-center gap-1">
                      <Ionicons name="location" size={12} color={colors.primary} />
                      <Text maxFontSizeMultiplier={1.1} numberOfLines={1} className="flex-1 text-[12px] text-muted">{place}</Text>
                    </View>
                  )}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>

            <View className="bg-white rounded-2xl border border-line overflow-hidden">{LIST.map(renderRow)}</View>

            <Pressable onPress={logout} accessibilityRole="button" accessibilityLabel="Logout" className="flex-row items-center justify-center gap-2 bg-red-soft border border-red/20 rounded-2xl py-3.5 active:opacity-80">
              <Ionicons name="log-out-outline" size={19} color={colors.red} />
              <Text className="text-red font-extrabold text-[15px]">Logout</Text>
            </Pressable>
            <Text className="text-center text-xs text-muted">{versionFooter('WON PET STORE')}</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}