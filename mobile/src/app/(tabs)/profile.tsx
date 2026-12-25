import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Bell,
  Bookmark,
  CalendarClock,
  Check,
  ChevronRight,
  ClipboardList,
  Compass,
  Edit3,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  MessageSquare,
  Monitor,
  Moon,
  Newspaper,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Store,
  Sun,
  Trash2,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { changePasswordApi, deleteAccountApi, getDashboardStatsApi } from '../../api/auth';
import { normalizeApiError } from '../../api/client';
import {
  fetchNotifications,
  fetchNotificationPreferences,
  NotificationPreferenceSettings,
  updateNotificationPreferences,
} from '../../api/notifications';
import { FarmketLogoIcon } from '../../components/illustrations/FarmketLogo';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppBadge,
  AppButton,
  AppHeader,
  AppInput,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  NotificationsModal,
  PrimaryButton,
  SecondaryButton,
  SettingsRow,
  SettingsSection,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { ThemeMode, useTheme } from '../../context/ThemeContext';
import { SUPPORTED_LOCALES, useI18n } from '../../i18n/I18nContext';

interface SettingsMenuItem {
  id: string;
  label: string;
  subtitle?: string;
  value?: string;
  keywords?: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  tone?: 'default' | 'brand' | 'danger';
  showChevron?: boolean;
  onPress: () => void;
}

interface SettingsMenuGroup {
  id: string;
  title: string;
  items: SettingsMenuItem[];
}

