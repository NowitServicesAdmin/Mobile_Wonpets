import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import TopBar from '../common/TopBar';
import { Anchor, measureAnchor, useAnchorRef } from '../common/Popover';
import StatusSheet, { StatusDot } from './StatusSheet';
import { STATUS_OPTIONS, useDoctor } from '../../context/DoctorContext';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useCart } from '../../context/CartContext';

/** Doctor top bar (the shared TopBar): avatar -> profile, greeting + live status, messages and notifications.
 *  The status button opens a small dropdown right under it. */
export default function DoctorHeader() {
  const nav = useNavigation<any>();
  const { user } = useAuth();
  const { status, unread, profile } = useDoctor();
  const { totalUnread } = useChat();
  const { cartCount } = useCart();
  const label = STATUS_OPTIONS.find((o) => o.value === status)?.label ?? 'Available';
  const last = (user?.name ?? 'Doctor').replace(/^dr\.?\s+/i, '').trim().split(' ')[0];

  const statusRef = useAnchorRef();
  const [statusAnchor, setStatusAnchor] = useState<Anchor | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const openStatus = () => measureAnchor(statusRef, (a) => { setStatusAnchor(a); setStatusOpen(true); });

  return (
    <>
    <TopBar
      image={user?.profileImage ?? profile?.image} emoji="🩺"
      onAvatarPress={() => nav.navigate('DoctorProfile')}
      avatarLabel="Open profile"
      title={`Hello, Dr. ${last} 👋`}
      subtitle={
        <Pressable ref={statusRef} collapsable={false} onPress={openStatus} accessibilityRole="button" accessibilityLabel={`Status ${label}. Change`} className="flex-row items-center gap-1.5 mt-0.5 self-start">
          <StatusDot size={9} /><Text className="text-xs text-muted font-semibold">{label}</Text><Text className="text-xs text-primary font-bold">· Change</Text>
        </Pressable>
      }
      actions={[
        { icon: 'search-outline', label: 'Search', onPress: () => nav.navigate('Search') },
        // { icon: 'bag-handle-outline', label: 'Store', onPress: () => nav.navigate('DoctorStore'), badge: cartCount },
        { icon: 'chatbubble-outline', label: 'Messages', onPress: () => nav.navigate('Chat'), badge: totalUnread },
        { icon: 'notifications-outline', label: 'Notifications', onPress: () => nav.navigate('Notifications'), badge: unread },
      ]}
    />
    <StatusSheet visible={statusOpen} anchor={statusAnchor} onClose={() => setStatusOpen(false)} />
    </>
  );
}