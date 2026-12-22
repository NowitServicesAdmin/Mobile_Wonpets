import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import StoreManagerTabs from './StoreManagerTabs';
import SMProductsScreen from '../screens/storeManager/SMProductsScreen';
import SMProductFormScreen from '../screens/storeManager/SMProductFormScreen';
import SMCategoriesScreen from '../screens/storeManager/SMCategoriesScreen';
import SMInventoryScreen from '../screens/storeManager/SMInventoryScreen';
import SMOrderDetailScreen from '../screens/storeManager/SMOrderDetailScreen';
import SMCustomersScreen from '../screens/storeManager/SMCustomersScreen';
import SMReviewsScreen from '../screens/storeManager/SMReviewsScreen';
import SMOffersScreen from '../screens/storeManager/SMOffersScreen';
import SMOfferFormScreen from '../screens/storeManager/SMOfferFormScreen';
import SMReportsScreen from '../screens/storeManager/SMReportsScreen';
import SMOrdersScreen from '../screens/storeManager/SMOrdersScreen';
// shared with the owner / doctor apps
import NotificationsScreen from '../screens/main/NotificationsScreen';
import SearchScreen from '../screens/main/SearchScreen';
import AssistantScreen from '../screens/main/AssistantScreen';
import LegalScreen from '../screens/legal/LegalScreen';

import { withProviderGate } from '../components/ProfileCompletionCard';

const GatedSMProducts = withProviderGate(SMProductsScreen);
const GatedSMProductForm = withProviderGate(SMProductFormScreen);
const GatedSMCategories = withProviderGate(SMCategoriesScreen);
const GatedSMInventory = withProviderGate(SMInventoryScreen);
const GatedSMOrders = withProviderGate(SMOrdersScreen);
const GatedSMOrderDetail = withProviderGate(SMOrderDetailScreen);
const GatedSMCustomers = withProviderGate(SMCustomersScreen);
const GatedSMReviews = withProviderGate(SMReviewsScreen);
const GatedSMOffers = withProviderGate(SMOffersScreen);
const GatedSMOfferForm = withProviderGate(SMOfferFormScreen);
const GatedSMReports = withProviderGate(SMReportsScreen);
const Stack = createNativeStackNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.bg, primary: colors.primary } };
const page = (title: string) => ({ headerShown: true, title, headerTintColor: colors.text });

/** Everything a signed-in store manager can open (web /storemanager/* pages). */
export default function StoreManagerNavigator() {
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, headerTitleStyle: { fontWeight: '800', fontSize: 18, color: colors.text } }}>
        <Stack.Screen name="SMMain" component={StoreManagerTabs} />
        <Stack.Screen name="Legal" component={LegalScreen} options={page('Terms & Policies')} />
        <Stack.Screen name="AiAssistant" component={AssistantScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="SMProducts" component={GatedSMProducts} options={({ route }: any) => page(route.params?.categoryName || 'Products')} />
        <Stack.Screen name="SMProductForm" component={GatedSMProductForm} options={page('Add Product')} />
        <Stack.Screen name="SMCategories" component={GatedSMCategories} options={page('Categories')} />
        <Stack.Screen name="SMInventory" component={GatedSMInventory} options={page('Inventory')} />
        <Stack.Screen name="SMOrders" component={GatedSMOrders} options={page('Orders')} />
        <Stack.Screen name="SMOrderDetail" component={GatedSMOrderDetail} options={page('Order Details')} />
        <Stack.Screen name="SMCustomers" component={GatedSMCustomers} options={page('Customers')} />
        <Stack.Screen name="SMReviews" component={GatedSMReviews} options={page('Reviews')} />
        <Stack.Screen name="SMOffers" component={GatedSMOffers} options={page('Coupons & Offers')} />
        <Stack.Screen name="SMOfferForm" component={GatedSMOfferForm} options={page('Create Offer')} />
        <Stack.Screen name="SMReports" component={GatedSMReports} options={page('Reports & Analytics')} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} options={page('Notifications')} />
        <Stack.Screen name="Search" component={SearchScreen} options={page('Search')} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}