import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
} from 'react-native';
import { AppText, AppButton, AppCard, AppBadge, BottomSheet } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getUnitLabel } from '../../i18n/labels';
import { formatCurrency, formatDate } from '../../utils/format';
import { reserveCrop } from '../../api/crops';
import { reserveProduct, type Product } from '../../api/products';
import { normalizeApiError } from '../../api/client';
import { Sprout, Calendar, Package, AlertCircle } from 'lucide-react-native';

interface ReservationModalProps {
  visible: boolean;
  onClose: () => void;
  product: Product;
  onSuccess?: () => void;
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  visible,
  onClose,
  product,
  onSuccess,
}) => {
  const { colors, radius } = useTheme();
  const { t, locale } = useI18n();
  const displayUnit = getUnitLabel(t, product.unit || 'kg');
  const [quantity, setQuantity] = useState(String(Math.max(1, product.minimum_order || 5)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = Number(
    product.available_quantity || product.stock_quantity || 100
  );
  const numQty = parseFloat(quantity) || 0;
  const price =
    typeof product.price === 'string'
      ? parseFloat(product.price)
      : product.price;
  const totalAmount = numQty * price;

  const handleReserve = async () => {
    if (numQty <= 0) {
      setError(t('reservations.validQtyError'));
      return;
    }

    if (available > 0 && numQty > available) {
      setError(
        t('reservations.maxReserveError', { max: available, unit: displayUnit })
      );
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (product.active_crop_growth_id) {
        await reserveCrop(product.active_crop_growth_id, {
          quantity: numQty,
        });
      } else {
        await reserveProduct(product.slug, numQty);
      }
      Alert.alert(
        t('reservations.reservedAlertTitle'),
        t('reservations.reservedAlertBody', { qty: numQty, unit: displayUnit, name: product.name }),
        [
          {
            text: t('common.confirm'),
            onPress: () => {
              onClose();
              onSuccess?.();
            },
          },
        ]
      );
    } catch (err: unknown) {
      setError(
        normalizeApiError(err, t('product.prebookFailToast'))
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('reservations.modalTitleMobile')}
      subtitle={product.farmer_name || t('cart.verifiedFarmer')}
      headerLeft={<Sprout size={20} color={colors.brand.primary} />}
      footer={
        <AppButton
          title={
            loading
              ? t('reservations.reservingBtn')
              : t('reservations.confirmPrebookingTotal', { total: formatCurrency(totalAmount) })
          }
          onPress={handleReserve}
          loading={loading}
          fullWidth
          size="lg"
        />
      }
    >
      <View style={styles.content}>
        <AppCard variant="flat" padding="md" borderRadius={radius.lg} style={styles.cropCard}>
          <View style={styles.cropHeader}>
            <AppText weight="bold" style={styles.cropName}>
              {product.name}
            </AppText>
            {product.crop_stage && (
              <AppBadge stage={product.crop_stage} size="sm" label="" />
            )}
          </View>
          <AppText variant="caption" color={colors.text.secondary}>
            {t('cart.byPrefix')} {product.farmer_name || t('cart.verifiedFarmer')}
          </AppText>

          <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <Calendar size={14} color={colors.text.muted} />
              <AppText
                variant="caption"
                color={colors.text.secondary}
                style={{ marginLeft: 4 }}
              >
                {t('reservations.harvestPrefix', { date: formatDate(product.harvest_date, locale) })}
              </AppText>
            </View>
            <View style={styles.infoItem}>
              <Package size={14} color={colors.text.muted} />
              <AppText
                variant="caption"
                color={colors.text.secondary}
                style={{ marginLeft: 4 }}
              >
                {t('reservations.modalAvailable')} {available} {displayUnit}
              </AppText>
            </View>
          </View>
        </AppCard>

        {error && (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.status.dangerMuted,
                borderRadius: radius.md,
              },
            ]}
          >
            <AlertCircle
              size={16}
              color={colors.status.dangerText}
              style={{ marginRight: 6 }}
            />
            <AppText
              variant="caption"
              color={colors.status.dangerText}
              style={{ flex: 1 }}
            >
              {error}
            </AppText>
          </View>
        )}

        <View style={styles.inputSection}>
          <AppText
            variant="label"
            weight="bold"
            color={colors.text.secondary}
            style={styles.inputLabel}
          >
            {t('reservations.modalQtyCaps', { unit: displayUnit.toUpperCase() })}
          </AppText>
          <View
            style={[
              styles.qtyInputWrapper,
              {
                backgroundColor: colors.background.main,
                borderColor: colors.border.subtle,
                borderRadius: radius.input,
              },
            ]}
          >
            <TextInput
              value={quantity}
              onChangeText={(val) => {
                setQuantity(val);
                setError(null);
              }}
              keyboardType="numeric"
              placeholder="5"
              placeholderTextColor={colors.text.muted}
              style={[styles.qtyInput, { color: colors.text.primary }]}
            />
            <AppText
              weight="bold"
              color={colors.text.secondary}
              style={{ marginRight: 14 }}
            >
              {displayUnit}
            </AppText>
          </View>
        </View>

        <View style={styles.chipsRow}>
          {[5, 10, 20, 50].map((qty) => (
            <TouchableOpacity
              key={qty}
              style={[
                styles.chip,
                {
                  borderRadius: radius.pill,
                  backgroundColor:
                    numQty === qty
                      ? colors.semantic.primaryContainer
                      : colors.background.container,
                  borderColor:
                    numQty === qty ? colors.brand.primary : colors.border.subtle,
                },
              ]}
              onPress={() => {
                setQuantity(String(qty));
                setError(null);
              }}
            >
              <AppText
                variant="caption"
                weight={numQty === qty ? 'bold' : 'medium'}
                color={
                  numQty === qty
                    ? colors.semantic.onPrimaryContainer
                    : colors.text.secondary
                }
              >
                {qty} {displayUnit}
              </AppText>
            </TouchableOpacity>
          ))}
        </View>

        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.background.container,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <AppText variant="caption" color={colors.text.secondary}>
              {t('reservations.unitPrice')}
            </AppText>
            <AppText variant="caption" weight="semibold" tabularNums>
              {formatCurrency(product.price)} / {displayUnit}
            </AppText>
          </View>
          <View style={styles.summaryRow}>
            <AppText variant="caption" color={colors.text.secondary}>
              {t('reservations.reservedQuantity')}
            </AppText>
            <AppText variant="caption" weight="semibold" tabularNums>
              {numQty} {displayUnit}
            </AppText>
          </View>
          <View
            style={[styles.divider, { backgroundColor: colors.border.subtle }]}
          />
          <View style={styles.totalRow}>
            <AppText weight="bold">{t('reservations.estimatedTotalLabel')}</AppText>
            <AppText
              variant="h3"
              weight="bold"
              color={colors.brand.text}
              tabularNums
            >
              {formatCurrency(totalAmount)}
            </AppText>
          </View>
        </View>

        <AppText variant="caption" color={colors.text.muted} style={styles.disclaimer}>
          {t('reservations.noUpfrontDisclaimer')}
        </AppText>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  cropCard: {
    marginBottom: 14,
  },
  cropHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  cropName: {
    fontSize: 16,
    flex: 1,
    marginRight: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 14,
  },
  inputSection: {
    marginBottom: 10,
  },
  inputLabel: {
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  qtyInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    height: 48,
  },
  qtyInput: {
    flex: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: 'bold',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  summaryCard: {
    padding: 14,
    marginBottom: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  disclaimer: {
    lineHeight: 16,
  },
});
