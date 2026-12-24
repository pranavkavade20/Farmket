import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Package, ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getPaymentStatusMeta, type Order } from '../../api/orders';
import { formatCurrency, formatDate } from '../../utils/format';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { AppBadge } from './AppBadge';

export interface OrderCardProps {
  order: Order;
  isFarmerView?: boolean;
  onPress?: (order: Order) => void;
  style?: ViewStyle;
}

export function OrderCard({
  order,
  isFarmerView = false,
  onPress,
  style,
}: OrderCardProps) {
  const { colors, radius } = useTheme();
  const { t, locale, plural } = useI18n();
  const totalAmount = Number(order.total_amount || order.total_price || 0);
  const itemsCount = order.items?.length || 0;
  const paymentMeta = getPaymentStatusMeta(order.payment_status, order.payment_method, t);
  const hasFailedRefund = Boolean(order.refunds?.some((r) => r.status === 'failed'));
  const orderNum = order.order_number || order.id;
  const buyerLabel =
    order.buyer_details?.full_name ||
    order.buyer_details?.username ||
    t('orders.customerLabel', 'Customer');

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => onPress?.(order)}
      accessibilityRole="button"
      accessibilityLabel={t('orders.orderCardAria', { num: orderNum })}
    >
      <AppCard
        variant="default"
        padding="lg"
        borderRadius={radius.lg}
        style={[styles.card, style]}
      >
        <View style={styles.header}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <AppText variant="label" color={colors.text.muted} tabularNums>
              {t('orders.orderCardLabel', { num: orderNum })}
            </AppText>
            <AppText variant="body" weight="bold" style={{ marginTop: 2 }}>
              {isFarmerView ? buyerLabel : formatDate(order.created_at, locale)}
            </AppText>
            {isFarmerView && (
              <AppText variant="caption" color={colors.text.muted}>
                {formatDate(order.created_at, locale)}
              </AppText>
            )}
          </View>

          <AppBadge status={order.status} size="sm" label={order.status} />
        </View>

        <View style={styles.paymentMetaRow}>
          <AppText variant="caption" color={colors.text.muted} style={{ textTransform: 'uppercase' }}>
            {order.payment_method || 'COD'}
          </AppText>
          <AppBadge label={paymentMeta.label} variant={paymentMeta.badgeVariant} size="xs" />
          {hasFailedRefund ? (
            <AppBadge label={t('refunds.badgeFailed', 'Refund Failed')} variant="danger" size="xs" />
          ) : null}
        </View>

        <View
          style={[styles.divider, { backgroundColor: colors.border.subtle }]}
        />

        <View style={styles.footer}>
          <View style={styles.itemPreview}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: colors.semantic.primaryContainer },
              ]}
            >
              <Package size={15} color={colors.brand.text} />
            </View>
            <AppText
              variant="caption"
              color={colors.text.secondary}
              style={{ marginLeft: 8 }}
              numberOfLines={1}
            >
              {itemsCount > 0
                ? plural('orders.produceItemsCount', itemsCount)
                : t('orders.viewOrderDetails', 'View order details')}
            </AppText>
          </View>

          <View style={styles.priceRow}>
            <AppText
              variant="h3"
              weight="bold"
              color={colors.brand.text}
              tabularNums
            >
              {formatCurrency(totalAmount)}
            </AppText>
            <ChevronRight
              size={16}
              color={colors.text.muted}
              style={{ marginLeft: 4 }}
            />
          </View>
        </View>
      </AppCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  paymentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
