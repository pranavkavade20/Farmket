import React, { useEffect, useRef, useState } from 'react';
import { Platform, StatusBar, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { AppSplashScreen } from '../components/startup/AppSplashScreen';
import { storage } from '../utils/storage';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient();

function RootNavigator() {
  const { authStatus, user } = useAuth();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const segments = useSegments();

  const didInitialRouteRef = useRef(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  // Check persisted first-time onboarding status in parallel with auth initialization
  useEffect(() => {
    let active = true;
    storage
      .getOnboardingCompleted()
      .then((completed) => {
        if (active) {
          setHasCompletedOnboarding(completed);
          setOnboardingChecked(true);
        }
      })
      .catch(() => {
        if (active) {
          setHasCompletedOnboarding(false);
          setOnboardingChecked(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Hand off from native expo-splash-screen to animated AppSplashScreen immediately
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    StatusBar.setBarStyle(isDark ? 'light-content' : 'dark-content', true);
    if (Platform.OS === 'android') {
      StatusBar.setTranslucent(true);
      StatusBar.setBackgroundColor('transparent', true);
    }
  }, [isDark]);

  const isStartupReady = authStatus !== 'initializing' && onboardingChecked;

  // Deterministic initial routing:
  // Authenticated -> Main dashboard (tabs)
  // Unauthenticated returning user -> Welcome screen
  // Unauthenticated first-time user -> Onboarding flow
  useEffect(() => {
    if (!isStartupReady) return;

    if (!didInitialRouteRef.current) {
      didInitialRouteRef.current = true;
      const inAuthGroup = segments[0] === '(auth)';
      const atRootHome =
        (segments as string[]).length === 0 ||
        (segments[0] === '(tabs)' && segments.length === 1);

      if (user) {
        if (inAuthGroup) {
          router.replace('/(tabs)');
        }
      } else if (!inAuthGroup && atRootHome) {
        router.replace(
          hasCompletedOnboarding ? '/(auth)/welcome' : '/(auth)/onboarding'
        );
      }
    }
  }, [hasCompletedOnboarding, isStartupReady, router, segments, user]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background.main }}>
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
        <Stack.Screen name="buyer-analytics" />
        <Stack.Screen name="farmer/posts" />
        <Stack.Screen name="prebookings" />
        <Stack.Screen name="feed" />
        <Stack.Screen name="marketplace" />
        <Stack.Screen name="edit-profile" />
      </Stack>

      {!splashDone ? (
        <AppSplashScreen
          isReady={isStartupReady}
          onTransitionComplete={() => setSplashDone(true)}
        />
      ) : null}
    </View>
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
