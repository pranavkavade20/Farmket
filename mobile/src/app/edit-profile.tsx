import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Camera, User as UserIcon } from 'lucide-react-native';
import {
  BuyerProfile,
  changeEmailApi,
  createBuyerProfileApi,
  fetchBuyerProfileApi,
  updateBuyerProfileApi,
  updateProfileApi,
  uploadProfilePictureApi,
} from '../api/auth';
import {
  FarmerProfile,
  fetchFarmerProfile,
  updateFarmerProfile,
} from '../api/farmers';
import {
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  Avatar,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';

type ProfileTab = 'personal' | 'workspace' | 'email';

const GENDERS: { id: 'male' | 'female' | 'others'; labelKey: string }[] = [
  { id: 'male', labelKey: 'gender.male' },
  { id: 'female', labelKey: 'gender.female' },
  { id: 'others', labelKey: 'gender.other' },
];

export default function EditProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { t } = useI18n();
  const { user, refreshProfile } = useAuth();

  const isFarmer = user?.user_type === 'farmer';

  const resolveTab = (raw?: string): ProfileTab =>
    raw === 'workspace' || raw === 'email' ? raw : 'personal';

  const [tab, setTab] = useState<ProfileTab>(() => resolveTab(params.tab));
  const [lastParamTab, setLastParamTab] = useState(params.tab);

  if (params.tab !== lastParamTab) {
    setLastParamTab(params.tab);
    if (params.tab) {
      setTab(resolveTab(params.tab));
    }
  }
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone_number || '');
  const [address, setAddress] = useState(user?.address || '');
  const [gender, setGender] = useState<'male' | 'female' | 'others' | ''>(
    user?.gender || ''
  );

  // Email change fields
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: farmerProfile } = useQuery({
    queryKey: ['edit-farmer-profile', user?.id],
    queryFn: () => fetchFarmerProfile(user!.id),
    enabled: Boolean(user && isFarmer),
  });

  const { data: buyerProfile } = useQuery({
    queryKey: ['edit-buyer-profile', user?.id],
    queryFn: fetchBuyerProfileApi,
    enabled: Boolean(user && !isFarmer),
  });

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg(t('profile.photoPermissionError'));
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;

    const asset = res.assets[0];
    setUploadingAvatar(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await uploadProfilePictureApi({
        uri: asset.uri,
        name: asset.fileName || `avatar-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
      await refreshProfile();
      setSuccessMsg(t('profile.photoUpdatedToast'));
    } catch {
      setErrorMsg(t('profile.photoUploadError'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSavePersonal = async () => {
    if (!firstName.trim()) {
      setErrorMsg(t('validation.firstNameRequired'));
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateProfileApi({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim(),
        address: address.trim(),
        gender,
      });
      await refreshProfile();
      setSuccessMsg(t('profile.personalUpdatedToast'));
    } catch {
      setErrorMsg(t('profile.personalUpdateError'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFarmerWorkspace = async (payload: {
    farm_name: string;
    farm_size: string;
    location: string;
    latitude?: number | null;
    longitude?: number | null;
    organic_certified: boolean;
    description: string;
  }) => {
    if (!user) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateFarmerProfile(farmerProfile?.id || user.id, payload);
      await queryClient.invalidateQueries({ queryKey: ['edit-farmer-profile'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-profile'] });
      setSuccessMsg(t('profile.farmUpdatedToast'));
    } catch {
      setErrorMsg(t('profile.farmUpdateError'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBuyerWorkspace = async (payload: {
    company_name: string;
    delivery_address: string;
    preferences: string;
  }) => {
    if (!user) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (buyerProfile?.id) {
        await updateBuyerProfileApi(buyerProfile.id, payload);
      } else {
        await createBuyerProfileApi(payload);
      }
      await queryClient.invalidateQueries({ queryKey: ['edit-buyer-profile'] });
      setSuccessMsg(t('profile.buyerUpdatedToast'));
    } catch {
      setErrorMsg(t('profile.buyerUpdateError'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangeEmail = async () => {
    if (!newEmail.trim() || !newEmail.includes('@')) {
      setErrorMsg(t('validation.emailInvalid'));
      return;
    }
    if (!emailPassword) {
      setErrorMsg(t('profile.emailConfirmPasswordRequired'));
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await changeEmailApi({
        new_email: newEmail.trim(),
        password: emailPassword,
      });
      setEmailPassword('');
      await refreshProfile();
      setSuccessMsg(res.detail || t('profile.changeEmailSuccess'));
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setErrorMsg(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('profile.emailUpdateFailed')
      );
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('profile.editProfileTitle')} showBack />
        <EmptyState
          icon={<UserIcon size={36} color={colors.brand.text} />}
          title={t('common.signInRequired')}
          description={t('profile.editProfileSignInDesc')}
          actionTitle={t('nav.signIn')}
          onAction={() => router.replace('/(auth)/login')}
        />
      </View>
    );
  }

  const displayName =
    user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title={t('profile.editProfileTitle')}
        subtitle={isFarmer ? t('profile.editProfileFarmerSub') : t('profile.editProfileBuyerSub')}
        showBack
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 36 },
        ]}
      >
        {/* Instagram-Style Centered Profile Picture Header */}
        <View style={styles.avatarHeaderBlock}>
          <TouchableOpacity
            onPress={handlePickAvatar}
            disabled={uploadingAvatar}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('profile.changeAvatarAria')}
            style={styles.avatarTapTarget}
          >
            <View
              style={[
                styles.avatarRing,
                { borderColor: colors.brand.primary },
              ]}
            >
              <Avatar
                src={user.profile_picture}
                name={displayName}
                size={80}
                badge={
                  <View
                    style={[
                      styles.cameraBadge,
                      {
                        backgroundColor: colors.brand.primary,
                        borderColor: colors.background.main,
                      },
                    ]}
                  >
                    <Camera size={13} color={colors.text.onPrimary} strokeWidth={2.3} />
                  </View>
                }
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePickAvatar}
            disabled={uploadingAvatar}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 12, right: 12 }}
          >
            <AppText variant="bodySmall" weight="bold" color={colors.brand.text}>
              {uploadingAvatar ? t('profile.uploadingPhoto') : t('profile.editPictureOrAvatar')}
            </AppText>
          </TouchableOpacity>

          <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
            {displayName} • {user.email}
          </AppText>
        </View>

        <SegmentedControl
          tabs={[
            { key: 'personal', label: t('profile.tabPersonal') },
            { key: 'workspace', label: isFarmer ? t('profile.tabFarmSetup') : t('profile.tabDeliveryInfo') },
            { key: 'email', label: t('profile.tabEmail') },
          ]}
          activeTab={tab}
          onTabChange={(k) => {
            setErrorMsg(null);
            setSuccessMsg(null);
            setTab(k as ProfileTab);
          }}
        />

        {errorMsg ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.status.dangerMuted,
                borderColor: colors.status.danger,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText variant="bodySmall" color={colors.status.dangerText}>
              {errorMsg}
            </AppText>
          </View>
        ) : null}

        {successMsg ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.brand.soft,
                borderColor: colors.brand.primary,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText variant="bodySmall" color={colors.brand.text} weight="semibold">
              {successMsg}
            </AppText>
          </View>
        ) : null}

        {tab === 'personal' ? (
          <AppCard variant="elevated" padding="lg" style={styles.formCard}>
            <View style={styles.rowTwo}>
              <View style={styles.flexOne}>
                <AppInput
                  label={t('auth.firstNameLabel')}
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder={t('auth.firstNameLabel')}
                />
              </View>
              <View style={styles.flexOne}>
                <AppInput
                  label={t('auth.lastNameLabel')}
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder={t('auth.lastNameLabel')}
                />
              </View>
            </View>

            <AppInput
              label={t('auth.phoneLabel')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder={t('auth.phonePlaceholder')}
            />

            <AppInput
              label={t('profile.addressLabel')}
              value={address}
              onChangeText={setAddress}
              multiline
              numberOfLines={2}
              placeholder={t('profile.addressShortPlaceholder')}
            />

            <View style={styles.genderSection}>
              <AppText variant="label" weight="semibold" color={colors.text.secondary}>
                {t('gender.label')}
              </AppText>
              <View style={styles.genderRow}>
                {GENDERS.map((g) => {
                  const active = gender === g.id;
                  return (
                    <TouchableOpacity
                      key={g.id}
                      onPress={() => setGender(g.id)}
                      style={[
                        styles.genderChip,
                        {
                          borderRadius: radius.full,
                          backgroundColor: active
                            ? colors.brand.primary
                            : colors.background.container,
                          borderColor: active
                            ? colors.brand.primary
                            : colors.border.subtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="label"
                        weight="semibold"
                        color={active ? colors.text.onPrimary : colors.text.secondary}
                      >
                        {t(g.labelKey)}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <PrimaryButton
              title={t('profile.savePersonalInfoBtn')}
              loading={saving}
              onPress={handleSavePersonal}
              fullWidth
            />
          </AppCard>
        ) : tab === 'workspace' ? (
          isFarmer ? (
            <FarmerWorkspaceCard
              key={farmerProfile?.id ?? 'farmer-init'}
              initial={farmerProfile}
              saving={saving}
              onSave={handleSaveFarmerWorkspace}
            />
          ) : (
            <BuyerWorkspaceCard
              key={buyerProfile?.id ?? 'buyer-init'}
              initial={buyerProfile ?? undefined}
              saving={saving}
              onSave={handleSaveBuyerWorkspace}
            />
          )
        ) : (
          <AppCard variant="elevated" padding="lg" style={styles.formCard}>
            <AppInput
              label={t('profile.currentEmailLabel')}
              value={user.email}
              editable={false}
            />
            <AppInput
              label={t('profile.newEmailLabel')}
              value={newEmail}
              onChangeText={setNewEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder={t('profile.newEmailPlaceholder')}
            />
            <AppInput
              label={t('auth.confirmPasswordLabel')}
              value={emailPassword}
              onChangeText={setEmailPassword}
              secureTextEntry
              placeholder={t('profile.currentPasswordPlaceholder')}
            />
            <PrimaryButton
              title={t('profile.updateEmailBtn')}
              loading={saving}
              onPress={handleChangeEmail}
              fullWidth
            />
            <SecondaryButton
              title={t('profile.verifyEmailWithTokenBtn')}
              onPress={() => router.push('/(auth)/verify-email-change' as Href)}
              fullWidth
            />
          </AppCard>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FarmerWorkspaceCard({
  initial,
  saving,
  onSave,
}: {
  initial?: FarmerProfile;
  saving: boolean;
  onSave: (data: {
    farm_name: string;
    farm_size: string;
    location: string;
    latitude?: number | null;
    longitude?: number | null;
    organic_certified: boolean;
    description: string;
  }) => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [farmName, setFarmName] = useState(initial?.farm_name || '');
  const [farmSize, setFarmSize] = useState(initial?.farm_size || '');
  const [farmLocation, setFarmLocation] = useState(initial?.location || '');
  const [latitudeInput, setLatitudeInput] = useState(
    initial?.latitude !== undefined && initial?.latitude !== null
      ? String(initial.latitude)
      : ''
  );
  const [longitudeInput, setLongitudeInput] = useState(
    initial?.longitude !== undefined && initial?.longitude !== null
      ? String(initial.longitude)
      : ''
  );
  const [coordError, setCoordError] = useState<string | null>(null);
  const [organicCertified, setOrganicCertified] = useState(
    Boolean(initial?.organic_certified)
  );
  const [farmDescription, setFarmDescription] = useState(initial?.description || '');

  const handlePressSave = () => {
    const latStr = latitudeInput.trim();
    const lngStr = longitudeInput.trim();
    if (Boolean(latStr) !== Boolean(lngStr)) {
      setCoordError(t('validation.coordsPairClear'));
      return;
    }
    let latVal: number | null = null;
    let lngVal: number | null = null;
    if (latStr && lngStr) {
      latVal = Number(latStr);
      lngVal = Number(lngStr);
      if (
        !Number.isFinite(latVal) ||
        latVal < -90 ||
        latVal > 90 ||
        !Number.isFinite(lngVal) ||
        lngVal < -180 ||
        lngVal > 180
      ) {
        setCoordError(t('validation.coordsRangeShort'));
        return;
      }
    }
    setCoordError(null);
    onSave({
      farm_name: farmName.trim(),
      farm_size: farmSize.trim(),
      location: farmLocation.trim(),
      latitude: latVal,
      longitude: lngVal,
      organic_certified: organicCertified,
      description: farmDescription.trim(),
    });
  };

  return (
    <AppCard variant="elevated" padding="lg" style={styles.formCard}>
      <View
        style={{
          padding: 12,
          borderRadius: 12,
          marginBottom: 12,
          borderWidth: 1,
          borderColor:
            initial?.verification_status === 'verified'
              ? colors.brand.primary
              : initial?.verification_status === 'rejected'
              ? colors.status.danger
              : colors.border.subtle,
          backgroundColor:
            initial?.verification_status === 'verified'
              ? colors.brand.soft
              : initial?.verification_status === 'rejected'
              ? colors.status.dangerMuted
              : colors.background.container,
        }}
      >
        <AppText
          variant="bodySmall"
          weight="bold"
          color={
            initial?.verification_status === 'verified'
              ? colors.brand.text
              : initial?.verification_status === 'rejected'
              ? colors.status.dangerText
              : colors.text.primary
          }
        >
          {initial?.verification_status === 'verified'
            ? t('profile.farmerVerifiedTitle')
            : initial?.verification_status === 'rejected'
            ? t('profile.farmerRejectedTitle')
            : t('profile.farmerPendingTitle')}
        </AppText>
        <AppText variant="caption" color={colors.text.secondary} style={{ marginTop: 4 }}>
          {initial?.verification_status === 'verified'
            ? t('profile.farmerVerifiedDesc')
            : initial?.verification_status === 'rejected'
            ? initial?.verification_notes || t('profile.farmerRejectedFallback')
            : t('profile.farmerPendingDesc')}
        </AppText>
      </View>

      <AppInput
        label={t('profile.farmNameLabel')}
        value={farmName}
        onChangeText={setFarmName}
        placeholder={t('profile.farmNamePlaceholder')}
      />
      <AppInput
        label={t('profile.farmSizeLabel')}
        value={farmSize}
        onChangeText={setFarmSize}
        placeholder={t('profile.farmSizePlaceholderMobile')}
      />
      <AppInput
        label={t('profile.farmLocationLabel')}
        value={farmLocation}
        onChangeText={setFarmLocation}
        placeholder={t('profile.farmLocationShortPlaceholder')}
      />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={styles.flexOne}>
          <AppInput
            label={t('profile.latitudeOptionalLabel')}
            value={latitudeInput}
            onChangeText={(text) => {
              setLatitudeInput(text);
              if (coordError) setCoordError(null);
            }}
            keyboardType="numeric"
            placeholder={t('profile.latitudeShortPlaceholder')}
          />
        </View>
        <View style={styles.flexOne}>
          <AppInput
            label={t('profile.longitudeOptionalLabel')}
            value={longitudeInput}
            onChangeText={(text) => {
              setLongitudeInput(text);
              if (coordError) setCoordError(null);
            }}
            keyboardType="numeric"
            placeholder={t('profile.longitudeShortPlaceholder')}
          />
        </View>
      </View>
      {coordError ? (
        <AppText variant="caption" color={colors.status.danger}>
          {coordError}
        </AppText>
      ) : null}
      <View style={styles.switchRow}>
        <View style={styles.flexOne}>
          <AppText variant="body" weight="semibold">
            {t('profile.organicClaimMobileLabel')}
          </AppText>
          <AppText variant="caption" color={colors.text.secondary}>
            {t('profile.organicClaimMobileDesc')}
          </AppText>
        </View>
        <Switch
          value={organicCertified}
          onValueChange={setOrganicCertified}
          trackColor={{ false: colors.border.strong, true: colors.brand.primary }}
          thumbColor={colors.background.surface}
        />
      </View>
      <AppInput
        label={t('profile.farmStoryShortLabel')}
        value={farmDescription}
        onChangeText={setFarmDescription}
        multiline
        numberOfLines={3}
        placeholder={t('profile.farmStoryMobilePlaceholder')}
        style={styles.multiline}
      />
      <PrimaryButton
        title={t('profile.saveFarmDetailsBtn')}
        loading={saving}
        onPress={handlePressSave}
        fullWidth
      />
    </AppCard>
  );
}

function BuyerWorkspaceCard({
  initial,
  saving,
  onSave,
}: {
  initial?: BuyerProfile;
  saving: boolean;
  onSave: (data: {
    company_name: string;
    delivery_address: string;
    preferences: string;
  }) => void;
}) {
  const { t } = useI18n();
  const [companyName, setCompanyName] = useState(initial?.company_name || '');
  const [deliveryAddress, setDeliveryAddress] = useState(initial?.delivery_address || '');
  const [preferences, setPreferences] = useState(initial?.preferences || '');

  return (
    <AppCard variant="elevated" padding="lg" style={styles.formCard}>
      <AppInput
        label={t('profile.defaultDeliveryAddressLabel')}
        value={deliveryAddress}
        onChangeText={setDeliveryAddress}
        multiline
        numberOfLines={3}
        placeholder={t('profile.defaultDeliveryMobilePlaceholder')}
        style={styles.multiline}
      />
      <AppInput
        label={t('profile.businessKitchenLabel')}
        value={companyName}
        onChangeText={setCompanyName}
        placeholder={t('profile.businessKitchenPlaceholder')}
      />
      <AppInput
        label={t('profile.cropPrefsMobileLabel')}
        value={preferences}
        onChangeText={setPreferences}
        placeholder={t('profile.cropPrefsMobilePlaceholder')}
      />
      <PrimaryButton
        title={t('profile.saveBuyerSettingsBtn')}
        loading={saving}
        onPress={() =>
          onSave({
            company_name: companyName.trim(),
            delivery_address: deliveryAddress.trim(),
            preferences: preferences.trim(),
          })
        }
        fullWidth
      />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  avatarHeaderBlock: {
    alignItems: 'center',
    paddingVertical: 6,
    gap: 6,
  },
  avatarTapTarget: {
    marginBottom: 2,
  },
  avatarRing: {
    padding: 3,
    borderRadius: 48,
    borderWidth: 2,
  },
  cameraBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  banner: {
    padding: 12,
    borderWidth: 1,
  },
  formCard: {
    gap: 12,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  genderSection: {
    gap: 6,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderWidth: 1,
    minHeight: 40,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  multiline: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
});
