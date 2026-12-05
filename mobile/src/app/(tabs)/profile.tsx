import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  ChevronRight,
  Edit3,
  KeyRound,
  LogOut,
  MailCheck,
  Monitor,
  Moon,
  Newspaper,
  ShoppingBag,
  Sprout,
  Store,
  Sun,
  User as UserIcon,
} from 'lucide-react-native';
import { changePasswordApi, getDashboardStatsApi } from '../../api/auth';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency } from '../../utils/format';

interface MenuShortcut {
  id: string;
  label: string;
  subtitle: string;
  route: string;
  icon: React.ReactNode;
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, mode, setMode } = useTheme();
  const { user, logout, logoutAll, refreshProfile } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const isFarmer = user?.user_type === 'farmer';

  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ['dashboard-stats', user?.id],
    queryFn: getDashboardStatsApi,
    enabled: Boolean(user),
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshProfile(), refetchStats()]);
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
      setPwdError('All password fields are required.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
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
      setPwdSuccess('Password updated cleanly.');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setPwdError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          'Current password was incorrect or could not be updated.'
      );
    } finally {
      setSavingPwd(false);
    }
  };

  const renderThemeSelector = () => (
    <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
      <AppText variant="h3" weight="bold">
        Appearance
      </AppText>
      <AppText variant="caption" color={colors.text.secondary}>
        Sync seamlessly with Farmket web Light & Dark palettes
      </AppText>

      <View style={styles.themeRow}>
        {(
          [
            { id: 'system', label: 'System', icon: <Monitor size={16} color={mode === 'system' ? colors.text.onPrimary : colors.text.secondary} /> },
            { id: 'light', label: 'Light', icon: <Sun size={16} color={mode === 'light' ? colors.text.onPrimary : colors.text.secondary} /> },
            { id: 'dark', label: 'Dark', icon: <Moon size={16} color={mode === 'dark' ? colors.text.onPrimary : colors.text.secondary} /> },
          ] as const
        ).map((item) => {
          const active = mode === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => setMode(item.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.themeChip,
                {
                  borderRadius: radius.lg,
                  backgroundColor: active
                    ? colors.brand.primary
                    : colors.background.container,
                  borderColor: active
                    ? colors.brand.primary
                    : colors.border.subtle,
                },
              ]}
            >
              {item.icon}
              <AppText
                variant="label"
                weight="bold"
                color={active ? colors.text.onPrimary : colors.text.secondary}
              >
                {item.label}
              </AppText>
            </TouchableOpacity>
          );
        })}
      </View>
    </AppCard>
  );

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Profile" includeSafeTop rightActions={<TopBarActions showCart={false} />} />
        <ScrollView contentContainerStyle={styles.guestContent}>
          <EmptyState
            icon={<UserIcon size={36} color={colors.brand.text} />}
            title="Join the Farmket Community"
            description="Sign in as a Buyer or Farmer to manage orders, track live crops, and chat directly."
            actionTitle="Sign In"
            onAction={() => router.push('/(auth)/login')}
            secondaryActionTitle="Create Account"
            onSecondaryAction={() => router.push('/(auth)/register')}
          />
          {renderThemeSelector()}
        </ScrollView>
      </View>
    );
  }

  const displayName =
    user.full_name ||
    `${user.first_name || ''} ${user.last_name || ''}`.trim() ||
    user.username ||
    'Farmket Member';

  const farmerShortcuts: MenuShortcut[] = [
    {
      id: 'crops',
      label: 'Crop Lifecycle Tracker',
      subtitle: 'Update sowing stages & approve crop reservations',
      route: '/farmer/crops',
      icon: <Sprout size={19} color={colors.brand.text} />,
    },
    {
      id: 'prebookings',
      label: 'Harvest Pre-Bookings',
      subtitle: 'Manage buyer pre-booking requests',
      route: '/prebookings',
      icon: <CalendarClock size={19} color={colors.brand.text} />,
    },
    {
      id: 'analytics',
      label: 'Sales & Revenue Analytics',
      subtitle: 'Monthly revenue trends & top-viewed produce',
      route: '/farmer/analytics',
      icon: <BarChart3 size={19} color={colors.brand.text} />,
    },
    {
      id: 'posts',
      label: 'My Farm Posts Studio',
      subtitle: 'Share field updates, drafts & stories',
      route: '/farmer/posts',
      icon: <Newspaper size={19} color={colors.brand.text} />,
    },
    {
      id: 'feed',
      label: 'Farm Community Feed',
      subtitle: 'Explore posts across verified growers',
      route: '/feed',
      icon: <Store size={19} color={colors.brand.text} />,
    },
    {
      id: 'storefront',
      label: 'Public Farm Storefront',
      subtitle: 'Preview how buyers see your farm profile',
      route: `/farmer/${user.id}`,
      icon: <UserIcon size={19} color={colors.brand.text} />,
    },
  ];

  const buyerShortcuts: MenuShortcut[] = [
    {
      id: 'cart',
      label: 'My Farm Basket',
      subtitle: 'Review ready harvests and checkout',
      route: '/cart',
      icon: <ShoppingBag size={19} color={colors.brand.text} />,
    },
    {
      id: 'prebookings',
      label: 'My Crop Pre-Bookings',
      subtitle: 'Track reserved upcoming harvests',
      route: '/prebookings',
      icon: <CalendarClock size={19} color={colors.brand.text} />,
    },
    {
      id: 'feed',
      label: 'Farm Community Feed',
      subtitle: 'Follow harvest updates from local growers',
      route: '/feed',
      icon: <Newspaper size={19} color={colors.brand.text} />,
    },
    {
      id: 'marketplace',
      label: 'Browse Marketplace',
      subtitle: 'Filter organic produce & harvest deals',
      route: '/marketplace',
      icon: <Store size={19} color={colors.brand.text} />,
    },
  ];

  const shortcuts = isFarmer ? farmerShortcuts : buyerShortcuts;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="Profile"
        subtitle={isFarmer ? 'Farmer Account' : 'Buyer Account'}
        includeSafeTop
        rightActions={<TopBarActions showCart={!isFarmer} showNotifications />}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 90 },
        ]}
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
        ) : null}

        {user.is_verified === false ? (
          <TouchableOpacity
            onPress={() =>
              router.push(`/(auth)/verify-email?email=${encodeURIComponent(user.email)}`)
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
              <AppText variant="bodySmall" weight="bold" color={colors.status.warningText}>
                Verify your email address
              </AppText>
              <AppText variant="caption" color={colors.status.warningText}>
                Tap here to verify {user.email} and unlock full Farmket alerts.
              </AppText>
            </View>
            <ChevronRight size={18} color={colors.status.warningText} />
          </TouchableOpacity>
        ) : null}

        {/* Identity Hero Card */}
        <AppCard variant="elevated" padding="lg" style={styles.heroCard}>
          <View style={styles.identityRow}>
            <Avatar src={user.profile_picture} name={displayName} size={66} />
            <View style={styles.identityMeta}>
              <AppText variant="h2" weight="bold" numberOfLines={1}>
                {displayName}
              </AppText>
              <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                {user.email}
              </AppText>
              <View style={styles.badgesLine}>
                <AppBadge
                  label={isFarmer ? 'Farmer Grower' : 'Buyer'}
                  variant={isFarmer ? 'brand' : 'info'}
                  size="xs"
                />
                <AppBadge
                  label={user.is_verified !== false ? 'Verified' : 'Unverified'}
                  variant={user.is_verified !== false ? 'success' : 'warning'}
                  size="xs"
                />
              </View>
            </View>
          </View>

          {stats ? (
            <View
              style={[
                styles.statsRow,
                {
                  backgroundColor: colors.background.container,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <View style={styles.statCell}>
                <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                  {stats.total_orders ?? 0}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  Orders
                </AppText>
              </View>
              <View style={[styles.statSep, { backgroundColor: colors.border.subtle }]} />
              <View style={styles.statCell}>
                <AppText variant="h3" weight="bold" color={colors.status.warningText} tabularNums>
                  {stats.pending_orders ?? 0}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  Pending
                </AppText>
              </View>
              {isFarmer ? (
                <>
                  <View style={[styles.statSep, { backgroundColor: colors.border.subtle }]} />
                  <View style={styles.statCell}>
                    <AppText variant="h3" weight="bold" tabularNums numberOfLines={1}>
                      {stats.total_revenue !== undefined
                        ? formatCurrency(stats.total_revenue)
                        : stats.total_products ?? 0}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {stats.total_revenue !== undefined ? 'Revenue' : 'Products'}
                    </AppText>
                  </View>
                </>
              ) : null}
            </View>
          ) : null}

          <PrimaryButton
            title={isFarmer ? 'Edit Profile & Farm Details' : 'Edit Profile & Delivery Info'}
            leftIcon={<Edit3 size={16} color={colors.text.onPrimary} />}
            onPress={() => router.push('/edit-profile')}
            fullWidth
          />
        </AppCard>

        {/* Role Workspace Shortcuts */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <AppText variant="h3" weight="bold">
            {isFarmer ? 'Farmer Tools & Community' : 'Shopping & Community'}
          </AppText>

          <View style={styles.menuList}>
            {shortcuts.map((item, idx) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => router.push(item.route as never)}
                style={[
                  styles.menuRow,
                  idx < shortcuts.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border.subtle,
                  },
                ]}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    { backgroundColor: colors.brand.soft, borderRadius: radius.md },
                  ]}
                >
                  {item.icon}
                </View>
                <View style={styles.flexOne}>
                  <AppText variant="body" weight="semibold">
                    {item.label}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {item.subtitle}
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.text.muted} />
              </TouchableOpacity>
            ))}
          </View>
        </AppCard>

        {renderThemeSelector()}

        {/* Account & Security */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <AppText variant="h3" weight="bold">
            Account & Security
          </AppText>

          <TouchableOpacity
            onPress={() => {
              setPwdError(null);
              setPasswordSheetOpen(true);
            }}
            style={[
              styles.menuRow,
              {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.border.subtle,
              },
            ]}
          >
            <View
              style={[
                styles.menuIconBox,
                { backgroundColor: colors.background.container, borderRadius: radius.md },
              ]}
            >
              <KeyRound size={18} color={colors.brand.text} />
            </View>
            <View style={styles.flexOne}>
              <AppText variant="body" weight="semibold">
                Change Password
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                Update your account credentials
              </AppText>
            </View>
            <ChevronRight size={18} color={colors.text.muted} />
          </TouchableOpacity>

          {user.is_verified === false ? (
            <TouchableOpacity
              onPress={() =>
                router.push(`/(auth)/verify-email?email=${encodeURIComponent(user.email)}`)
              }
              style={[
                styles.menuRow,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border.subtle,
                },
              ]}
            >
              <View
                style={[
                  styles.menuIconBox,
                  { backgroundColor: colors.status.warningMuted, borderRadius: radius.md },
                ]}
              >
                <MailCheck size={18} color={colors.status.warningText} />
              </View>
              <View style={styles.flexOne}>
                <AppText variant="body" weight="semibold">
                  Verify Email
                </AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  Resend verification email
                </AppText>
              </View>
              <ChevronRight size={18} color={colors.text.muted} />
            </TouchableOpacity>
          ) : null}

          <View style={styles.logoutActions}>
            <SecondaryButton
              title="Sign Out"
              leftIcon={<LogOut size={16} color={colors.brand.text} />}
              onPress={() => setConfirmLogout(true)}
              fullWidth
            />

            <TouchableOpacity
              onPress={() => setConfirmLogoutAll(true)}
              style={styles.logoutAllBtn}
              accessibilityRole="button"
            >
              <AppText variant="label" color={colors.status.danger} weight="semibold">
                Sign out from all devices
              </AppText>
            </TouchableOpacity>
          </View>
        </AppCard>
      </ScrollView>

      {/* Change Password Sheet */}
      <BottomSheet
        visible={passwordSheetOpen}
        onClose={() => setPasswordSheetOpen(false)}
        title="Change Password"
        subtitle="Use at least 8 characters with letters and numbers"
      >
        <View style={styles.sheetForm}>
          {pwdError ? (
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderColor: colors.status.danger,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText variant="bodySmall" color={colors.status.dangerText}>
                {pwdError}
              </AppText>
            </View>
          ) : null}

          <AppInput
            label="Current Password"
            value={oldPassword}
            onChangeText={setOldPassword}
            secureTextEntry
            placeholder="Enter current password"
          />
          <AppInput
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Enter new password"
          />
          <AppInput
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            placeholder="Repeat new password"
          />
          <PrimaryButton
            title="Update Password"
            loading={savingPwd}
            onPress={handlePasswordSubmit}
            fullWidth
          />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={confirmLogout}
        title="Sign out of Farmket?"
        description="You can sign back in anytime using your Farmket account."
        confirmLabel="Sign Out"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />

      <ConfirmationDialog
        visible={confirmLogoutAll}
        title="Sign out everywhere?"
        description="All active Farmket sessions across phones and web browsers will be signed out."
        confirmLabel="Sign Out All"
        destructive
        loading={loggingOut}
        onConfirm={handleLogoutAll}
        onCancel={() => setConfirmLogoutAll(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  guestContent: {
    padding: 16,
    gap: 16,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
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
  heroCard: {
    gap: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  identityMeta: {
    flex: 1,
    gap: 3,
  },
  badgesLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  statSep: {
    width: 1,
    height: 26,
  },
  sectionCard: {
    gap: 10,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    minHeight: 44,
  },
  menuList: {
    gap: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 56,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  logoutActions: {
    gap: 10,
    marginTop: 6,
  },
  logoutAllBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetForm: {
    gap: 12,
    paddingBottom: 18,
  },
});
