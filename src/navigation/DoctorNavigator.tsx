import React from 'react';
import { useAppDimensions } from '../components/AppFrame';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import DoctorTabs from './DoctorTabs';
import DoctorAppointmentScreen from '../screens/doctor/DoctorAppointmentScreen';
import PatientDetailScreen from '../screens/doctor/PatientDetailScreen';
import DoctorPrescriptionsScreen from '../screens/doctor/DoctorPrescriptionsScreen';
import PrescriptionFormScreen from '../screens/doctor/PrescriptionFormScreen';
import PrescriptionViewScreen from '../screens/doctor/PrescriptionViewScreen';
import MedicalRecordsScreen from '../screens/doctor/MedicalRecordsScreen';
import MedicalRecordFormScreen from '../screens/doctor/MedicalRecordFormScreen';
import FollowUpsScreen from '../screens/doctor/FollowUpsScreen';
import AvailabilityScreen from '../screens/doctor/AvailabilityScreen';
import EarningsScreen from '../screens/doctor/EarningsScreen';
// shared with the owner app
import CalendarScreen from '../screens/main/CalendarScreen';
import SharedPetsScreen from '../screens/shared/SharedPetsScreen';
import StoreScreen from '../screens/main/StoreScreen';
import ProductDetailScreen from '../screens/main/ProductDetailScreen';
import OfferProductsScreen from '../screens/main/OfferProductsScreen';
import CartScreen from '../screens/main/CartScreen';
import WishlistScreen from '../screens/main/WishlistScreen';
import CheckoutScreen from '../screens/main/CheckoutScreen';
import OrderSuccessScreen from '../screens/main/OrderSuccessScreen';
import OrdersScreen from '../screens/main/OrdersScreen';
import OrderDetailScreen from '../screens/main/OrderDetailScreen';
import NotificationsScreen from '../screens/main/NotificationsScreen';
import SearchScreen from '../screens/main/SearchScreen';
import ChatScreen from '../screens/main/ChatScreen';
import ChatThreadScreen from '../screens/main/ChatThreadScreen';
import VideoCallScreen from '../screens/main/VideoCallScreen';
import AssistantScreen from '../screens/main/AssistantScreen';
import LegalScreen from '../screens/legal/LegalScreen';

import { withProviderGate } from '../components/ProfileCompletionCard';

const GatedDoctorAppointment = withProviderGate(DoctorAppointmentScreen);
const GatedPatientDetail = withProviderGate(PatientDetailScreen);
const GatedPrescriptions = withProviderGate(DoctorPrescriptionsScreen);
const GatedPrescriptionForm = withProviderGate(PrescriptionFormScreen);
const GatedPrescriptionView = withProviderGate(PrescriptionViewScreen);
const GatedMedicalRecords = withProviderGate(MedicalRecordsScreen);
const GatedMedicalRecordForm = withProviderGate(MedicalRecordFormScreen);
const GatedFollowUps = withProviderGate(FollowUpsScreen);
const GatedAvailability = withProviderGate(AvailabilityScreen);
const GatedEarnings = withProviderGate(EarningsScreen);
const GatedDoctorCalendar = withProviderGate(CalendarScreen);
const Stack = createNativeStackNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.bg, primary: colors.primary } };
const page = (title: string) => ({ headerShown: true, title, headerTintColor: colors.text });

/** Everything a signed-in doctor can open (web /doctor/* pages). */
export default function DoctorNavigator() {
  const { framed } = useAppDimensions(); // a full-screen modal would leave the tablet column
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitleStyle: { fontWeight: '800', fontSize: 18, color: colors.text } }}>
        <Stack.Screen name="DoctorMain" component={DoctorTabs} />
        <Stack.Screen name="DoctorAppointment" component={GatedDoctorAppointment} options={page('Appointment')} />
        <Stack.Screen name="PatientDetail" component={GatedPatientDetail} options={page('Patient')} />
        <Stack.Screen name="Prescriptions" component={GatedPrescriptions} options={page('Prescriptions')} />
        <Stack.Screen name="PrescriptionForm" component={GatedPrescriptionForm} options={page('Prescription')} />
        <Stack.Screen name="PrescriptionView" component={GatedPrescriptionView} options={page('Prescription')} />
        <Stack.Screen name="MedicalRecords" component={GatedMedicalRecords} options={page('Medical Records')} />
        <Stack.Screen name="MedicalRecordForm" component={GatedMedicalRecordForm} options={page('Medical Record')} />
        <Stack.Screen name="FollowUps" component={GatedFollowUps} options={page('Follow-ups')} />
        <Stack.Screen name="Availability" component={GatedAvailability} options={page('Availability')} />
        <Stack.Screen name="Earnings" component={GatedEarnings} options={page('Earnings')} />
        <Stack.Screen name="DoctorCalendar" component={GatedDoctorCalendar} options={page('Calendar')} />
        <Stack.Screen name="SharedPets" component={SharedPetsScreen} options={page('Shared Pets')} />
        <Stack.Screen name="Store" component={StoreScreen} />
        <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
        <Stack.Screen name="OfferProducts" component={OfferProductsScreen} options={({ route }: any) => page(route.params?.title || 'Offer products')} />
        <Stack.Screen name="Cart" component={CartScreen} options={page('My Cart')} />
        <Stack.Screen name="Wishlist" component={WishlistScreen} options={page('Favourites')} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} options={page('Checkout')} />
        <Stack.Screen name="OrderSuccess" component={OrderSuccessScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Orders" component={OrdersScreen} options={page('My Orders')} />
        <Stack.Screen name="OrderDetail" component={OrderDetailScreen} options={page('Order Details')} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} options={page('Notifications')} />
        <Stack.Screen name="Search" component={SearchScreen} options={page('Search')} />
        <Stack.Screen name="Chat" component={ChatScreen} options={page('Messages')} />
        <Stack.Screen name="ChatThread" component={ChatThreadScreen} />
        <Stack.Screen name="VideoCall" component={VideoCallScreen} options={{ presentation: framed ? 'card' : 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="AiAssistant" component={AssistantScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Legal" component={LegalScreen} options={page('Terms & Policies')} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}