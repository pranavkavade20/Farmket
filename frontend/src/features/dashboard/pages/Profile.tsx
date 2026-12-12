import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  type AppIconName,
  Button,
  PageHeader,
  PageSkeleton,
  RoleBadge,
  WorkspacePage,
} from '@/components/ui';
import { authService, useAuth } from '@/features/auth';
import { farmerService, type FarmerProfileData } from '@/features/farmer/services/farmerService';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { useI18n } from '@/i18n/I18nContext';
import api from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { getFadeUpMotion } from '@/styles/motion';
import { extractApiErrorMessage } from '../schemas/profileSchemas';
import { ProfileOverviewHeader } from '../components/ProfileOverviewHeader';
import { PersonalInfoForm } from '../components/PersonalInfoForm';
import { RoleWorkspaceProfileForm } from '../components/RoleWorkspaceProfileForm';
import {
  ActiveSessionsPanel,
  SecurityCredentialsPanel,
} from '../components/SecuritySessionsSection';

type ProfileTab = 'personal' | 'workspace' | 'security' | 'sessions';

interface SettingsNavItem {
  id: ProfileTab;
  label: string;
  subtitle: string;
  icon: AppIconName;
}

export const Profile: React.FC = () => {
  const { user, updateUser, logoutAll } = useAuth();
  const { t } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfileData | null>(null);
  const [notifPrefs, setNotifPrefs] = useState<{
    followed_farm_updates: boolean;
    harvest_reminders: boolean;
    order_updates: boolean;
    cart_reminders: boolean;
  } | null>(null);
  const [savingNotifPrefs, setSavingNotifPrefs] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .get('/notifications/preferences/')
      .then((res) => {
        if (!cancelled) setNotifPrefs(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleToggleNotifPref = async (
    key: 'followed_farm_updates' | 'harvest_reminders' | 'order_updates' | 'cart_reminders'
  ) => {
    if (!notifPrefs || savingNotifPrefs) return;
    const nextVal = !notifPrefs[key];
    setNotifPrefs({ ...notifPrefs, [key]: nextVal });
    setSavingNotifPrefs(true);
    try {
      const res = await api.patch('/notifications/preferences/', { [key]: nextVal });
      setNotifPrefs(res.data);
      toast.success('Notification preference saved');
    } catch {
      setNotifPrefs(notifPrefs);
      toast.error('Failed to update notification preferences.');
    } finally {
      setSavingNotifPrefs(false);
    }
  };

  useEffect(() => {
    if (user?.user_type !== 'farmer') {
      return;
    }
    let cancelled = false;
    farmerService
      .getFarmerProfile(user.id)
      .then((fp) => {
        if (!cancelled) setFarmerProfile(fp);
      })
      .catch(() => {
        if (!cancelled) setFarmerProfile(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.user_type]);

  const activeFarmerProfile = user?.user_type === 'farmer' ? farmerProfile : null;

  const hasRoleWorkspace = user?.user_type === 'farmer' || user?.user_type === 'buyer';

  const navItems = useMemo<SettingsNavItem[]>(() => {
    const items: SettingsNavItem[] = [
      {
        id: 'personal',
        label: 'Edit Profile',
        subtitle: 'Name, email, phone & address',
        icon: 'user',
      },
    ];

    if (hasRoleWorkspace && user) {
      items.push({
        id: 'workspace',
        label: user.user_type === 'farmer' ? 'Farm Profile' : 'Buyer Preferences',
        subtitle:
          user.user_type === 'farmer'
            ? 'Farm location, acreage & organic'
            : 'Delivery address & sourcing notes',
        icon: user.user_type === 'farmer' ? 'leaf' : 'truck',
      });
    }

    items.push(
      {
        id: 'security',
        label: 'Password & Security',
        subtitle: 'Password strength & recovery',
        icon: 'lock',
      },
      {
        id: 'sessions',
        label: 'Active Sessions',
        subtitle: 'Logged-in devices & sign-out',
        icon: 'smartphone',
      }
    );

    return items;
  }, [hasRoleWorkspace, user]);

  if (!user) {
    return (
      <WorkspacePage>
        <PageSkeleton variant="list" padded={false} />
      </WorkspacePage>
    );
  }

  const effectiveTab: ProfileTab =
    activeTab === 'workspace' && !hasRoleWorkspace ? 'personal' : activeTab;

  const handleResendVerification = async () => {
    setIsResendingVerification(true);
    try {
      const response = await authService.resendVerification(user.email);
      toast.success(
        response.detail || 'Verification link sent. Check your inbox and spam folder.'
      );
    } catch (err) {
      toast.error(
        extractApiErrorMessage(
          err,
          'Could not resend verification email right now. Please try again shortly.'
        )
      );
    } finally {
      setIsResendingVerification(false);
    }
  };

  return (
    <WorkspacePage gap="sm">
      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0)}>
        <PageHeader
          title="Account Settings"
          description="Manage your profile, workspace preferences, password, and active sessions."
          badge={<RoleBadge role={user.user_type} size="sm" />}
          backLink={{
            to: '/dashboard',
            label: 'Back to Dashboard',
          }}
        />
      </motion.div>

      {!user.is_verified && (
        <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.03)}>
          <Alert
            variant="warning"
            title="Email address verification pending"
            action={
              <Button
                type="button"
                variant="tonal"
                size="sm"
                isLoading={isResendingVerification}
                disabled={isResendingVerification}
                onClick={handleResendVerification}
              >
                Resend Verification Link
              </Button>
            }
          >
            Verify your email address ({user.email}) so you can recover account access and receive critical order alerts.
          </Alert>
        </motion.div>
      )}

      {user.user_type === 'farmer' && activeFarmerProfile?.verification_status === 'rejected' && (
        <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.04)}>
          <Alert variant="danger" title="Farmket Producer Verification Rejected">
            {activeFarmerProfile.verification_notes ||
              'Your farmer verification request requires updates. Review your Farm Profile details.'}
          </Alert>
        </motion.div>
      )}

      {/* Meta Accounts Center / Instagram Settings Split Shell */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-[296px_minmax(0,1fr)] min-[1200px]:grid-cols-[320px_minmax(0,1fr)] gap-[var(--space-5)] min-[1200px]:gap-[var(--space-6)] items-start">
        {/* Left Settings Rail */}
        <motion.aside
          {...getFadeUpMotion(shouldReduceMotion, 0.05)}
          aria-label="Account settings navigation"
          className="flex flex-col gap-[var(--space-4)] min-[840px]:sticky min-[840px]:top-[var(--space-2)]"
        >
          <ProfileOverviewHeader
            user={user}
            onUserUpdate={updateUser}
            farmerVerificationStatus={activeFarmerProfile?.verification_status ?? null}
          />

          {/* Compact Mobile / Tablet Horizontal Pill Switcher (<840px) */}
          <div
            role="tablist"
            aria-label="Account settings sections"
            className="flex min-[840px]:hidden items-center gap-[var(--space-2)] overflow-x-auto scrollbar-none py-0.5"
          >
            {navItems.map((item) => {
              const isSelected = effectiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'inline-flex items-center gap-2 h-[var(--size-control-h)] px-3.5 rounded-full type-label whitespace-nowrap shrink-0 transition-standard state focus-ring touch-target cursor-pointer',
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container font-semibold'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  <AppIcon name={item.icon} size="sm" active={isSelected} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop Vertical Meta Accounts Center Menu (>=840px) */}
          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label="Account settings sections"
            className="hidden min-[840px]:flex flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest p-2 gap-1"
          >
            <div className="px-3 pt-2 pb-1.5 type-overline text-on-surface-variant">
              Accounts Center
            </div>
            {navItems.map((item) => {
              const isSelected = effectiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'group w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-standard state focus-ring cursor-pointer',
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface hover:bg-surface-container-low'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-standard',
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant group-hover:text-on-surface'
                    )}
                  >
                    <AppIcon name={item.icon} size="sm" active={isSelected} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block type-label font-medium truncate">
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        'block type-caption truncate',
                        isSelected
                          ? 'text-on-secondary-container/80'
                          : 'text-on-surface-variant'
                      )}
                    >
                      {item.subtitle}
                    </span>
                  </span>

                  <AppIcon
                    name="chevron-right"
                    size="sm"
                    className={cn(
                      'shrink-0 transition-transform duration-150',
                      isSelected
                        ? 'text-on-secondary-container'
                        : 'text-on-surface-variant/70 group-hover:translate-x-0.5'
                    )}
                  />
                </button>
              );
            })}
          </div>
        </motion.aside>

        {/* Right Detail Panel */}
        <motion.div
          key={effectiveTab}
          role="tabpanel"
          aria-label={navItems.find((item) => item.id === effectiveTab)?.label}
          {...getFadeUpMotion(shouldReduceMotion, 0.04)}
          className="min-w-0 w-full max-w-3xl"
        >
          {effectiveTab === 'personal' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
                <div>
                  <p className="type-label text-on-surface">{t('profile.languagePreference')}</p>
                  <p className="type-caption text-on-surface-variant">{t('profile.languageHelp')}</p>
                </div>
                <LanguageSwitcher compact={false} />
              </div>
              {notifPrefs && (
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 space-y-2.5">
                  <p className="type-label text-on-surface">Retention &amp; Alert Preferences</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 type-caption">
                    {(
                      [
                        { key: 'followed_farm_updates', label: t('profile.followedUpdates') },
                        { key: 'harvest_reminders', label: t('profile.harvestReminders') },
                        { key: 'order_updates', label: t('profile.orderAlerts') },
                        { key: 'cart_reminders', label: 'Abandoned Cart Reminders' },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-outline-variant px-3 py-2 cursor-pointer"
                      >
                        <span className="text-on-surface">{opt.label}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(notifPrefs[opt.key])}
                          disabled={savingNotifPrefs}
                          onChange={() => void handleToggleNotifPref(opt.key)}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <PersonalInfoForm user={user} onUserUpdate={updateUser} />
            </div>
          )}

          {effectiveTab === 'workspace' && hasRoleWorkspace && (
            <RoleWorkspaceProfileForm user={user} />
          )}

          {effectiveTab === 'security' && (
            <SecurityCredentialsPanel user={user} />
          )}

          {effectiveTab === 'sessions' && (
            <ActiveSessionsPanel user={user} onLogoutAll={logoutAll} />
          )}
        </motion.div>
      </div>
    </WorkspacePage>
  );
};

export default Profile;
