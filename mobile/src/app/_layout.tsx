import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, Platform, StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient();

function RootNavigator() {
  const { authStatus, user } = useAuth();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const didInitialRouteRef = useRef(false);

  useEffect(() => {
    if (authStatus !== 'initializing') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [authStatus]);

  useEffect(() => {
    StatusBar.setBarStyle(isDark ? 'light-content' : 'dark-content', true);
    if (Platform.OS === 'android') {
      StatusBar.setTranslucent(true);
      StatusBar.setBackgroundColor('transparent', true);
    }
  }, [isDark]);

  useEffect(() => {
    if (authStatus === 'initializing') return;
    if (!didInitialRouteRef.current) {
      didInitialRouteRef.current = true;
      const inAuthGroup = segments[0] === '(auth)';
      const atRootHome =
        (segments as string[]).length === 0 ||
        (segments[0] === '(tabs)' && segments.length === 1);
      if (!user && !inAuthGroup && atRootHome) {
        router.replace('/(auth)/welcome');
      }
    }
  }, [authStatus, user, segments, router]);

  if (authStatus === 'initializing') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background.main,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <StatusBar
          animated
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor="transparent"
          translucent
        />
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar
        animated
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      <Stack
        initialRouteName="(tabs)"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background.main },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="cart" options={{ presentation: 'modal' }} />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="order/[id]" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="farmer/[id]" />
        <Stack.Screen name="farmer/crops" />
        <Stack.Screen name="farmer/add-crop" />
        <Stack.Screen name="farmer/product-form" />
        <Stack.Screen name="farmer/analytics" />
        <Stack.Screen name="farmer/posts" />
        <Stack.Screen name="prebookings" />
        <Stack.Screen name="feed" />
        <Stack.Screen name="marketplace" />
        <Stack.Screen name="edit-profile" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded && !error) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider>
              <CartProvider>
                <RootNavigator />
              </CartProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
