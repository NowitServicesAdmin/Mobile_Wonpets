import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DoctorHeader from '../components/doctor/DoctorHeader';
import ManageScreen from '../screens/doctor/ManageScreen';
import DoctorScheduleScreen from '../screens/doctor/DoctorScheduleScreen';
import AvailabilityScreen from '../screens/doctor/AvailabilityScreen';
import EarningsScreen from '../screens/doctor/EarningsScreen';
import CalendarScreen from '../screens/main/CalendarScreen';
import PatientsScreen from '../screens/doctor/PatientsScreen';
import MedicalRecordsScreen from '../screens/doctor/MedicalRecordsScreen';
import SharedPetsScreen from '../screens/doctor/SharedPetsScreen';
import ClinicalNotesScreen from '../screens/doctor/clinicalNotes';
import { withProviderGate } from '../components/ProfileCompletionCard';

const GatedDoctorSchedule = withProviderGate(DoctorScheduleScreen);
const Stack = createNativeStackNavigator();

/** Slim bar with only a back button. It also keeps content below the phone's status bar. */
function BackBar({ navigation }: { navigation: { goBack: () => void } }) {
  const { top } = useSafeAreaInsets();
  return (
    <View className="bg-cream px-4 " style={{ paddingTop: top + 8 }}>
      <Pressable
        onPress={() => navigation.goBack()}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Back"
        // className="h-10 w-10 items-center justify-center rounded-2xl border border-orange-100 bg-white active:opacity-70"
      >
        <Ionicons name="arrow-back" size={20} color="#17213A" />
      </Pressable>
    </View>
  );
}

export default function ManageStack() {
  return (
    <Stack.Navigator screenOptions={{ header: ({ navigation }) => <BackBar navigation={navigation} /> }}>
      <Stack.Screen name="ManageHome" component={ManageScreen} options={{ header: () => <DoctorHeader /> }} />
      <Stack.Screen name="DoctorSchedule" component={GatedDoctorSchedule} options={{ title: 'Appointments' }} />
      <Stack.Screen name="DoctorCalendar" component={CalendarScreen} options={{ title: 'Calendar' }} />
      <Stack.Screen name="DoctorEarnings" component={EarningsScreen} options={{ title: 'Earnings' }} />
      <Stack.Screen name="DoctorAvailability" component={AvailabilityScreen} options={{ title: 'Set Availability' }} />
      <Stack.Screen name="DoctorPatients" component={PatientsScreen} options={{ title: 'Patients' }} />
      <Stack.Screen name="DoctorMedicalRecords" component={MedicalRecordsScreen} options={{ title: 'Medical Records' }} />
      <Stack.Screen name="DoctorSharedPets" component={SharedPetsScreen} options={{ title: 'Shared Pets' }} />
      <Stack.Screen name="DoctorClinicalNotes" component={ClinicalNotesScreen} />
    </Stack.Navigator>
  );
}