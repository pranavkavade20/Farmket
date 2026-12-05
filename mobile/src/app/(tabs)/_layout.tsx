import React from 'react';
import { Tabs } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { BottomTabBar } from '../../components/navigation/BottomTabBar';

export default function TabLayout() {
  const { user } = useAuth();
  const isFarmer = user?.user_type === 'farmer';

  return (
    <Tabs
      key={isFarmer ? 'farmer-tabs' : 'buyer-tabs'}
      initialRouteName={isFarmer ? 'farmer-dashboard' : 'index'}
      tabBar={(props) => <BottomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
      }}
    >
      {/* Buyer Primary Tabs */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          href: isFarmer ? null : undefined,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Explore',
          href: isFarmer ? null : undefined,
        }}
      />

      {/* Farmer Primary Tabs */}
      <Tabs.Screen
        name="farmer-dashboard"
        options={{
          title: 'Dashboard',
          href: isFarmer ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="farmer-products"
        options={{
          title: 'Products',
          href: isFarmer ? undefined : null,
        }}
      />

      {/* Shared Role-Aware Tabs */}
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
        }}
      />

      {/* Legacy hidden routes preserved for backwards route safety */}
      <Tabs.Screen
        name="farmer-crops"
        options={{
          title: 'Crops Hub',
          href: null,
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Community',
          href: null,
        }}
      />
    </Tabs>
  );
}
