import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Empty, T } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import SearchBar from '../../components/common/SearchBar';
import { PageHeader } from '../../components/doctor/DoctorUI';
import { useManaged } from '../../context/ManagedContext';
import { useChat } from '../../context/ChatContext';
import { useSharedToday } from '../../hooks/useSharedToday';

export default function DoctorSharedPetsScreen({ navigation }: any) {
  const { hasShared } = useManaged();
  const shared = useSharedToday();
  const { startConversation } = useChat();
  const [q, setQ] = useState('');

  const pets: any[] = hasShared ? shared.pets : [];
  const list = pets.filter((p) => `${p.name ?? ''} ${p.breed ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));

  const chatWithOwner = async (ownerId: string) => {
    const cid = await startConversation('collab', ownerId);
    if (cid) navigation.navigate('ChatThread', { conversationId: cid });
  };

  return (
    <FlatList
      className="flex-1 bg-cream"
      contentContainerClassName="p-4 gap-3 pb-28"
      data={list}
      keyExtractor={(p) => String(p.id)}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View className="gap-3.5 mb-1">
          <PageHeader icon="people" title="Shared Pets" subtitle="Pets that owners have shared with you." />
          <SearchBar value={q} onChangeText={setQ} placeholder="Search pet or breed…" />
          <Pressable
            onPress={() => navigation.navigate('Chat', { tab: 'collab' })}
            accessibilityRole="button"
            className="h-12 flex-row items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-white active:opacity-70"
          >
            <Ionicons name="chatbubbles-outline" size={18} color={colors.primary} />
            <Text className="font-bold text-primary">Chat with owners</Text>
          </Pressable>
          <Text className={T.small}>{`${list.length} pet${list.length === 1 ? '' : 's'}`}</Text>
        </View>
      }
      ListEmptyComponent={<Empty emoji="🐾" title="No shared pets" body={pets.length ? 'Nothing matches your search.' : 'Pets that owners share with you appear here.'} />}
      renderItem={({ item: p }) => (
        <Pressable
          onPress={() => navigation.navigate('SharedPets', { petId: p.id })}
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-3xl border border-orange-100 bg-white p-3.5 active:opacity-80"
        >
          <Avatar image={p.image ?? p.photo ?? p.profileImage} emoji="🐾" size={60} />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-[17px] font-black text-ink">{p.name}</Text>
            {!!p.breed && <Text numberOfLines={1} className="text-[13px] text-muted">{p.breed}</Text>}
            <Text numberOfLines={1} className="text-[12px] text-muted">{[p.gender, p.age].filter(Boolean).join(' • ')}</Text>
          </View>
          <Pressable
            onPress={() => chatWithOwner(p.ownerId)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Chat with ${p.name}'s owner`}
            className="h-11 w-11 items-center justify-center rounded-full border border-orange-200 active:bg-orange-50"
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
          </Pressable>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      )}
    />
  );
}