function filterSettingsGroups(
  groups: SettingsMenuGroup[],
  normalizedQuery: string
): SettingsMenuGroup[] {
  if (!normalizedQuery) return groups;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        `${group.title} ${item.label} ${item.subtitle || ''} ${item.keywords || ''}`
          .toLowerCase()
          .includes(normalizedQuery)
      ),
    }))
    .filter((group) => group.items.length > 0);
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, shadows, typography, mode, setMode } = useTheme();
  const { user, logout, logoutAll, clearLocalSession, refreshProfile } = useAuth();
  const { itemCount } = useCart();

  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [appearanceSheetOpen, setAppearanceSheetOpen] = useState(false);
  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);
  const [alertPrefsSheetOpen, setAlertPrefsSheetOpen] = useState(false);
  const [alertPrefs, setAlertPrefs] = useState<NotificationPreferenceSettings | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { locale, setLocale, t, plural } = useI18n();
  const currentLanguageLabel =
    SUPPORTED_LOCALES.find((l) => l.code === locale)?.nativeLabel ?? 'English';

  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const isFarmer = user?.user_type === 'farmer';
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ['dashboard-stats', user?.id],
    queryFn: getDashboardStatsApi,
    enabled: Boolean(user),
  });

  const { data: notifications = [], refetch: refetchNotifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
    staleTime: 30000,
  });

  const unreadNotificationsCount = notifications.filter((n) => !n.is_read).length;

  const modeLabel =
    mode === 'dark' ? t('nav.themeDark') : mode === 'light' ? t('nav.themeLight') : t('nav.themeSystem');

  const ModeIcon =
    mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refreshProfile(),
        refetchStats(),
        user ? refetchNotifications() : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setConfirmLogout(false);
      router.replace('/(auth)/welcome');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleLogoutAll = async () => {
    setLoggingOut(true);
    try {
      await logoutAll();
      setConfirmLogoutAll(false);
      router.replace('/(auth)/welcome');
    } finally {
      setLoggingOut(false);
    }
  };

  const handlePasswordSubmit = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      setPwdError(t('profile.allPasswordFieldsRequired'));
      return;
    }
    if (newPassword.length < 8) {
      setPwdError(t('auth.mobileResetShortDesc'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError(t('validation.passwordsMismatch'));
      return;
    }

    setPwdError(null);
    setSavingPwd(true);
    try {
      await changePasswordApi(oldPassword, newPassword, confirmPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSheetOpen(false);
      setPwdSuccess(t('profile.passwordUpdatedToast'));
    } catch (err: unknown) {
      const apiErr = err as {
        response?: { data?: { detail?: string; error?: string } };
      };
      setPwdError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('profile.passwordUpdateError')
      );
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      setDeleteError(t('profile.deletePasswordRequired'));
      return;
    }
    if (deleteConfirmation.trim() !== 'DELETE') {
      setDeleteError(t('profile.deleteConfirmRequired'));
      return;
    }

    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await deleteAccountApi({
        password: deletePassword,
        confirmation: deleteConfirmation.trim(),
        reason: deleteReason.trim() || undefined,
      });
      setDeletePassword('');
      setDeleteConfirmation('');
      setDeleteReason('');
      setDeleteSheetOpen(false);
      await clearLocalSession();
      router.replace('/(auth)/welcome');
    } catch (err: unknown) {
      setDeleteError(normalizeApiError(err, t('profile.deleteFailed')));
    } finally {
      setDeletingAccount(false);
    }
  };

  const renderAppearanceSheet = () => {
    const themeOptions: {
      id: ThemeMode;
      label: string;
      description: string;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'system',
        label: t('nav.themeSystem'),
        description: t('profile.themeSystemDesc'),
        icon: <Monitor size={20} color={colors.text.primary} strokeWidth={1.9} />,
      },
      {
        id: 'light',
        label: t('nav.themeLight'),
        description: t('profile.themeLightDesc'),
        icon: <Sun size={20} color={colors.text.primary} strokeWidth={1.9} />,
      },
      {
        id: 'dark',
        label: t('nav.themeDark'),
        description: t('profile.themeDarkDesc'),
        icon: <Moon size={20} color={colors.text.primary} strokeWidth={1.9} />,
      },
    ];

    return (
      <BottomSheet
        visible={appearanceSheetOpen}
        onClose={() => setAppearanceSheetOpen(false)}
        title={t('nav.appearance')}
        subtitle={t('profile.appearanceSubtitle')}
      >
        <View style={styles.appearanceList}>
          {themeOptions.map((opt, idx) => {
            const active = mode === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => {
                  setMode(opt.id);
                  setAppearanceSheetOpen(false);
                }}
                activeOpacity={0.7}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[
                  styles.appearanceOption,
                  idx < themeOptions.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border.subtle,
                  },
                ]}
              >
                <View style={styles.appearanceIcon}>{opt.icon}</View>
                <View style={styles.flexOne}>
                  <AppText variant="body" weight="semibold">
                    {opt.label}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {opt.description}
                  </AppText>
                </View>
                <View
                  style={[
                    styles.radioCircle,
                    {
                      borderColor: active
                        ? colors.brand.primary
                        : colors.border.strong,
                      backgroundColor: active
                        ? colors.brand.primary
                        : 'transparent',
                    },
                  ]}
                >
                  {active ? (
                    <Check
                      size={13}
                      color={colors.text.onPrimary}
                      strokeWidth={3}
                    />
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>
    );
  };

  const renderLanguageSheet = () => (
    <BottomSheet
      visible={languageSheetOpen}
      onClose={() => setLanguageSheetOpen(false)}
      title={t('profile.languagePreference')}
      subtitle={t('profile.languageHelp')}
    >
      <View style={styles.appearanceList}>
        {SUPPORTED_LOCALES.map((opt, idx) => {
          const active = locale === opt.code;
          return (
            <TouchableOpacity
              key={opt.code}
              onPress={() => {
                void setLocale(opt.code);
                setLanguageSheetOpen(false);
              }}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={[
                styles.appearanceOption,
                idx < SUPPORTED_LOCALES.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border.subtle,
                },
              ]}
            >
              <View style={styles.appearanceIcon}>
                <Globe size={20} color={colors.text.primary} strokeWidth={1.9} />
              </View>
              <View style={styles.flexOne}>
                <AppText variant="body" weight="semibold">
                  {opt.nativeLabel}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  {opt.label}
                </AppText>
              </View>
              <View
                style={[
                  styles.radioCircle,
                  {
                    borderColor: active ? colors.brand.primary : colors.border.strong,
                    backgroundColor: active ? colors.brand.primary : 'transparent',
                  },
                ]}
              >
                {active ? (
                  <Check size={13} color={colors.text.onPrimary} strokeWidth={3} />
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </BottomSheet>
  );

  const openAlertPrefsSheet = async () => {
    setAlertPrefsSheetOpen(true);
    if (!alertPrefs) {
      try {
        const prefs = await fetchNotificationPreferences();
        setAlertPrefs(prefs);
      } catch {
        setAlertPrefs({
          followed_farm_updates: true,
          harvest_reminders: true,
          order_updates: true,
          cart_reminders: true,
        });
      }
    }
  };

  const handleToggleAlertPref = async (
    key: 'followed_farm_updates' | 'harvest_reminders' | 'order_updates' | 'cart_reminders'
  ) => {
    if (!alertPrefs) return;
    const next = { ...alertPrefs, [key]: !alertPrefs[key] };
    setAlertPrefs(next);
    try {
      const updated = await updateNotificationPreferences({ [key]: next[key] });
      setAlertPrefs(updated);
    } catch {
      setAlertPrefs(alertPrefs);
    }
  };

  const renderAlertPrefsSheet = () => (
      <BottomSheet
        visible={alertPrefsSheetOpen}
        onClose={() => setAlertPrefsSheetOpen(false)}
        title={t('profile.retentionPrefsTitle')}
        subtitle={t('profile.retentionPrefsSub')}
      >
        <View style={styles.appearanceList}>
          {(
            [
              { key: 'followed_farm_updates', label: t('profile.followedUpdates') },
              { key: 'harvest_reminders', label: t('profile.harvestReminders') },
              { key: 'order_updates', label: t('profile.orderAlerts') },
              { key: 'cart_reminders', label: t('profile.cartReminders') },
            ] as const
        ).map((item, idx) => {
          const enabled = alertPrefs ? Boolean(alertPrefs[item.key]) : true;
          return (
            <TouchableOpacity
              key={item.key}
              onPress={() => void handleToggleAlertPref(item.key)}
              activeOpacity={0.7}
              style={[
                styles.appearanceOption,
                idx < 3 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border.subtle,
                },
              ]}
            >
              <View style={styles.flexOne}>
                <AppText variant="body" weight="semibold">
                  {item.label}
                </AppText>
              </View>
              <AppBadge
                label={enabled ? t('common.on') : t('common.off')}
                variant={enabled ? 'success' : 'neutral'}
                size="xs"
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </BottomSheet>
  );

  const renderSearchHeader = () => (
    <View
      style={[
        styles.searchBarHost,
        {
          backgroundColor: colors.background.surface,
          borderBottomColor: colors.border.subtle,
        },
      ]}
    >
      <View
        style={[
          styles.searchPill,
          {
            backgroundColor: colors.background.container,
            borderRadius: radius.full,
          },
        ]}
      >
        <Search size={17} color={colors.text.muted} strokeWidth={2} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('profile.searchSettingsPlaceholder')}
          placeholderTextColor={colors.text.muted}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={t('profile.searchSettingsAria')}
          style={[
            styles.searchInput,
            {
              color: colors.text.primary,
              fontFamily: typography.family.sans,
            },
          ]}
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={t('common.clearSearchAria')}
          >
            <X size={16} color={colors.text.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  // Guest / Signed-out view styled with Meta Settings & Activity structure
  if (!user) {
    const guestGroups: SettingsMenuGroup[] = [
      {
        id: 'explore',
        title: t('profile.groupExploreFarmket'),
        items: [
          {
            id: 'marketplace',
            label: t('profile.menuMarketplace'),
            subtitle: t('profile.menuMarketplaceGuestSub'),
            keywords: 'shop produce crops buy',
            icon: <Compass size={21} color={colors.text.primary} strokeWidth={1.85} />,
            onPress: () => router.push('/marketplace'),
          },
          {
            id: 'feed',
            label: t('profile.menuFeed'),
            subtitle: t('profile.menuFeedGuestSub'),
            keywords: 'posts stories social growers',
            icon: <Users size={21} color={colors.text.primary} strokeWidth={1.85} />,
            onPress: () => router.push('/feed'),
          },
        ],
      },
      {
        id: 'app',
        title: t('profile.groupAppPrefs'),
        items: [
          {
            id: 'appearance',
            label: t('profile.menuAppearance'),
            subtitle: t('profile.menuAppearanceSub'),
            value: modeLabel,
            keywords: 'theme dark light mode display',
            icon: <ModeIcon size={21} color={colors.text.primary} strokeWidth={1.85} />,
            onPress: () => setAppearanceSheetOpen(true),
          },
          {
            id: 'language',
            label: t('common.language'),
            subtitle: t('profile.languagePreference'),
            value: currentLanguageLabel,
            keywords: 'language english hindi marathi locale bhasha',
            icon: <Globe size={21} color={colors.text.primary} strokeWidth={1.85} />,
            onPress: () => setLanguageSheetOpen(true),
          },
        ],
      },
    ];

    const filteredGuestGroups = filterSettingsGroups(guestGroups, normalizedQuery);

    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader
          title={t('profile.settingsAndActivity')}
          includeSafeTop
          showDivider={false}
          rightActions={<TopBarActions showCart={false} showNotifications={false} />}
        />
        {renderSearchHeader()}

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 96 }}
        >
          {!normalizedQuery ? (
            <View
              style={[
                styles.topSurfaceBlock,
                { backgroundColor: colors.background.surface },
              ]}
            >
              <View
                style={[
                  styles.accountCenterCard,
                  shadows.sm,
                  {
                    backgroundColor: colors.background.elevated,
                    borderColor: colors.border.subtle,
                    borderRadius: radius.xl,
                  },
                ]}
              >
                <View style={styles.centerTopRow}>
                  <View style={styles.centerLockup}>
                    <FarmketLogoIcon size={18} />
                    <AppText variant="bodySmall" weight="bold" color={colors.text.primary}>
                      Farmket
                    </AppText>
                    <AppText variant="bodySmall" weight="medium" color={colors.text.secondary}>
                      {t('profile.accountsCenter')}
                    </AppText>
                  </View>
                </View>

                <View style={styles.guestBody}>
                  <AppText variant="h3" weight="bold">
                    {t('profile.guestJoinTitle')}
                  </AppText>
                  <AppText variant="bodySmall" color={colors.text.secondary}>
                    {t('profile.guestJoinDesc')}
                  </AppText>

                  <View style={styles.guestCtaRow}>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        title={t('nav.signIn')}
                        size="sm"
                        onPress={() => router.push('/(auth)/login')}
                        fullWidth
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <SecondaryButton
                        title={t('auth.createAccountTitle')}
                        size="sm"
                        onPress={() => router.push('/(auth)/register')}
                        fullWidth
                      />
                    </View>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {filteredGuestGroups.length === 0 ? (
            <View style={styles.emptySearchWrap}>
              <EmptyState
                icon={<Search size={30} color={colors.brand.text} />}
                title={t('profile.noMatchingSettingsTitle')}
                description={t('profile.noMatchingSettingsGuestDesc', { query: searchQuery.trim() })}
                actionTitle={t('common.clearSearch')}
                onAction={() => setSearchQuery('')}
              />
            </View>
          ) : (
            filteredGuestGroups.map((group, groupIdx) => (
              <SettingsSection
                key={group.id}
                title={group.title}
                showTopDivider={Boolean(normalizedQuery ? groupIdx > 0 : true)}
              >
                {group.items.map((item, idx) => (
                  <SettingsRow
                    key={item.id}
                    label={item.label}
                    subtitle={item.subtitle}
                    icon={item.icon}
                    value={item.value}
                    onPress={item.onPress}
                    showDivider={idx < group.items.length - 1}
                  />
                ))}
              </SettingsSection>
            ))
          )}
        </ScrollView>

        {renderAppearanceSheet()}
        {renderLanguageSheet()}
      </View>
    );
  }

  const displayName =
    user.full_name ||
    `${user.first_name || ''} ${user.last_name || ''}`.trim() ||
    user.username ||
    t('profile.farmketMember');

  const menuGroups: SettingsMenuGroup[] = [
    {
      id: 'account',
      title: t('profile.groupYourAccount'),
      items: [
        {
          id: 'edit-personal',
          label: t('profile.menuPersonalDetails'),
          subtitle: isFarmer
            ? t('profile.menuPersonalDetailsFarmerSub')
            : t('profile.menuPersonalDetailsBuyerSub'),
          keywords: 'profile edit bio avatar phone address farm',
          icon: <UserCog size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => router.push('/edit-profile?tab=personal'),
        },
        {
          id: 'email-settings',
          label: t('profile.menuEmailSettings'),
          subtitle: user.email,
          value: user.is_verified === true ? t('profile.verifiedLabel') : t('profile.unverifiedLabel'),
          keywords: 'email address update change',
          icon: <Mail size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => router.push('/edit-profile?tab=email'),
        },
        {
          id: 'password-security',
          label: t('profile.menuPasswordSecurity'),
          subtitle: t('profile.menuPasswordSecuritySub'),
          keywords: 'password security login credentials',
          icon: <KeyRound size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => {
            setPwdError(null);
            setPasswordSheetOpen(true);
          },
        },
        ...(user.is_verified !== true
          ? [
              {
                id: 'verify-email',
                label: t('profile.menuVerifyEmail'),
                subtitle: t('profile.menuVerifyEmailSub'),
                keywords: 'verify email confirmation code',
                icon: (
                  <MailCheck
                    size={21}
                    color={colors.status.warningText}
                    strokeWidth={1.9}
                  />
                ),
                badge: <AppBadge label={t('common.actionNeeded')} variant="warning" size="xs" />,
                onPress: () =>
                  router.push(
                    `/(auth)/verify-email?email=${encodeURIComponent(user.email)}`
                  ),
              } satisfies SettingsMenuItem,
            ]
          : []),
      ],
    },
    isFarmer
      ? {
          id: 'workspace',
          title: t('profile.groupFarmerTools'),
          items: [
            {
              id: 'crops',
              label: t('profile.menuCropTracker'),
              subtitle: t('profile.menuCropTrackerSub'),
              keywords: 'crops sowing harvest tracker growth',
              icon: <Sprout size={21} color={colors.text.primary} strokeWidth={1.85} />,
              onPress: () => router.push('/farmer/crops'),
            },
            {
              id: 'prebookings',
              label: t('profile.menuPrebookingsFarmer'),
              subtitle: t('profile.menuPrebookingsFarmerSub'),
              keywords: 'prebook reservations upcoming harvest',
              icon: (
                <CalendarClock
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/prebookings'),
            },
            {
              id: 'analytics',
              label: t('profile.menuFarmerAnalytics'),
              subtitle: t('profile.menuFarmerAnalyticsSub'),
              keywords: 'analytics charts revenue sales insights',
              icon: (
                <BarChart3 size={21} color={colors.text.primary} strokeWidth={1.85} />
              ),
              onPress: () => router.push('/farmer/analytics'),
            },
            {
              id: 'payouts',
              label: t('profile.menuFarmerPayouts'),
              subtitle: t('profile.menuFarmerPayoutsSub'),
              keywords: 'payouts earnings settlement cod balance',
              icon: (
                <Wallet size={21} color={colors.text.primary} strokeWidth={1.85} />
              ),
              onPress: () => router.push('/farmer/payouts'),
            },
            {
              id: 'posts',
              label: t('profile.menuFarmPostsStudio'),
              subtitle: t('profile.menuFarmPostsStudioSub'),
              keywords: 'posts studio feed stories publish',
              icon: (
                <Newspaper size={21} color={colors.text.primary} strokeWidth={1.85} />
              ),
              onPress: () => router.push('/farmer/posts'),
            },
            {
              id: 'storefront',
              label: t('profile.menuStorefront'),
              subtitle: t('profile.menuStorefrontSub'),
              keywords: 'storefront public profile shop',
              icon: <Store size={21} color={colors.text.primary} strokeWidth={1.85} />,
              onPress: () => router.push(`/farmer/${user.id}`),
            },
          ],
        }
      : {
          id: 'activity',
          title: t('profile.groupBuyerActivity'),
          items: [
            {
              id: 'cart',
              label: t('profile.menuCart'),
              subtitle: t('profile.menuCartSub'),
              value: itemCount > 0 ? plural('common.itemCount', itemCount) : undefined,
              keywords: 'basket cart checkout bag',
              icon: (
                <ShoppingBag
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/cart'),
            },
            {
              id: 'saved',
              label: t('profile.menuSaved'),
              subtitle: t('profile.menuSavedSub'),
              keywords: 'saved bookmarks favorites farms produce',
              icon: (
                <Bookmark
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/saved' as Href),
            },
            {
              id: 'orders',
              label: t('profile.menuOrders'),
              subtitle: t('profile.menuOrdersSub'),
              value:
                stats?.total_orders !== undefined && stats.total_orders > 0
                  ? String(stats.total_orders)
                  : undefined,
              keywords: 'orders deliveries receipts tracking',
              icon: (
                <ClipboardList
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/(tabs)/orders'),
            },
            {
              id: 'prebookings',
              label: t('profile.menuPrebookingsBuyer'),
              subtitle: t('profile.menuPrebookingsBuyerSub'),
              keywords: 'prebook reservations upcoming harvest',
              icon: (
                <CalendarClock
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/prebookings'),
            },
            {
              id: 'buyer-analytics',
              label: t('profile.menuBuyerAnalytics'),
              subtitle: t('profile.menuBuyerAnalyticsSub'),
              keywords: 'analytics charts spend orders insights',
              icon: (
                <BarChart3
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/buyer-analytics' as Href),
            },
            {
              id: 'messages',
              label: t('profile.menuMessages'),
              subtitle: t('profile.menuMessagesSub'),
              keywords: 'chat messages inbox farmers',
              icon: (
                <MessageSquare
                  size={21}
                  color={colors.text.primary}
                  strokeWidth={1.85}
                />
              ),
              onPress: () => router.push('/(tabs)/chat'),
            },
          ],
        },
    {
      id: 'discover',
      title: t('profile.groupExploreCommunity'),
      items: [
        {
          id: 'feed',
          label: t('profile.menuFeed'),
          subtitle: isFarmer
            ? t('profile.menuFeedFarmerSub')
            : t('profile.menuFeedBuyerSub'),
          keywords: 'community feed social updates posts',
          icon: <Users size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => router.push('/feed'),
        },
        {
          id: 'marketplace',
          label: t('profile.menuMarketplace'),
          subtitle: t('profile.menuMarketplaceSub'),
          keywords: 'marketplace shop produce browse',
          icon: <Compass size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => router.push('/marketplace'),
        },
      ],
    },
    {
      id: 'app',
      title: t('profile.groupAppAndPrefs'),
      items: [
        {
          id: 'appearance',
          label: t('profile.menuAppearance'),
          subtitle: t('profile.menuAppearanceSub'),
          value: modeLabel,
          keywords: 'theme dark light system mode appearance',
          icon: <ModeIcon size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => setAppearanceSheetOpen(true),
        },
        {
          id: 'language',
          label: t('common.language'),
          subtitle: t('profile.languagePreference'),
          value: currentLanguageLabel,
          keywords: 'language english hindi marathi locale bhasha',
          icon: <Globe size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => setLanguageSheetOpen(true),
        },
        {
          id: 'notifications',
          label: t('profile.menuNotifications'),
          subtitle: t('profile.menuNotificationsSub'),
          value:
            unreadNotificationsCount > 0
              ? t('profile.menuNotificationsUnread', { count: unreadNotificationsCount })
              : undefined,
          keywords: 'notifications alerts updates bell',
          icon: <Bell size={21} color={colors.text.primary} strokeWidth={1.85} />,
          onPress: () => setNotificationsOpen(true),
        },
        {
          id: 'alert-preferences',
          label: t('profile.menuAlertPrefs'),
          subtitle: t('profile.menuAlertPrefsSub'),
          keywords: 'alerts followed farm preferences reminders opt in',
          icon: <Bell size={21} color={colors.brand.text} strokeWidth={1.85} />,
          onPress: () => void openAlertPrefsSheet(),
        },
      ],
    },
    {
      id: 'login',
      title: t('profile.groupLogin'),
      items: [
        {
          id: 'sign-out',
          label: `${t('profile.menuSignOut')} ${user.username ? `@${user.username}` : ''}`.trim(),
          keywords: 'logout sign out account',
          icon: <LogOut size={20} color={colors.brand.text} strokeWidth={2} />,
          tone: 'brand',
          showChevron: false,
          onPress: () => setConfirmLogout(true),
        },
        {
          id: 'sign-out-all',
          label: t('profile.menuSignOutAll'),
          keywords: 'logout all sessions devices security',
          icon: (
            <ShieldAlert
              size={20}
              color={colors.status.dangerText}
              strokeWidth={2}
            />
          ),
          tone: 'danger',
          showChevron: false,
          onPress: () => setConfirmLogoutAll(true),
        },
        {
          id: 'delete-account',
          label: t('profile.menuDeleteAccount'),
          subtitle: t('profile.menuDeleteAccountSub'),
          keywords: 'delete close deactivate account permanently privacy',
          icon: (
            <Trash2
              size={20}
              color={colors.status.dangerText}
              strokeWidth={2}
            />
          ),
          tone: 'danger',
          showChevron: false,
          onPress: () => {
            setDeletePassword('');
            setDeleteConfirmation('');
            setDeleteReason('');
            setDeleteError(null);
            setDeleteSheetOpen(true);
          },
        },
      ],
    },
  ];

  const filteredGroups = filterSettingsGroups(menuGroups, normalizedQuery);

  const showAccountCenterCard =
    !normalizedQuery ||
    `${displayName} ${user.username} ${user.email} account center edit profile storefront`
      .toLowerCase()
      .includes(normalizedQuery);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={t('profile.settingsAndActivity')}
        includeSafeTop
        showDivider={false}
        rightActions={<TopBarActions showCart={!isFarmer} showNotifications />}
      />

      {renderSearchHeader()}

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 96 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brand.primary}
          />
        }
      >
        {pwdSuccess ? (
          <View
            style={[
              styles.topAlertWrap,
              { backgroundColor: colors.background.surface },
            ]}
          >
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: colors.brand.soft,
                  borderColor: colors.brand.primary,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText variant="bodySmall" color={colors.brand.text} weight="semibold">
                {pwdSuccess}
              </AppText>
            </View>
          </View>
        ) : null}

        {user.is_verified !== true ? (
          <View
            style={[
              styles.topAlertWrap,
              { backgroundColor: colors.background.surface },
            ]}
          >
            <TouchableOpacity
              onPress={() =>
                router.push(
                  `/(auth)/verify-email?email=${encodeURIComponent(user.email)}`
                )
              }
              activeOpacity={0.85}
              style={[
                styles.verifyBanner,
                {
                  backgroundColor: colors.status.warningMuted,
                  borderColor: colors.status.warning,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <AlertTriangle size={20} color={colors.status.warningText} />
              <View style={styles.flexOne}>
                <AppText
                  variant="bodySmall"
                  weight="bold"
                  color={colors.status.warningText}
                >
                  {t('profile.verifyBannerTitle')}
                </AppText>
                <AppText variant="caption" color={colors.status.warningText}>
                  {t('profile.verifyBannerDesc', { email: user.email })}
                </AppText>
              </View>
              <ChevronRight size={18} color={colors.status.warningText} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Meta Accounts Center-style Identity Card (Buyers) */}
        {!isFarmer && showAccountCenterCard ? (
          <View
            style={[
              styles.topSurfaceBlock,
              { backgroundColor: colors.background.surface },
            ]}
          >
            <View
              style={[
                styles.accountCenterCard,
                shadows.sm,
                {
                  backgroundColor: colors.background.elevated,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.xl,
                },
              ]}
            >
              {/* Meta-style Brand Lockup Row */}
              <View style={styles.centerTopRow}>
                <View style={styles.centerLockup}>
                  <FarmketLogoIcon size={18} />
                  <AppText variant="bodySmall" weight="bold" color={colors.text.primary}>
                    Farmket
                  </AppText>
                  <AppText variant="bodySmall" weight="medium" color={colors.text.secondary}>
                    {t('profile.accountsCenter')}
                  </AppText>
                </View>

                <AppBadge label={t('roles.buyer')} variant="info" size="xs" />
              </View>

              {/* Tappable Profile Row */}
              <TouchableOpacity
                onPress={() => router.push('/edit-profile')}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={t('profile.editProfileAria')}
                style={styles.identityRow}
              >
                <View
                  style={[
                    styles.avatarRing,
                    {
                      borderColor:
                        user.is_verified === true
                          ? colors.brand.primary
                          : colors.status.warning,
                    },
                  ]}
                >
                  <Avatar
                    src={user.profile_picture}
                    name={displayName}
                    size={52}
                    badge={
                      user.is_verified === true ? (
                        <View
                          style={[
                            styles.verifiedDot,
                            {
                              backgroundColor: colors.brand.primary,
                              borderColor: colors.background.elevated,
                            },
                          ]}
                        >
                          <BadgeCheck
                            size={12}
                            color={colors.text.onPrimary}
                            strokeWidth={2.4}
                          />
                        </View>
                      ) : undefined
                    }
                  />
                </View>
                <View style={styles.identityMeta}>
                  <AppText variant="h3" weight="bold" numberOfLines={1}>
                    {displayName}
                  </AppText>
                  <AppText
                    variant="bodySmall"
                    color={colors.text.secondary}
                    numberOfLines={1}
                  >
                    {user.email}
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.text.muted} />
              </TouchableOpacity>

              {/* Unboxed Hairline KPI Strip */}
              {stats ? (
                <View
                  style={[
                    styles.statsRow,
                    { borderTopColor: colors.border.subtle },
                  ]}
                >
                  <View style={styles.statCell}>
                    <AppText
                      variant="h3"
                      weight="bold"
                      color={colors.brand.text}
                      tabularNums
                    >
                      {stats.total_orders ?? 0}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {t('profile.statOrders')}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.statSep,
                      { backgroundColor: colors.border.subtle },
                    ]}
                  />
                  <View style={styles.statCell}>
                    <AppText
                      variant="h3"
                      weight="bold"
                      color={colors.status.warningText}
                      tabularNums
                    >
                      {stats.pending_orders ?? 0}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {t('profile.statPending')}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.statSep,
                      { backgroundColor: colors.border.subtle },
                    ]}
                  />
                  <View style={styles.statCell}>
                    <AppText variant="h3" weight="bold" tabularNums>
                      {itemCount}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {t('profile.statInBasket')}
                    </AppText>
                  </View>
                </View>
              ) : null}

              {/* Split Hairline Footer Actions */}
              <View
                style={[
                  styles.cardFooterBar,
                  { borderTopColor: colors.border.subtle },
                ]}
              >
                <TouchableOpacity
                  onPress={() => router.push('/edit-profile')}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  style={styles.cardFooterAction}
                >
                  <Edit3 size={15} color={colors.brand.text} strokeWidth={2.1} />
                  <AppText variant="bodySmall" weight="semibold" color={colors.brand.text}>
                    {t('profile.editProfileAction')}
                  </AppText>
                </TouchableOpacity>

                <View
                  style={[
                    styles.cardFooterDivider,
                    { backgroundColor: colors.border.subtle },
                  ]}
                />

                <TouchableOpacity
                  onPress={() => router.push('/cart')}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  style={styles.cardFooterAction}
                >
                  <ShoppingBag size={15} color={colors.text.primary} strokeWidth={2} />
                  <AppText variant="bodySmall" weight="semibold" color={colors.text.primary}>
                    {t('profile.openBasketAction')}
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        {/* Grouped Settings & Activity Sections */}
        {filteredGroups.length === 0 && (isFarmer || !showAccountCenterCard) ? (
          <View style={styles.emptySearchWrap}>
            <EmptyState
              icon={<Search size={30} color={colors.brand.text} />}
              title={t('profile.noMatchingSettingsTitle')}
              description={t('profile.noMatchingSettingsDesc', { query: searchQuery.trim() })}
              actionTitle={t('common.clearSearch')}
              onAction={() => setSearchQuery('')}
            />
          </View>
        ) : (
          filteredGroups.map((group, groupIdx) => (
            <SettingsSection
              key={group.id}
              title={group.title}
              showTopDivider={(!isFarmer && showAccountCenterCard) || groupIdx > 0}
            >
              {group.items.map((item, idx) => (
                <SettingsRow
                  key={item.id}
                  label={item.label}
                  subtitle={item.subtitle}
                  icon={item.icon}
                  value={item.value}
                  badge={item.badge}
                  tone={item.tone}
                  showChevron={item.showChevron}
                  onPress={item.onPress}
                  showDivider={idx < group.items.length - 1}
                />
              ))}
            </SettingsSection>
          ))
        )}

        {/* Meta-style subtle brand footer */}
        <View style={styles.footerMeta}>
          <FarmketLogoIcon size={16} />
          <AppText variant="caption" color={colors.text.muted} weight="medium">
            {t('profile.farmketMobileFooter')}
          </AppText>
        </View>
      </ScrollView>

      {renderAppearanceSheet()}
      {renderLanguageSheet()}
      {renderAlertPrefsSheet()}

      <NotificationsModal
        visible={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
      />

      {/* Change Password Sheet */}
      <BottomSheet
        visible={passwordSheetOpen}
        onClose={() => setPasswordSheetOpen(false)}
        title={t('profile.changePasswordSheetTitle')}
        subtitle={t('profile.changePasswordSheetSub')}
        headerLeft={
          <View
            style={[
              styles.sheetHeaderBadge,
              { backgroundColor: colors.semantic.primaryContainer },
            ]}
          >
            <KeyRound size={18} color={colors.brand.text} strokeWidth={2.1} />
          </View>
        }
        footer={
          <PrimaryButton
            title={t('profile.updatePasswordBtn')}
            loading={savingPwd}
            onPress={handlePasswordSubmit}
            fullWidth
            size="lg"
          />
        }
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          contentContainerStyle={styles.sheetForm}
        >
          {pwdError ? (
            <View
              style={[
                styles.sheetErrorBanner,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderColor: colors.status.danger,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AlertTriangle size={16} color={colors.status.dangerText} />
              <AppText
                variant="bodySmall"
                color={colors.status.dangerText}
                style={styles.flexOne}
              >
                {pwdError}
              </AppText>
            </View>
          ) : null}

          <AppInput
            label={t('profile.currentPasswordLowerLabel')}
            value={oldPassword}
            onChangeText={setOldPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            leftIcon={<KeyRound size={17} color={colors.text.muted} />}
            placeholder={t('profile.currentPasswordPlaceholder')}
            containerStyle={styles.sheetInputGap}
          />
          <AppInput
            label={t('profile.newPasswordLowerLabel')}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            leftIcon={<Lock size={17} color={colors.text.muted} />}
            placeholder={t('profile.atLeast8Placeholder')}
            containerStyle={styles.sheetInputGap}
          />
          <AppInput
            label={t('profile.confirmNewPasswordLowerLabel')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            leftIcon={<ShieldCheck size={17} color={colors.text.muted} />}
            placeholder={t('profile.reenterNewPasswordShort')}
            error={
              confirmPassword.length > 0 && confirmPassword !== newPassword
                ? t('validation.passwordsMismatch')
                : undefined
            }
            containerStyle={styles.sheetLastInputGap}
          />

          <View style={styles.pwdRuleRow}>
            {[
              {
                label: t('profile.rule8Chars'),
                met: newPassword.length >= 8,
              },
              {
                label: t('profile.ruleMatch'),
                met:
                  newPassword.length > 0 &&
                  confirmPassword.length > 0 &&
                  newPassword === confirmPassword,
              },
            ].map((rule) => (
              <View
                key={rule.label}
                style={[
                  styles.pwdRuleChip,
                  {
                    borderRadius: radius.full,
                    backgroundColor: rule.met
                      ? colors.semantic.primaryContainer
                      : colors.background.container,
                    borderColor: rule.met
                      ? colors.brand.primary
                      : colors.border.subtle,
                  },
                ]}
              >
                <Check
                  size={12}
                  color={rule.met ? colors.brand.text : colors.text.muted}
                  strokeWidth={2.5}
                />
                <AppText
                  variant="caption"
                  weight="semibold"
                  color={rule.met ? colors.brand.text : colors.text.muted}
                >
                  {rule.label}
                </AppText>
              </View>
            ))}
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmationDialog
        visible={confirmLogout}
        title={t('profile.signOutDialogTitle')}
        description={t('profile.signOutDialogDesc')}
        confirmLabel={t('profile.signOutBtn')}
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />

      <ConfirmationDialog
        visible={confirmLogoutAll}
        title={t('profile.signOutAllDialogTitle')}
        description={t('profile.signOutAllDialogDesc')}
        confirmLabel={t('profile.signOutAllBtn')}
        destructive
        loading={loggingOut}
        onConfirm={handleLogoutAll}
        onCancel={() => setConfirmLogoutAll(false)}
      />

      {/* Delete Account Sheet */}
      <BottomSheet
        visible={deleteSheetOpen}
        onClose={() => {
          if (!deletingAccount) setDeleteSheetOpen(false);
        }}
        title={t('profile.deleteSheetMobileTitle')}
        subtitle={t('profile.deleteSheetMobileSub')}
        headerLeft={
          <View
            style={[
              styles.sheetHeaderBadge,
              { backgroundColor: colors.status.dangerMuted },
            ]}
          >
            <Trash2 size={18} color={colors.status.dangerText} strokeWidth={2.1} />
          </View>
        }
        footer={
          <AppButton
            title={t('profile.permanentlyDeleteAccountBtn')}
            variant="danger"
            loading={deletingAccount}
            disabled={deletingAccount}
            onPress={handleDeleteAccount}
            fullWidth
            size="lg"
            shape="pill"
          />
        }
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          contentContainerStyle={styles.sheetForm}
        >
          <AppText
            variant="caption"
            color={colors.text.secondary}
            style={{ marginBottom: 14, lineHeight: 18 }}
          >
            {t('profile.deleteSheetMobileNote')}
          </AppText>

          {deleteError ? (
            <View
              style={[
                styles.sheetErrorBanner,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderColor: colors.status.danger,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AlertTriangle size={16} color={colors.status.dangerText} />
              <AppText
                variant="bodySmall"
                color={colors.status.dangerText}
                style={styles.flexOne}
              >
                {deleteError}
              </AppText>
            </View>
          ) : null}

          <AppInput
            label={t('profile.currentPasswordLowerLabel')}
            value={deletePassword}
            onChangeText={setDeletePassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            leftIcon={<KeyRound size={17} color={colors.text.muted} />}
            placeholder={t('profile.enterCurrentPasswordPlaceholder')}
            containerStyle={styles.sheetInputGap}
          />
          <AppInput
            label={t('profile.typeDeleteLabel')}
            value={deleteConfirmation}
            onChangeText={setDeleteConfirmation}
            autoCapitalize="characters"
            autoCorrect={false}
            leftIcon={<ShieldAlert size={17} color={colors.text.muted} />}
            placeholder={t('common.deleteKeyword')}
            containerStyle={styles.sheetInputGap}
          />
          <AppInput
            label={t('profile.reasonOptionalLabel')}
            value={deleteReason}
            onChangeText={setDeleteReason}
            placeholder={t('profile.reasonMobilePlaceholder')}
            containerStyle={styles.sheetLastInputGap}
          />
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchBarHost: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  topAlertWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  topSurfaceBlock: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  accountCenterCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  centerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 8,
  },
  centerLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
    gap: 12,
  },
  avatarRing: {
    padding: 2,
    borderRadius: 30,
    borderWidth: 2,
  },
  verifiedDot: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
    paddingHorizontal: 4,
  },
  statSep: {
    width: StyleSheet.hairlineWidth,
    height: 22,
  },
  cardFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 46,
  },
  cardFooterAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
  },
  cardFooterDivider: {
    width: StyleSheet.hairlineWidth,
    height: '100%',
  },
  guestBody: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 16,
    gap: 6,
  },
  guestCtaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  noticeBanner: {
    padding: 12,
    borderWidth: 1,
  },
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  emptySearchWrap: {
    padding: 24,
  },
  footerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 20,
  },
  appearanceList: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  appearanceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    minHeight: 60,
  },
  appearanceIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  sheetHeaderBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetForm: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
  },
  sheetErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  sheetInputGap: {
    marginBottom: 14,
  },
  sheetLastInputGap: {
    marginBottom: 12,
  },
  pwdRuleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pwdRuleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
});
