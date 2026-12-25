import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { toast } from '../../components/WonPetsAlert';

type Feature = {
  label: string;
  hint: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  color: string;
  colors: [string, string]; // soft card gradient
  route: string;
  params?: object;
};

const FEATURES: Feature[] = [
  { label: 'Appointments', hint: 'Book & manage visits', icon: 'calendar-month', color: '#F97316', colors: ['#FFF9F3', '#FFEDDD'], route: 'DoctorSchedule', params: { tab: 'day' } },
  { label: 'Calendar', hint: 'Schedule & availability', icon: 'calendar-blank-outline', color: '#7C3AED', colors: ['#FBF9FF', '#F0E9FF'], route: 'DoctorCalendar' },
  { label: 'Patients', hint: 'Manage pet records', icon: 'account-group', color: '#2584F5', colors: ['#F7FBFF', '#E8F2FF'], route: 'DoctorPatients' },
  { label: 'Shared Pets', hint: 'Pets shared with you', icon: 'heart-outline', color: '#F43F6B', colors: ['#FFF8F9', '#FFEAEE'], route: 'DoctorSharedPets' },
  { label: 'Earnings', hint: 'Track income & reports', icon: 'finance', color: '#16A865', colors: ['#F7FDF9', '#E6F8EE'], route: 'DoctorEarnings' },
  { label: 'Set Availability', hint: 'Manage your slots', icon: 'clock-outline', color: '#10B57A', colors: ['#F6FDFB', '#E5F8F1'], route: 'DoctorAvailability' },
  { label: 'Medical Records', hint: 'View patient records', icon: 'folder-plus-outline', color: '#7C3AED', colors: ['#FBF9FF', '#F0E9FF'], route: 'DoctorMedicalRecords' },
  { label: 'Clinical Notes', hint: 'Add & manage notes', icon: 'file-document-edit', color: '#0EA5B7', colors: ['#F6FDFE', '#E4F7FA'], route: 'DoctorClinicalNotes' },
];

/** True if this navigator or any parent has a screen with that name. */
const canOpen = (navigation: any, name: string): boolean => {
  for (let nav = navigation; nav; nav = nav.getParent()) {
    if (nav.getState()?.routeNames?.includes(name)) return true;
  }
  return false;
};

/** Card icon. Calendar gets a "31" and Shared Pets a paw drawn on top. */
function FeatureIcon({ feature }: { feature: Feature }) {
  return (
    <View className="h-10 w-10 items-center justify-center">
      <MaterialCommunityIcons name={feature.icon} size={38} color={feature.color} />
      {feature.label === 'Calendar' && (
        <Text allowFontScaling={false} style={{ position: 'absolute', top: 17, color: feature.color, fontSize: 11, fontWeight: '900' }}>31</Text>
      )}
      {feature.label === 'Shared Pets' && (
        <Ionicons name="paw" size={13} color={feature.color} style={{ position: 'absolute', top: 12 }} />
      )}
    </View>
  );
}

export default function ManageScreen({ navigation }: any) {
  const open = ({ label, route, params }: Feature) => {
    if (canOpen(navigation, route)) navigation.navigate(route, params);
    else toast.error(`${label} is not available yet`);
  };

  return (
    // DoctorHeader comes from the stack and already handles the top safe area.
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="p-4 gap-3.5 pb-10" showsVerticalScrollIndicator={false}>
      <View className="flex-row items-center px-1">
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-[26px] font-black text-slate-900">Manage</Text>
          <Text className="text-[13px] text-gray-500">All tools to run your veterinary practice</Text>
        </View>
        <Ionicons name="paw" size={50} color="#FFE3C7" style={{ transform: [{ rotate: '18deg' }] }} />
      </View>

      <View className="rounded-3xl border border-orange-100 bg-white p-2">
        <View className="flex-row flex-wrap">
          {FEATURES.map((f) => (
            <View key={f.label} className="w-1/3 p-1">
              <Pressable onPress={() => open(f)} accessibilityRole="button" accessibilityLabel={f.label} className="active:opacity-70">
                <LinearGradient
                  colors={f.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ height: 134, borderRadius: 18, padding: 10, overflow: 'hidden' }}
                >
                  {/* soft accent in the top-right corner */}
                  <View style={{ position: 'absolute', top: -26, right: -30, width: 84, height: 62, borderRadius: 42, backgroundColor: f.color, opacity: 0.08, transform: [{ rotate: '30deg' }] }} />
                  <FeatureIcon feature={f} />
                  <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} className="mt-3 text-[13px] font-extrabold text-slate-900">{f.label}</Text>
                  <Text numberOfLines={2} maxFontSizeMultiplier={1.1} className="mt-1 text-[11px] leading-[14px] text-gray-500">{f.hint}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}