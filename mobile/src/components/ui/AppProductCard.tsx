import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { getUnitLabel } from '../../i18n/labels';
import { AppText } from './AppText';
import { AppCard } from './AppCard';
import { AppBadge } from './AppBadge';
import { formatCurrency } from '../../utils/format';
import {
  saveProduct,
  unsaveProduct,
  getProductRatingSummary,
  type Product,
} from '../../api/products';
import {
  TomatoesIllustration,
  SpinachIllustration,
  CarrotsIllustration,
} from '../illustrations/ProduceIllustrations';
import { Star, Bookmark, Plus, Leaf, ShieldCheck } from 'lucide-react-native';

export interface AppProductCardProps {
  product: Product;
  onPress?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  onToggleFavorite?: (product: Product, nextState: boolean) => void;
  onRequireAuth?: () => void;
  action?: React.ReactNode;
  layout?: 'horizontal' | 'vertical' | 'grid';
  style?: ViewStyle;
}

export const AppProductCard: React.FC<AppProductCardProps> = ({
  product,
  onPress,
  onQuickAdd,
  onToggleFavorite,
  onRequireAuth,
  action,
  layout = 'horizontal',
  style,
}) => {
  const { user } = useAuth();
  const { colors, radius, shadows } = useTheme();
  const { t } = useI18n();
  const isFarmer = user?.user_type === 'farmer';

  const [syncedSaved, setSyncedSaved] = useState(Boolean(product.is_saved));
  const [isFavorited, setIsFavorited] = useState(Boolean(product.is_saved));
  if (Boolean(product.is_saved) !== syncedSaved) {
    const next = Boolean(product.is_saved);
    setSyncedSaved(next);
    setIsFavorited(next);
  }
  const primaryImage =
    product.images?.find((img) => img.is_primary)?.image ||
    product.images?.[0]?.image;

  const isVerticalOrGrid = layout === 'vertical' || layout === 'grid';
  const isGrid = layout === 'grid';

  const farmerObj =
    typeof product.farmer === 'object' && product.farmer
      ? (product.farmer as {
          first_name?: string;
          last_name?: string;
          farm_name?: string;
        })
      : null;

  const farmerName =
    product.farmer_name ||
    farmerObj?.farm_name ||
    (farmerObj
      ? `${farmerObj.first_name || ''} ${farmerObj.last_name || ''}`.trim()
      : t('marketplace.farmketGrower'));
  const displayUnit = getUnitLabel(t, product.unit || 'kg');

  const normalizedName = (product.name || '').toLowerCase();
  const ratingSummary = getProductRatingSummary(product);
  const isPrebookable =
    !product.is_prebook_cutoff_reached &&
    (product.is_prebookable || product.market_state === 'READY_FOR_PREBOOKING');
  const isAvailable = product.is_available && product.in_stock;

  const handleFavoritePress = async () => {
    if (!user) {
      onRequireAuth?.();
      return;
    }
    if (user.user_type !== 'buyer') return;
    const nextState = !isFavorited;
    setIsFavorited(nextState);
    if (onToggleFavorite) {
      onToggleFavorite(product, nextState);
      return;
    }
    if (product.slug) {
      try {
        if (nextState) {
          await saveProduct(product.slug);
        } else {
          await unsaveProduct(product.slug);
        }
      } catch {
        setIsFavorited(!nextState);
      }
    }
  };

  const renderProductGraphic = (size: number) => {
    if (primaryImage) {
      return (
        <Image
          source={{ uri: primaryImage }}
          style={styles.fullMedia}
          contentFit="cover"
          transition={200}
        />
      );
    }

    if (normalizedName.includes('tomato')) {
      return <TomatoesIllustration size={size} />;
    }
    if (
      normalizedName.includes('spinach') ||
      normalizedName.includes('palak') ||
      normalizedName.includes('leaf')
    ) {
      return <SpinachIllustration size={size} />;
    }
    if (normalizedName.includes('carrot')) {
      return <CarrotsIllustration size={size} />;
    }
    return (
      <View style={styles.placeholderGraphic}>
        <Leaf size={size * 0.42} color={colors.brand.primary} />
      </View>
    );
  };

  const cardInner = (
    <AppCard
      variant="default"
      padding={0}
      borderRadius={radius.lg}
      style={[
        {
          backgroundColor: colors.background.surface,
          borderColor: colors.border.subtle,
        },
        shadows.xs,
        layout === 'vertical'
          ? styles.verticalCard
          : isGrid
          ? styles.gridCard
          : styles.horizontalCard,
        style,
      ]}
    >
      <View
        style={[
          isVerticalOrGrid
            ? styles.verticalImageContainer
            : styles.horizontalImageContainer,
          { backgroundColor: colors.background.container },
        ]}
      >
        {renderProductGraphic(isVerticalOrGrid ? 88 : 68)}

        {/* Priority Badge */}
        {product.is_organic && (
          <View style={styles.topLeftBadge}>
            <AppBadge label={t('marketplace.organic')} variant="organic" size="xs" />
          </View>
        )}

        {/* Favorite Heart Button */}
        {!isFarmer && (
          <TouchableOpacity
            style={[
              styles.favoriteButton,
              {
                backgroundColor: colors.background.surface,
                borderColor: colors.border.subtle,
              },
              shadows.xs,
            ]}
            onPress={handleFavoritePress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.75}
            accessibilityLabel={
              isFavorited
                ? t('marketplace.unsaveAria', { name: product.name })
                : t('marketplace.saveAria', { name: product.name })
            }
          >
            <Bookmark
              size={14}
              color={isFavorited ? colors.brand.primary : colors.text.muted}
              fill={isFavorited ? colors.brand.primary : 'none'}
              strokeWidth={2}
            />
          </TouchableOpacity>
        )}
      </View>

      <View style={isVerticalOrGrid ? styles.verticalBody : styles.horizontalBody}>
        <View style={styles.topMetaRow}>
          <AppText
            variant="label"
            color={colors.text.muted}
            numberOfLines={1}
            style={styles.categoryLabel}
          >
            {product.category_name || t('marketplace.freshHarvest')}
          </AppText>

          {ratingSummary.rating !== null ? (
            <View style={styles.ratingRow}>
              <Star
                size={11}
                color={colors.brand.yellow}
                fill={colors.brand.yellow}
              />
              <AppText
                variant="label"
                weight="bold"
                color={colors.text.primary}
                style={{ marginLeft: 3 }}
                tabularNums
              >
                {ratingSummary.rating.toFixed(1)}
              </AppText>
            </View>
          ) : isPrebookable ? (
            <AppText variant="label" weight="bold" color={colors.status.infoText}>
              {t('marketplace.preBook')}
            </AppText>
          ) : null}
        </View>

        <AppText
          variant="body"
          weight="bold"
          numberOfLines={1}
          color={colors.text.primary}
          style={styles.name}
        >
          {product.name}
        </AppText>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <AppText
            variant="caption"
            color={colors.text.secondary}
            numberOfLines={1}
            style={[styles.farmer, { flexShrink: 1 }]}
          >
            {typeof product.distance_km === 'number'
              ? `${farmerName} • ${product.distance_km.toFixed(1)} ${t('common.kmUnit')}`
              : product.farm_location
                ? `${farmerName} • ${product.farm_location}`
                : farmerName}
          </AppText>
          {product.is_farmer_verified ? (
            <ShieldCheck size={12} color={colors.brand.primary} />
          ) : null}
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.priceCol}>
            <View style={styles.priceUnitRow}>
              <AppText
                variant="h3"
                weight="bold"
                color={colors.text.primary}
                tabularNums
              >
                {formatCurrency(product.price)}
              </AppText>
              <AppText
                variant="caption"
                color={colors.text.muted}
                style={{ marginLeft: 2 }}
              >
                / {displayUnit}
              </AppText>
            </View>
          </View>

          {!isFarmer &&
            (action ? (
              <View style={styles.actionSlot}>{action}</View>
            ) : onQuickAdd && isAvailable ? (
              <TouchableOpacity
                style={[
                  styles.addCircleButton,
                  { backgroundColor: colors.brand.primary },
                  shadows.xs,
                ]}
                onPress={() => onQuickAdd(product)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.82}
                accessibilityLabel={t('marketplace.addToCartAria', { name: product.name })}
                accessibilityRole="button"
              >
                <Plus size={18} color={colors.text.onPrimary} strokeWidth={2.5} />
              </TouchableOpacity>
            ) : !isAvailable && !isPrebookable ? (
              <AppBadge
                label={product.is_prebook_cutoff_reached ? t('marketplace.prebookClosed') : t('common.soldOut')}
                variant={product.is_prebook_cutoff_reached ? 'warning' : 'danger'}
                size="xs"
              />
            ) : null)}
        </View>
      </View>
    </AppCard>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={() => onPress(product)}
        activeOpacity={0.86}
        accessibilityRole="button"
        accessibilityLabel={t('marketplace.cardPriceAria', {
          name: product.name,
          price: formatCurrency(product.price),
          unit: displayUnit,
        })}
        style={isGrid ? styles.gridTouchable : undefined}
      >
        {cardInner}
      </TouchableOpacity>
    );
  }

  return cardInner;
};

export const ProductCard = AppProductCard;

const styles = StyleSheet.create({
  verticalCard: {
    width: 172,
    overflow: 'hidden',
  },
  gridTouchable: {
    flex: 1,
  },
  gridCard: {
    width: '100%',
    overflow: 'hidden',
  },
  verticalImageContainer: {
    width: '100%',
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  verticalBody: {
    padding: 12,
  },
  horizontalCard: {
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 10,
  },
  horizontalImageContainer: {
    width: 108,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  horizontalBody: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  fullMedia: {
    width: '100%',
    height: '100%',
  },
  placeholderGraphic: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topLeftBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
  favoriteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
    gap: 6,
  },
  categoryLabel: {
    flex: 1,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    fontSize: 14,
    lineHeight: 19,
  },
  farmer: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceCol: {
    flex: 1,
  },
  priceUnitRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  addCircleButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  actionSlot: {
    marginLeft: 8,
  },
});
