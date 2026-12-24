import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { BadgeCheck, MapPin, ShieldCheck } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AppText } from '../ui/AppText';
import { Avatar } from '../ui/Avatar';

export interface FarmerProfileStat {
  id: string;
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  onPress?: () => void;
}

export interface FarmerProfileHeaderProps {
  name: string;
  farmName?: string;
  avatarUri?: string | null;
  roleLabel?: string;
  isVerified?: boolean;
  isFarmerVerified?: boolean;
  locationText?: string;
  summaryText?: string;
  stats?: FarmerProfileStat[];
  primaryActionLabel: string;
  primaryActionIcon?: React.ReactNode;
  onPrimaryAction: () => void;
  secondaryActionLabel: string;
  secondaryActionIcon?: React.ReactNode;
  onSecondaryAction: () => void;
}

/**
 * Instagram-inspired Farmer identity header adapted for Farmket's agricultural palette.
 * Displays real farmer profile metadata, 3-column workspace stats, and two balanced actions.
 */
export function FarmerProfileHeader({
  name,
  farmName,
  avatarUri,
  roleLabel,
  isVerified = false,
  isFarmerVerified = false,
  locationText,
  summaryText,
  stats = [],
  primaryActionLabel,
  primaryActionIcon,
  onPrimaryAction,
  secondaryActionLabel,
  secondaryActionIcon,
  onSecondaryAction,
}: FarmerProfileHeaderProps) {
  const { colors, radius } = useTheme();
  const { t } = useI18n();
  const resolvedRoleLabel = roleLabel ?? t('roles.farmer');
  const displayTitle = farmName?.trim() || name;
  const showPersonalSubline = Boolean(farmName?.trim() && name && farmName.trim() !== name);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.surface,
          borderBottomColor: colors.border.subtle,
        },
      ]}
    >
      {/* Top Identity Row: Circular Avatar + Farmer Name, Badge & Location */}
      <View style={styles.identityRow}>
        <View
          style={[
            styles.avatarOuterRing,
            {
              borderColor: colors.brand.primary,
              backgroundColor: colors.brand.soft,
            },
          ]}
        >
          <Avatar
            src={avatarUri}
            name={displayTitle}
            size={74}
            badge={
              isVerified ? (
                <View
                  style={[
                    styles.verifiedBadge,
                    {
                      backgroundColor: colors.brand.primary,
                      borderColor: colors.background.surface,
                    },
                  ]}
                >
                  <BadgeCheck size={13} color="#FFFFFF" strokeWidth={2.4} />
                </View>
              ) : undefined
            }
          />
        </View>

        <View style={styles.identityMeta}>
          <AppText variant="h2" weight="bold" numberOfLines={1} style={styles.nameText}>
            {displayTitle}
          </AppText>

          {showPersonalSubline ? (
            <AppText
              variant="caption"
              color={colors.text.secondary}
              numberOfLines={1}
            >
              {name}
            </AppText>
          ) : null}

          <View style={styles.roleRow}>
            <View
              style={[
                styles.rolePill,
                {
                  backgroundColor: colors.semantic.primaryContainer,
                  borderRadius: radius.pill,
                },
              ]}
            >
              {isFarmerVerified ? (
                <ShieldCheck size={12} color={colors.brand.text} strokeWidth={2.2} />
              ) : null}
              <AppText variant="caption" weight="semibold" color={colors.brand.text}>
                {isFarmerVerified ? t('farmerProfile.verifiedFarmer') : resolvedRoleLabel}
              </AppText>
            </View>
          </View>

          {locationText ? (
            <View style={styles.locationRow}>
              <MapPin size={14} color={colors.brand.text} strokeWidth={1.9} />
              <AppText
                variant="bodySmall"
                color={colors.text.secondary}
                numberOfLines={1}
                style={styles.locationText}
              >
                {locationText}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      {/* 3-Column Metrics Strip */}
      {stats.length > 0 ? (
        <View style={styles.statsRow}>
          {stats.map((stat, idx) => {
            const Content = (
              <View style={styles.statInner}>
                {stat.icon ? <View style={styles.statIconWrap}>{stat.icon}</View> : null}
                <AppText variant="h3" weight="bold" color={colors.text.primary} tabularNums numberOfLines={1}>
                  {stat.value}
                </AppText>
                <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                  {stat.label}
                </AppText>
              </View>
            );

            return (
              <React.Fragment key={stat.id}>
                {idx > 0 ? (
                  <View
                    style={[
                      styles.statDivider,
                      { backgroundColor: colors.border.subtle },
                    ]}
                  />
                ) : null}
                {stat.onPress ? (
                  <TouchableOpacity
                    onPress={stat.onPress}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`${stat.label}: ${stat.value}`}
                    style={styles.statCell}
                  >
                    {Content}
                  </TouchableOpacity>
                ) : (
                  <View style={styles.statCell}>{Content}</View>
                )}
              </React.Fragment>
            );
          })}
        </View>
      ) : null}

      {/* Concise Real Status Tagline */}
      {summaryText ? (
        <AppText
          variant="bodySmall"
          color={colors.text.secondary}
          numberOfLines={2}
          style={styles.summaryText}
        >
          {summaryText}
        </AppText>
      ) : null}

      {/* Two Equal-Width Profile Action Buttons */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          onPress={onPrimaryAction}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={primaryActionLabel}
          style={[
            styles.actionButton,
            {
              backgroundColor: colors.brand.primary,
              borderRadius: radius.md,
            },
          ]}
        >
          {primaryActionIcon}
          <AppText variant="bodySmall" weight="bold" color={colors.text.onPrimary} numberOfLines={1}>
            {primaryActionLabel}
          </AppText>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onSecondaryAction}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={secondaryActionLabel}
          style={[
            styles.actionButton,
            {
              backgroundColor: colors.semantic.primaryContainer,
              borderRadius: radius.md,
            },
          ]}
        >
          {secondaryActionIcon}
          <AppText
            variant="bodySmall"
            weight="bold"
            color={colors.brand.text}
            numberOfLines={1}
          >
            {secondaryActionLabel}
          </AppText>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarOuterRing: {
    padding: 3,
    borderRadius: 44,
    borderWidth: 2,
  },
  verifiedBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  nameText: {
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    flex: 1,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  statInner: {
    alignItems: 'center',
    gap: 2,
  },
  statIconWrap: {
    marginBottom: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 32,
  },
  summaryText: {
    lineHeight: 19,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
