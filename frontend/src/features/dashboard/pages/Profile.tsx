import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { useAuth, authService } from '@/features/auth';
import { farmerService, type FarmerProfileData } from '@/features/farmer/services/farmerService';
import { buyerService, type BuyerProfileData } from '@/features/buyer';
import {
  Alert,
  PageHeader,
  Badge,
  Button,
  Icon,
  Input,
  Modal,
  ConfirmDialog,
  Select,
  Switch,
  Textarea,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import type { User as UserType } from '@/types';
import axios from 'axios';

export const Profile: React.FC = () => {
  useSEO({
    title: 'Profile & Account Settings',
    description: 'Manage your personal details, credentials, farm/business specifications, and active sessions.',
  });

  const { user, updateUser, logoutAll } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  // Active Tab: 'personal' | 'business' | 'security' | 'sessions'
  const [activeTab, setActiveTab] = useState<string>('personal');

  // ── Personal Info Form ────────────────────────────────────────────────────────
  const [personalForm, setPersonalForm] = useState({
    first_name: user?.first_name ?? '',
    last_name: user?.last_name ?? '',
    phone_number: user?.phone_number ?? '',
    address: user?.address ?? '',
    gender: (user?.gender ?? '') as UserType['gender'],
  });
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // ── Farmer Profile State (if farmer) ──────────────────────────────────────────
  const isFarmer = user?.user_type === 'farmer';
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfileData | null>(null);
  const [farmerForm, setFarmerForm] = useState({
    farm_name: '',
    farm_size: '',
    location: '',
    organic_certified: false,
    description: '',
  });
  const [savingFarmer, setSavingFarmer] = useState(false);

  // ── Buyer Profile State (if buyer) ────────────────────────────────────────────
  const isBuyer = user?.user_type === 'buyer';
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfileData | null>(null);
  const [buyerForm, setBuyerForm] = useState({
    company_name: '',
    delivery_address: '',
    preferences: '',
  });
  const [savingBuyer, setSavingBuyer] = useState(false);

  // ── Password Form ─────────────────────────────────────────────────────────────
  const [passwordForm, setPasswordForm] = useState({ current: '', newPass: '', confirm: '' });
  const [changingPass, setChangingPass] = useState(false);

  // ── Change Email Modal State ──────────────────────────────────────────────────
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailForm, setEmailForm] = useState({ new_email: '', password: '' });
  const [requestingEmailChange, setRequestingEmailChange] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

  // ── Revoke Sessions Confirmation Modal ────────────────────────────────────────
  const [showLogoutAllConfirm, setShowLogoutAllConfirm] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  // Fetch role-specific profiles on mount
  useEffect(() => {
    let isMounted = true;
    if (user?.id) {
      if (isFarmer) {
        farmerService
          .getFarmerProfile(user.id)
          .then((profile) => {
            if (isMounted && profile) {
              setFarmerProfile(profile);
              setFarmerForm({
                farm_name: profile.farm_name || '',
                farm_size: String(profile.farm_size || ''),
                location: profile.location || '',
                organic_certified: Boolean(profile.organic_certified),
                description: profile.description || '',
              });
            }
          })
          .catch(() => {
            // Profile may not exist yet or defaults used
          });
      } else if (isBuyer) {
        buyerService
          .getBuyerProfile(user.id)
          .then((profile) => {
            if (isMounted && profile) {
              setBuyerProfile(profile);
              setBuyerForm({
                company_name: profile.company_name || '',
                delivery_address: profile.delivery_address || user.address || '',
                preferences: profile.preferences || '',
              });
            }
          })
          .catch(() => {
            // Defaults
          });
      }
    }
    return () => {
      isMounted = false;
    };
  }, [user?.id, isFarmer, isBuyer, user?.address]);

  // Handle personal form changes
  const handlePersonalChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setPersonalForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // Submit personal info
  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPersonal(true);
    try {
      const updated = await authService.updateProfile(personalForm);
      updateUser(updated);
      toast.success('Personal profile updated successfully!');
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.detail ?? 'Failed to update personal profile');
      } else {
        toast.error('Failed to update personal profile');
      }
    } finally {
      setSavingPersonal(false);
    }
  };

  // Handle avatar upload
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please choose a valid image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5 MB');
      return;
    }

    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('profile_picture', file);
    try {
      const { default: api } = await import('@/lib/api');
      const res = await api.patch<UserType>('/accounts/me/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(res.data);
      toast.success('Profile picture updated successfully!');
    } catch {
      toast.error('Failed to upload picture. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Save Farmer Profile
  const handleSaveFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerProfile?.id) {
      toast.error('Farmer profile not initialized');
      return;
    }
    setSavingFarmer(true);
    try {
      const updated = await farmerService.updateFarmerProfile(farmerProfile.id, {
        farm_name: farmerForm.farm_name,
        farm_size: Number(farmerForm.farm_size) || 1,
        location: farmerForm.location,
        organic_certified: farmerForm.organic_certified,
        description: farmerForm.description,
      });
      setFarmerProfile(updated);
      toast.success('Farm specifications saved successfully!');
    } catch {
      toast.error('Failed to update farm details');
    } finally {
      setSavingFarmer(false);
    }
  };

  // Save Buyer Profile
  const handleSaveBuyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerProfile?.id) {
      toast.error('Buyer profile not initialized');
      return;
    }
    setSavingBuyer(true);
    try {
      const updated = await buyerService.updateBuyerProfile(buyerProfile.id, {
        company_name: buyerForm.company_name,
        delivery_address: buyerForm.delivery_address,
        preferences: buyerForm.preferences,
      });
      setBuyerProfile(updated);
      toast.success('Business and delivery preferences saved!');
    } catch {
      toast.error('Failed to update buyer profile');
    } finally {
      setSavingBuyer(false);
    }
  };

  // Change Password
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPass !== passwordForm.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordForm.newPass.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setChangingPass(true);
    try {
      await authService.changePassword({
        old_password: passwordForm.current,
        new_password: passwordForm.newPass,
        confirm_password: passwordForm.confirm,
      });
      toast.success('Password updated successfully! Other device sessions have been revoked.');
      setPasswordForm({ current: '', newPass: '', confirm: '' });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const d = err.response?.data;
        const msg =
          d?.old_password?.[0] ||
          d?.new_password?.[0] ||
          d?.detail ||
          'Failed to update password';
        toast.error(msg);
      } else {
        toast.error('Failed to change password');
      }
    } finally {
      setChangingPass(false);
    }
  };

  // Resend Email Verification
  const handleResendVerification = async () => {
    if (!user?.email) return;
    setResendingVerification(true);
    try {
      const res = await authService.resendVerification(user.email);
      toast.success(res.detail || 'Verification email sent! Check your inbox.');
    } catch {
      toast.error('Failed to dispatch verification email');
    } finally {
      setResendingVerification(false);
    }
  };

  // Request Email Change
  const handleEmailChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailForm.new_email || !emailForm.password) {
      toast.error('Please enter new email and your current password');
      return;
    }
    setRequestingEmailChange(true);
    try {
      const res = await authService.requestEmailChange(emailForm);
      toast.success(res.detail || 'Confirmation link sent to your new email.');
      setShowEmailModal(false);
      setEmailForm({ new_email: '', password: '' });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const d = err.response?.data;
        toast.error(
          d?.password?.[0] ||
            d?.new_email?.[0] ||
            d?.detail ||
            'Failed to request email change'
        );
      } else {
        toast.error('Failed to request email change');
      }
    } finally {
      setRequestingEmailChange(false);
    }
  };

  // Logout All Devices
  const handleConfirmLogoutAll = async () => {
    setLoggingOutAll(true);
    try {
      await logoutAll();
      toast.success('Successfully logged out from all devices.');
      navigate('/login');
    } catch {
      toast.error('Failed to log out from all devices');
      setLoggingOutAll(false);
      setShowLogoutAllConfirm(false);
    }
  };

  const initials = (user?.first_name?.[0] ?? user?.username?.[0] ?? '?').toUpperCase();
  const joinedDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : null;

  const motionProps = shouldReduceMotion
    ? { initial: { opacity: 1 }, animate: { opacity: 1 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.2 } };

  const roleSubtitle =
    user?.user_type === 'farmer'
      ? 'Agricultural Producer'
      : user?.user_type === 'buyer'
      ? 'Marketplace Buyer'
      : 'System Administrator';

  const toneIconClass: Record<'primary' | 'secondary' | 'error', string> = {
    primary: 'bg-primary-container text-on-primary-container',
    secondary: 'bg-secondary-container text-on-secondary-container',
    error: 'bg-error-container text-error',
  };

  const renderSectionHeader = (
    icon: React.ComponentProps<typeof Icon>['name'],
    tone: 'primary' | 'secondary' | 'error',
    title: string,
    description: string
  ) => (
    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-outline-variant">
      <div
        className={`h-10 w-10 rounded-[var(--radius-card)] flex items-center justify-center shrink-0 ${toneIconClass[tone]}`}
        aria-hidden="true"
      >
        <Icon name={icon} />
      </div>
      <div className="min-w-0">
        <h3 style={{ font: 'var(--type-subtitle)', fontWeight: 500 }} className="text-on-surface">
          {title}
        </h3>
        <p style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant">
          {description}
        </p>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        title="Profile & Account Settings"
        description="Configure your personal details, farm/business specifications, security credentials, and active device sessions."
        badge={
          <Badge
            variant="brand"
            autoIcon={false}
            icon={<Icon name="auto_awesome" size="sm" />}
            className="capitalize"
          >
            {user?.user_type || 'Account'}
          </Badge>
        }
        backLink={{
          to: isFarmer ? '/dashboard' : isBuyer ? '/marketplace' : '/dashboard/admin/executive',
          label: 'Back to Dashboard',
        }}
        actions={
          isFarmer && (
            <Link
              to={`/farmers/${user?.id}`}
              style={{ font: 'var(--type-label)' }}
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] whitespace-nowrap state focus-ring touch-target"
            >
              <Icon name="north_east" size="sm" />
              <span>View Public Farm</span>
            </Link>
          )
        }
      />

      {/* ── Hero Profile Card ── */}
      <motion.div
        {...motionProps}
        className="rounded-[var(--radius-lg)] border border-outline-variant bg-surface p-6 min-[600px]:p-8 relative overflow-hidden"
      >
        <div className="flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-[600px]:gap-6 w-full min-[600px]:w-auto min-[600px]:flex-1 min-w-0">
            {/* Avatar with Camera upload button */}
            <div className="relative group shrink-0">
              {user?.profile_picture ? (
                <img
                  src={user.profile_picture}
                  alt={user.full_name}
                  className="h-24 w-24 rounded-[var(--radius-lg)] object-cover border border-outline-variant group-hover:opacity-90 transition-opacity"
                />
              ) : (
                <div
                  style={{ font: 'var(--type-display)', fontWeight: 500 }}
                  className="h-24 w-24 rounded-[var(--radius-lg)] bg-primary-container text-on-primary-container border border-outline-variant flex items-center justify-center select-none"
                >
                  {initials}
                </div>
              )}

              <div className="absolute -bottom-2 -right-2">
                <label
                  htmlFor="avatar-upload"
                  className="h-9 w-9 rounded-full bg-surface-container border border-outline text-on-surface shadow-e1 flex items-center justify-center cursor-pointer hover:bg-primary hover:text-on-primary hover:border-primary transition-colors state touch-target focus-within:[outline:var(--focus-ring)] focus-within:outline-offset-[var(--focus-offset)]"
                  title="Upload Profile Picture"
                  aria-label="Upload Profile Picture"
                >
                  {uploadingAvatar ? (
                    <Icon name="progress_activity" size="sm" className="animate-spin text-primary" />
                  ) : (
                    <Icon name="photo_camera" size="sm" />
                  )}
                  <input
                    id="avatar-upload"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleAvatarUpload}
                    disabled={uploadingAvatar}
                  />
                </label>
              </div>
            </div>

            {/* User Meta Information */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2
                  style={{ font: 'var(--type-headline)', fontWeight: 500 }}
                  className="text-on-surface truncate"
                >
                  {user?.full_name || user?.username}
                </h2>
                {user?.is_verified ? (
                  <Badge variant="success" size="sm">
                    Verified
                  </Badge>
                ) : (
                  <Badge variant="pending" size="sm">
                    Unverified
                  </Badge>
                )}
              </div>

              <p
                style={{ font: 'var(--type-body)' }}
                className="text-on-surface-variant truncate flex items-center gap-1.5"
              >
                <Icon name="mail" size="sm" className="shrink-0" />
                <span className="truncate">{user?.email}</span>
              </p>

              <div className="flex flex-wrap items-center gap-2.5 mt-3">
                <Badge variant="brand" size="sm" shape="pill" autoIcon={false} className="uppercase">
                  {roleSubtitle}
                </Badge>
                {joinedDate && (
                  <span
                    style={{ font: 'var(--type-caption)' }}
                    className="text-on-surface-variant flex items-center gap-1"
                  >
                    <Icon name="calendar_month" size="sm" /> Joined {joinedDate}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Account Security Status Box */}
          <div className="self-stretch min-[600px]:self-center px-4 py-3 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant shrink-0 text-left min-[600px]:text-right">
            <span
              style={{ font: 'var(--type-caption)', fontWeight: 500 }}
              className="text-on-surface-variant uppercase tracking-wider block"
            >
              Account Security State
            </span>
            <span
              style={{ font: 'var(--type-label)', fontWeight: 600 }}
              className="text-success flex items-center min-[600px]:justify-end gap-1.5 mt-0.5"
            >
              <Icon name="verified_user" size="sm" />
              <span>Protected by 2FA &amp; JWT</span>
            </span>
          </div>
        </div>
      </motion.div>

      {/* ── Unverified Email Alert Banner (If Applicable) ── */}
      {!user?.is_verified && (
        <Alert
          variant="warning"
          title="Your email address is unverified"
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={resendingVerification}
              onClick={handleResendVerification}
            >
              Resend Verification Link
            </Button>
          }
        >
          Verify your email to guarantee complete access to orders, pre-bookings, and secure messaging.
        </Alert>
      )}

      {/* ── Main Settings Navigation Tabs ── */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList aria-label="Profile account settings sections">
          <TabsTrigger value="personal">
            <Icon name="person" size="sm" />
            <span>Personal Information</span>
          </TabsTrigger>

          {(isFarmer || isBuyer) && (
            <TabsTrigger value="business">
              <Icon name={isFarmer ? 'eco' : 'storefront'} size="sm" />
              <span>{isFarmer ? 'Farm Specifications' : 'Business & Delivery'}</span>
            </TabsTrigger>
          )}

          <TabsTrigger value="security">
            <Icon name="key" size="sm" />
            <span>Password &amp; Security</span>
          </TabsTrigger>

          <TabsTrigger value="sessions">
            <Icon name="smartphone" size="sm" />
            <span>Active Sessions</span>
          </TabsTrigger>
        </TabsList>

        {/* ── TAB 1: Personal Profile Form ── */}
        <TabsContent value="personal" className="mt-4">
          <motion.div
            {...motionProps}
            className="rounded-[var(--radius-lg)] bg-surface border border-outline-variant p-6 min-[600px]:p-8"
          >
            {renderSectionHeader(
              'person',
              'primary',
              'Personal Details & Identity',
              'Your primary account information used for marketplace interactions.'
            )}

            <form onSubmit={handleSavePersonal} className="space-y-5">
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4">
                <Input
                  label="First Name"
                  name="first_name"
                  value={personalForm.first_name}
                  onChange={handlePersonalChange}
                  placeholder="Enter first name"
                  icon={<Icon name="person" size="sm" />}
                  required
                />
                <Input
                  label="Last Name"
                  name="last_name"
                  value={personalForm.last_name}
                  onChange={handlePersonalChange}
                  placeholder="Enter last name"
                  required
                />
              </div>

              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4">
                <div className="flex flex-col gap-[var(--space-1)]">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="profile-email"
                      style={{ font: 'var(--type-caption)', fontWeight: 500 }}
                      className="text-on-surface-variant"
                    >
                      Email Address
                    </label>
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => setShowEmailModal(true)}
                      style={{ font: 'var(--type-caption)', fontWeight: 600 }}
                    >
                      Change Email
                    </Button>
                  </div>
                  <Input
                    id="profile-email"
                    value={user?.email ?? ''}
                    readOnly
                    icon={<Icon name="mail" size="sm" />}
                    className="cursor-not-allowed bg-surface-container text-on-surface-variant"
                  />
                </div>

                <Input
                  label="Phone Number"
                  name="phone_number"
                  type="tel"
                  value={personalForm.phone_number}
                  onChange={handlePersonalChange}
                  placeholder="+91 9876543210"
                  icon={<Icon name="call" size="sm" />}
                />
              </div>

              <Select
                label="Gender Identity"
                name="gender"
                value={personalForm.gender ?? ''}
                onChange={handlePersonalChange}
                options={[
                  { value: '', label: 'Prefer not to say' },
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                  { value: 'others', label: 'Others' },
                ]}
              />

              <Textarea
                label="Address & Location"
                name="address"
                rows={3}
                value={personalForm.address}
                onChange={handlePersonalChange}
                placeholder="Primary physical address, village, or business location"
              />

              <div className="flex justify-end pt-4 border-t border-outline-variant">
                <Button type="submit" variant="filled" isLoading={savingPersonal}>
                  Save Personal Changes
                </Button>
              </div>
            </form>
          </motion.div>
        </TabsContent>

        {/* ── TAB 2: Farm / Business Specifications ── */}
        {(isFarmer || isBuyer) && (
          <TabsContent value="business" className="mt-4">
            <motion.div
              {...motionProps}
              className="rounded-[var(--radius-lg)] bg-surface border border-outline-variant p-6 min-[600px]:p-8"
            >
              {isFarmer ? (
                <>
                  {renderSectionHeader(
                    'eco',
                    'primary',
                    'Farm Specifications & Practices',
                    'Highlight your land holdings, organic certifications, and cultivation narrative to buyers.'
                  )}

                  <form onSubmit={handleSaveFarmer} className="space-y-5">
                    <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4">
                      <Input
                        label="Farm Name"
                        value={farmerForm.farm_name}
                        onChange={(e) =>
                          setFarmerForm((p) => ({ ...p, farm_name: e.target.value }))
                        }
                        placeholder="e.g. Green Acres Organic Farm"
                        icon={<Icon name="eco" size="sm" />}
                        required
                      />

                      <Input
                        label="Total Farm Size (Acres)"
                        type="number"
                        step="0.1"
                        value={farmerForm.farm_size}
                        onChange={(e) =>
                          setFarmerForm((p) => ({ ...p, farm_size: e.target.value }))
                        }
                        placeholder="e.g. 12.5"
                        icon={<Icon name="layers" size="sm" />}
                        required
                      />
                    </div>

                    <Input
                      label="Geographical Farm Location"
                      value={farmerForm.location}
                      onChange={(e) =>
                        setFarmerForm((p) => ({ ...p, location: e.target.value }))
                      }
                      placeholder="Village, District, State (e.g. Nashik, Maharashtra)"
                      icon={<Icon name="location_on" size="sm" />}
                      required
                    />

                    {/* Organic Certification Switch */}
                    <div className="p-4 rounded-[var(--radius-card)] border border-outline-variant bg-surface-container flex items-center gap-3">
                      <div
                        className="h-9 w-9 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <Icon name="eco" size="sm" />
                      </div>
                      <Switch
                        className="flex-1"
                        checked={farmerForm.organic_certified}
                        onChange={(checked) =>
                          setFarmerForm((p) => ({ ...p, organic_certified: checked }))
                        }
                        label="Organic Certified Farm"
                        description="Certifies pesticide-free and zero chemical synthetic farming standards."
                      />
                    </div>

                    <Textarea
                      label="Farm Story & Cultivation Methods"
                      rows={4}
                      value={farmerForm.description}
                      onChange={(e) =>
                        setFarmerForm((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Share your farm heritage, water management, seed varieties, and harvest philosophies..."
                    />

                    <div className="flex justify-end pt-4 border-t border-outline-variant">
                      <Button type="submit" variant="filled" isLoading={savingFarmer}>
                        Save Farm Specifications
                      </Button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  {renderSectionHeader(
                    'storefront',
                    'secondary',
                    'Business & Delivery Preferences',
                    'Commercial company entity details and default distribution targets.'
                  )}

                  <form onSubmit={handleSaveBuyer} className="space-y-5">
                    <Input
                      label="Company / Store Name (Optional)"
                      value={buyerForm.company_name}
                      onChange={(e) =>
                        setBuyerForm((p) => ({ ...p, company_name: e.target.value }))
                      }
                      placeholder="e.g. Fresh Roots Organics Pvt Ltd"
                      icon={<Icon name="storefront" size="sm" />}
                    />

                    <Textarea
                      label="Primary Delivery Hub Address"
                      rows={3}
                      value={buyerForm.delivery_address}
                      onChange={(e) =>
                        setBuyerForm((p) => ({ ...p, delivery_address: e.target.value }))
                      }
                      placeholder="Default shipping dock, warehouse, or home delivery coordinates..."
                    />

                    <Textarea
                      label="Sourcing Preferences & Bulk Specifications"
                      rows={3}
                      value={buyerForm.preferences}
                      onChange={(e) =>
                        setBuyerForm((p) => ({ ...p, preferences: e.target.value }))
                      }
                      placeholder="e.g. Certified organic grains, Grade A Alphonso mangoes, weekly delivery schedules..."
                    />

                    <div className="flex justify-end pt-4 border-t border-outline-variant">
                      <Button type="submit" variant="filled" isLoading={savingBuyer}>
                        Save Business Preferences
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </motion.div>
          </TabsContent>
        )}

        {/* ── TAB 3: Password & Security ── */}
        <TabsContent value="security" className="mt-4">
          <motion.div
            {...motionProps}
            className="rounded-[var(--radius-lg)] bg-surface border border-outline-variant p-6 min-[600px]:p-8"
          >
            {renderSectionHeader(
              'lock',
              'secondary',
              'Update Account Password',
              'Password changes automatically invalidate all other active sessions across browsers and devices.'
            )}

            <form onSubmit={handlePasswordChange} className="space-y-5">
              <Input
                label="Current Password"
                name="current"
                type="password"
                value={passwordForm.current}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, current: e.target.value }))
                }
                placeholder="Enter current password"
                required
              />

              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4">
                <Input
                  label="New Password"
                  name="newPass"
                  type="password"
                  value={passwordForm.newPass}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, newPass: e.target.value }))
                  }
                  placeholder="Minimum 8 characters"
                  required
                />

                <Input
                  label="Confirm New Password"
                  name="confirm"
                  type="password"
                  value={passwordForm.confirm}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, confirm: e.target.value }))
                  }
                  placeholder="Re-enter new password"
                  required
                />
              </div>

              {/* Password criteria checklist */}
              <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-2">
                <span
                  style={{ font: 'var(--type-caption)', fontWeight: 500 }}
                  className="text-on-surface-variant uppercase tracking-wider block"
                >
                  Security Guidelines:
                </span>
                <div
                  style={{ font: 'var(--type-caption)' }}
                  className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-2 text-on-surface-variant"
                >
                  <div className="flex items-center gap-1.5">
                    <Icon
                      name={passwordForm.newPass.length >= 8 ? 'check_circle' : 'radio_button_unchecked'}
                      size="sm"
                      className={passwordForm.newPass.length >= 8 ? 'text-success' : 'text-on-surface-variant'}
                    />
                    <span>At least 8 characters length</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Icon
                      name={
                        passwordForm.newPass && passwordForm.newPass === passwordForm.confirm
                          ? 'check_circle'
                          : 'radio_button_unchecked'
                      }
                      size="sm"
                      className={
                        passwordForm.newPass && passwordForm.newPass === passwordForm.confirm
                          ? 'text-success'
                          : 'text-on-surface-variant'
                      }
                    />
                    <span>Passwords match perfectly</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-outline-variant">
                <Button type="submit" variant="filled" isLoading={changingPass}>
                  Update Password
                </Button>
              </div>
            </form>
          </motion.div>
        </TabsContent>

        {/* ── TAB 4: Active Sessions & Device Security ── */}
        <TabsContent value="sessions" className="mt-4">
          <motion.div
            {...motionProps}
            className="rounded-[var(--radius-lg)] bg-surface border border-outline-variant p-6 min-[600px]:p-8 space-y-6"
          >
            {renderSectionHeader(
              'smartphone',
              'error',
              'Active Device Sessions & Revocation',
              'Manage logged in devices, tokens, and emergency security session termination.'
            )}

            {/* Current Device Card */}
            <div className="p-4 rounded-[var(--radius-card)] border border-outline-variant bg-surface-container flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="h-10 w-10 rounded-[var(--radius-card)] bg-surface border border-outline-variant flex items-center justify-center shrink-0 text-primary"
                  aria-hidden="true"
                >
                  <Icon name="smartphone" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      style={{ font: 'var(--type-label)', fontWeight: 500 }}
                      className="text-on-surface truncate"
                    >
                      This Device (Active Web Session)
                    </p>
                    <span
                      className="h-2 w-2 rounded-full bg-success shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p
                    style={{ font: 'var(--type-caption)' }}
                    className="text-on-surface-variant mt-0.5"
                  >
                    Authenticated with secure HTTP token pair • Active Now
                  </p>
                </div>
              </div>

              <Badge variant="in-progress" size="sm">
                Active Session
              </Badge>
            </div>

            {/* Sign Out All Devices Card */}
            <div className="p-5 rounded-[var(--radius-card)] border border-error/25 bg-error-container/50 flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4
                  style={{ font: 'var(--type-subtitle)', fontWeight: 500 }}
                  className="text-error flex items-center gap-1.5"
                >
                  <Icon name="logout" size="sm" />
                  <span>Revoke All Active Sessions</span>
                </h4>
                <p
                  style={{ font: 'var(--type-caption)' }}
                  className="text-on-surface-variant max-w-xl"
                >
                  Lost a phone or accessed Farmket from a public machine? Revoke all refresh tokens immediately across every mobile device and web browser.
                </p>
              </div>

              <Button
                type="button"
                variant="danger"
                size="sm"
                className="shrink-0"
                onClick={() => setShowLogoutAllConfirm(true)}
              >
                Sign Out All Devices
              </Button>
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>

      {/* ── Change Email Modal ── */}
      <Modal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        title="Change Email Address"
        description="Enter your new email address and confirm your current password. A verification link will be sent to the new address."
        size="md"
      >
        <form onSubmit={handleEmailChangeRequest} className="space-y-4 pt-2">
          <Input
            label="New Email Address"
            type="email"
            placeholder="new.email@example.com"
            value={emailForm.new_email}
            onChange={(e) =>
              setEmailForm((p) => ({ ...p, new_email: e.target.value }))
            }
            icon={<Icon name="mail" size="sm" />}
            required
          />

          <Input
            label="Current Password"
            type="password"
            placeholder="Confirm your password"
            value={emailForm.password}
            onChange={(e) =>
              setEmailForm((p) => ({ ...p, password: e.target.value }))
            }
            required
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-outline-variant">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowEmailModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="filled"
              size="sm"
              isLoading={requestingEmailChange}
            >
              Send Verification Link
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Logout All Devices Confirmation Dialog ── */}
      <ConfirmDialog
        isOpen={showLogoutAllConfirm}
        onClose={() => setShowLogoutAllConfirm(false)}
        onConfirm={handleConfirmLogoutAll}
        title="Revoke All Device Sessions?"
        description="Are you sure you want to sign out of all active devices? This immediately invalidates all stored authentication tokens and requires you to log in again."
        confirmLabel="Sign Out Everywhere"
        cancelLabel="Keep Active"
        variant="danger"
        isLoading={loggingOutAll}
      />
    </div>
  );
};

export default Profile;
