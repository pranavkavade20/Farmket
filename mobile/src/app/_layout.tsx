import React, { useEffect, useRef, useState } from 'react';
import { Platform, StatusBar, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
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
import { I18nProvider, useI18n } from '../i18n/I18nContext';
import { AppSplashScreen } from '../components/startup/AppSplashScreen';
import { markNotificationAsRead, type NotificationDataPayload } from '../api/notifications';
import { useNotificationWebSocket } from '../hooks/useNotificationWebSocket';
import {
  configureNotificationBehavior,
  registerDeviceForPushNotificationsAsync,
  resolveNotificationRoute,
} from '../services/pushNotifications';
import { storage } from '../utils/storage';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationBehavior();

// Keep staleTime=0 globally so transactional stock, cart, orders, payments, refunds,
// payouts, and delivery-slot capacities always revalidate immediately; low-churn views opt in per query.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnReconnect: true,
    },
  },
});

function RootNavigator() {
  const { authStatus, user, clearLocalSession } = useAuth();
  const { isLocaleReady } = useI18n();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const segments = useSegments();

  const didInitialRouteRef = useRef(false);
  const registeredPushUserRef = useRef<number | null>(null);
  const handledInitialNotifRef = useRef(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const isEligibleMobileRole = Boolean(
    authStatus === 'authenticated' &&
      user &&
      (user.user_type === 'buyer' || user.user_type === 'farmer')
  );

  useNotificationWebSocket({
    enabled: isEligibleMobileRole,
    onForceDisconnect: () => {
      void clearLocalSession();
    },
  });

  // Register Expo push token once per authenticated Farmer/Buyer session
  useEffect(() => {
    if (!isEligibleMobileRole || !user) {
      registeredPushUserRef.current = null;
      return;
    }
    if (registeredPushUserRef.current === user.id) {
      return;
    }
    registeredPushUserRef.current = user.id;
    void registerDeviceForPushNotificationsAsync(user.user_type);
  }, [isEligibleMobileRole, user]);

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

  const isStartupReady = authStatus !== 'initializing' && onboardingChecked && isLocaleReady;

  // Deterministic initial routing:
  // Authenticated -> Main dashboard (tabs)
  // Unauthenticated returning user -> Welcome screen
  // Unauthenticated first-time user -> Onboarding flow
  useEffect(() => {
    if (!isStartupReady) return;

    if (!didInitialRouteRef.current) {
      didInitialRouteRef.current = true;
      const inAuthGroup = segments[0] === '(auth)';
      const authLeaf = segments[1] as string | undefined;
      const isDeepLinkVerifyRoute =
        inAuthGroup &&
        (authLeaf === 'verify-email' || authLeaf === 'verify-email-change');
      const atRootHome =
        (segments as string[]).length === 0 ||
        (segments[0] === '(tabs)' && segments.length === 1);

      if (user) {
        if (inAuthGroup && !isDeepLinkVerifyRoute) {
          router.replace('/(tabs)');
        }
      } else if (!inAuthGroup && atRootHome) {
        router.replace(
          hasCompletedOnboarding ? '/(auth)/welcome' : '/(auth)/onboarding'
        );
      }
    }
  }, [hasCompletedOnboarding, isStartupReady, router, segments, user]);

  // Handle notification tap & cold-start deep links for authenticated Farmer/Buyer sessions
  useEffect(() => {
    if (Platform.OS === 'web' || !isStartupReady || !isEligibleMobileRole || !user) {
      return;
    }

    const handleNotificationResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const content = response.notification.request.content;
      const payload = (content.data || {}) as NotificationDataPayload & {
        notification_id?: number;
        notification_type?: string;
      };

      if (typeof payload.notification_id === 'number') {
        void markNotificationAsRead(payload.notification_id)
          .then(() => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
          })
          .catch(() => {});
      }

      const route = resolveNotificationRoute(
        payload.notification_type,
        payload,
        content.title ?? undefined,
        user.user_type
      );
      if (route) {
        router.push(route as any);
      }
    };

    if (!handledInitialNotifRef.current) {
      handledInitialNotifRef.current = true;
      Notifications.getLastNotificationResponseAsync()
        .then((lastResponse) => {
          handleNotificationResponse(lastResponse);
        })
        .catch(() => {});
    }

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponse(response);
    });
    return () => {
      sub.remove();
    };
  }, [isEligibleMobileRole, isStartupReady, router, user]);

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
        <Stack.Screen name="saved" />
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
              <I18nProvider>
                <CartProvider>
                  <RootNavigator />
                </CartProvider>
              </I18nProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
