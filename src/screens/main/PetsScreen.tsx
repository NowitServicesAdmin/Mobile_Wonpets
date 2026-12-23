import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, Empty, cn } from '../../components/ui';
import PetAvatar from '../../components/PetAvatar';
import SearchBar from '../../components/common/SearchBar';
import { toast } from '../../components/WonPetsAlert';
import { usePets } from '../../context/PetsContext';
import { useManaged } from '../../context/ManagedContext';
import { SharedPet, managedService } from '../../services/managed.service';
import { getPetAgeLabel } from '../../utils/petAge';
import { confirmDeletePet } from '../../utils/confirmDeletePet';
import type { Pet } from '../../data/mock';

function IconBtn({ icon, tint, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; tint: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} className="w-9 h-9 rounded-full bg-white border border-line items-center justify-center active:opacity-70">
      <Ionicons name={icon} size={16} color={tint} />
    </Pressable>
  );
}

function PetRow({ pet, sharedBy, onPress, children }: { pet: Pet; sharedBy?: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <View className={cn('rounded-2xl border p-3', sharedBy ? 'border-amber-200 bg-amber-50/60' : 'border-orange-100 bg-white')}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${pet.name}`} className="flex-row items-center gap-3 active:opacity-80">
        <PetAvatar emoji={pet.emoji} image={pet.image} size={52} />
        <View className="flex-1">
          <Text maxFontSizeMultiplier={1.15} className="text-[15px] font-extrabold text-ink" numberOfLines={1}>{pet.name}</Text>
          <Text maxFontSizeMultiplier={1.15} className="text-[12px] text-muted" numberOfLines={1}>{[pet.animalType, pet.breed].filter(Boolean).join(' · ') || '-'}</Text>
          <Text maxFontSizeMultiplier={1.15} className="text-[11px] text-muted" numberOfLines={1}>{[pet.gender, getPetAgeLabel(pet), pet.weight].filter(Boolean).join(' · ')}</Text>
          {!!pet.petCode && <Text maxFontSizeMultiplier={1.15} className="text-[11px] font-bold text-primary" numberOfLines={1}>{pet.petCode}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
      </Pressable>
      <View className="flex-row items-center gap-2 mt-2">
        <View className="flex-1">
          {!!sharedBy && <Text maxFontSizeMultiplier={1.1} className="text-[11px] font-bold text-amber-700" numberOfLines={1}>Shared by {sharedBy}</Text>}
        </View>
        {children}
      </View>
    </View>
  );
}

/** Mobile version of the web Pets page (/owner/pets): my pets plus the pets shared with me, with search and sort. */
export default function PetsScreen({ navigation }: any) {
  const { pets, loading, refreshAll, toggleFavorite, deletePet } = usePets();
  const { accounts } = useManaged();
  const [shared, setShared] = useState<SharedPet[]>([]);
  const [query, setQuery] = useState('');
  const [oldestFirst, setOldestFirst] = useState(false);

  const loadShared = useCallback(async () => {
    if (!accounts.length) return setShared([]);
    try {
      setShared(await managedService.pets(accounts));
    } catch {
      toast.error('Could not load the pets shared with you.');
    }
  }, [accounts]);
  useEffect(() => { loadShared(); }, [loadShared]);

  const q = query.trim().toLowerCase();
  const matches = (p: Pet, owner = '') => !q || [p.name, p.petCode, p.animalType, p.breed, p.gender, owner].some((v) => v?.toLowerCase().includes(q));
  // the server sends pets newest first; shared pets always come after my own (web DashboardTableView)
  const order = <T,>(list: T[]) => (oldestFirst ? [...list].reverse() : list);
  const mine = order(pets.filter((p) => matches(p)));
  const theirs = order(shared.filter((p) => matches(p, p.ownerName)));

  return (
    <ScrollView
      className="flex-1 bg-cream"
      contentContainerClassName="p-4 gap-3 pb-10"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { refreshAll(); loadShared(); }} tintColor={colors.primary} />}
    >
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search Pets…"
        trailing={{
          icon: oldestFirst ? 'arrow-up-outline' : 'arrow-down-outline',
          label: oldestFirst ? 'Sorted oldest first. Show newest first' : 'Sorted newest first. Show oldest first',
          onPress: () => setOldestFirst((v) => !v),
        }}
      />
      <Button title="Add Pet" icon={<Ionicons name="add-circle-outline" size={18} color="#fff" />} onPress={() => navigation.navigate('AddPet')} />

      {!mine.length && !theirs.length && (
        <Empty emoji="🐾" title={q ? 'No pets match your search' : 'No pets yet'} body={q ? undefined : 'Add your first furry friend to get started.'} />
      )}

      {mine.map((p) => (
        <PetRow key={p.id} pet={p} onPress={() => navigation.navigate('PetProfile', { id: p.id })}>
          <IconBtn icon={p.favorite ? 'heart' : 'heart-outline'} tint={colors.pink} label={p.favorite ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`} onPress={() => { toggleFavorite(p.id); toast.success('Favorite updated.'); }} />
          <IconBtn icon="pencil" tint={colors.primary} label={`Edit ${p.name}`} onPress={() => navigation.navigate('AddPet', { id: p.id })} />
          <IconBtn icon="trash-outline" tint={colors.red} label={`Delete ${p.name}`} onPress={() => confirmDeletePet(p, deletePet)} />
        </PetRow>
      ))}

      {theirs.map((p) => (
        <PetRow key={`${p.ownerId}-${p.id}`} pet={p} sharedBy={p.ownerName || 'owner'} onPress={() => navigation.navigate('SharedPets', { petId: p.id })}>
          <IconBtn icon="chatbubble-ellipses-outline" tint={colors.primary} label={`Chat with ${p.ownerName}`} onPress={() => navigation.navigate('Chat', { tab: 'collab', ownerId: p.ownerId })} />
          {!!p.ownerEmail && <IconBtn icon="mail-outline" tint={colors.primary} label={`Email ${p.ownerName}`} onPress={() => Linking.openURL(`mailto:${p.ownerEmail}`).catch(() => {})} />}
        </PetRow>
      ))}
    </ScrollView>
  );
}
