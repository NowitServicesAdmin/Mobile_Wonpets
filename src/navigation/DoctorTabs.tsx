import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { TabBar } from './MainTabs';
import DoctorHeader from '../components/doctor/DoctorHeader';
import { useDoctor } from '../context/DoctorContext';
import { useCart } from '../context/CartContext';
import { doctorService } from '../services/doctor.service';
import DoctorHomeScreen from '../screens/doctor/DoctorHomeScreen';
import DoctorScheduleScreen from '../screens/doctor/DoctorScheduleScreen';
import StoreScreen from '../screens/main/StoreScreen';
import DoctorProfileScreen from '../screens/doctor/DoctorProfileScreen';

import { withProviderGate } from '../components/ProfileCompletionCard';

const GatedDoctorSchedule = withProviderGate(DoctorScheduleScreen);
const Tab = createBottomTabNavigator();

/** The doctor's four tabs, in the same floating pill tab bar as the owner app. */
export default function DoctorTabs() {
  const { pendingBadge } = useBadges();
  const { cartCount } = useCart();
  return (
    <>
      <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ header: () => <DoctorHeader /> }}>
        <Tab.Screen name="DoctorHome" component={DoctorHomeScreen} options={{ title: 'Home' }} />
        <Tab.Screen name="DoctorSchedule" component={GatedDoctorSchedule} options={{ title: 'Appointments', tabBarBadge: pendingBadge }} />
        <Tab.Screen name="DoctorStore" component={StoreScreen} options={{ title: 'Store', headerShown: false, tabBarBadge: cartCount > 0 ? cartCount : undefined }} />
        <Tab.Screen name="DoctorProfile" component={DoctorProfileScreen} options={{ title: 'Profile', headerShown: false }} />
      </Tab.Navigator>
    </>
  );
}

/** Number of booking requests waiting for an answer (badge on the Schedule tab). Refreshes with the live tick. */
function useBadges() {
  const { tick } = useDoctor();
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    doctorService.pending().then((l) => live && setN(l.length), () => {});
    return () => { live = false; };
  }, [tick]);
  return { pendingBadge: n > 0 ? n : undefined };
}