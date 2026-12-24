import React from 'react';
import { RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Share2 } from 'lucide-react-native';
import { fetchFarmerProfile } from '../../api/farmers';
import { FarmerStorefrontContent } from '../../components/farmer/FarmerStorefrontContent';
import {
  AppHeader,
  ErrorState,
  HeaderIconButton,
  LoadingState,
} from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';

export default function FarmerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();

  const {
    data: farmer,
    isLoading: loadingFarmer,
    isError: farmerError,
    refetch: refetchFarmer,
    isRefetching,
  } = useQuery({
    queryKey: ['farmer-profile', id],
    queryFn: () => fetchFarmerProfile(id!),
    enabled: Boolean(id),
  });

  const farmerUserId = farmer?.user?.id || (id ? Number(id) : undefined);

  const handleRefresh = async () => {
    await Promise.all([
      refetchFarmer(),
      queryClient.invalidateQueries({ queryKey: ['farmer-store-products', farmerUserId] }),
      queryClient.invalidateQueries({ queryKey: ['farmer-store-crops', farmerUserId] }),
    ]);
  };

  if (loadingFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('farmerProfile.headerTitle')} showBack />
        <LoadingState message={t('farmerProfile.loadingMobile')} />
      </View>
    );
  }

  if (farmerError || !farmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('farmerProfile.headerTitle')} showBack />
        <ErrorState
          title={t('farmerProfile.unavailableMobileTitle')}
          description={t('farmerProfile.loadErrorMobileDesc')}
          onRetry={() => refetchFarmer()}
          retrying={isRefetching}
        />
      </View>
    );
  }

  const fullName = farmer.user?.first_name
    ? `${farmer.user.first_name} ${farmer.user.last_name || ''}`.trim()
    : farmer.user?.username || t('farmerProfile.farmGrowerDefault');
  const farmTitle = farmer.farm_name || t('farmerProfile.farmersFarm', { name: fullName });

  const handleShareFarm = async () => {
    try {
      await Share.share({
        message: t('farmerProfile.shareMessage', {
          name: farmTitle,
          location: farmer.location || t('farmerProfile.localFarm'),
        }),
      });
    } catch {
      // Dismissed
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={farmTitle}
        subtitle={farmer.location || fullName}
        showBack
        rightActions={
          <HeaderIconButton
            icon={<Share2 size={21} color={colors.text.primary} strokeWidth={2} />}
            accessibilityLabel={t('farmerProfile.shareFarmAria')}
            onPress={handleShareFarm}
          />
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 32 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand.primary}
          />
        }
      >
        <FarmerStorefrontContent farmerId={id!} farmerData={farmer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
});
