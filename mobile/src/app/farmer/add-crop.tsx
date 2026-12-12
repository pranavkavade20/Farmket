import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Leaf, Sprout } from 'lucide-react-native';
import { createCrop, CropStageType, fetchCrops } from '../../api/crops';
import { fetchProducts, Product } from '../../api/products';
import {
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  EmptyState,
  LoadingState,
  PrimaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const INITIAL_STAGES: { key: CropStageType; label: string }[] = [
  { key: 'PLANTED', label: 'Planted' },
  { key: 'GROWING', label: 'Growing' },
  { key: 'NEAR_HARVEST', label: 'Near Harvest' },
];

function addDaysIso(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
}

export default function AddCropScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sowingDate, setSowingDate] = useState(() => addDaysIso(0));
  const [harvestDate, setHarvestDate] = useState(() => addDaysIso(45));
  const [expectedQty, setExpectedQty] = useState('100');
  const [prebookCutoffDays, setPrebookCutoffDays] = useState('0');
  const [stage, setStage] = useState<CropStageType>('PLANTED');
  const [organic, setOrganic] = useState(true);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isFarmer = user?.user_type === 'farmer';

  const { data: productsRes, isLoading: loadingProducts } = useQuery({
    queryKey: ['farmer-products', user?.id],
    queryFn: () => fetchProducts({ farmer: user?.id, limit: 100 }),
    enabled: Boolean(user && isFarmer),
  });

  const { data: cropsRes } = useQuery({
    queryKey: ['farmer-crops', user?.id],
    queryFn: () => fetchCrops({ farmer: user?.id }),
    enabled: Boolean(user && isFarmer),
  });

  const products = useMemo(() => productsRes?.results ?? [], [productsRes]);
  const activeCropProductIds = useMemo(() => {
    const ids = new Set<number>();
    for (const c of cropsRes?.results ?? []) {
      if (c.product && c.stage !== 'HARVESTED') {
        ids.add(c.product);
      }
    }
    return ids;
  }, [cropsRes]);

  const selectableProducts = useMemo(
    () => products.filter((p) => !activeCropProductIds.has(p.id)),
    [products, activeCropProductIds]
  );

  const handleSelectProduct = (prod: Product) => {
    setSelectedProduct(prod);
    setOrganic(Boolean(prod.is_organic));
    setFormError(null);
  };

  const handleSubmit = async () => {
    if (!selectedProduct) {
      setFormError('Select a produce listing to link this crop batch to.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sowingDate.trim())) {
      setFormError('Sowing date must follow YYYY-MM-DD format.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(harvestDate.trim())) {
      setFormError('Expected harvest date must follow YYYY-MM-DD format.');
      return;
    }
    const qtyNum = Number(expectedQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError('Expected yield quantity must be greater than 0.');
      return;
    }
    const cutoffNum = Number(prebookCutoffDays || 0);
    if (!Number.isInteger(cutoffNum) || cutoffNum < 0 || cutoffNum > 60) {
      setFormError('Pre-book cutoff days must be between 0 and 60.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      await createCrop({
        product: selectedProduct.id,
        sowing_date: sowingDate.trim(),
        expected_harvest_date: harvestDate.trim(),
        expected_quantity: qtyNum,
        prebook_cutoff_days: cutoffNum,
        stage,
        organic,
        notes: notes.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ['farmer-crops'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-crops-preview'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-products'] });
      router.back();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setFormError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          'Could not create crop tracking batch. Check dates and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Add Crop Batch" showBack />
        <EmptyState
          icon={<Sprout size={36} color={colors.brand.text} />}
          title="Farmer Workspace Only"
          description="Only farmers can create crop lifecycle records."
          actionTitle="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title="Track New Crop Batch"
        subtitle="Enable harvest progress & buyer pre-bookings"
        showBack
      />

      {loadingProducts ? (
        <LoadingState message="Loading your farm produce catalog..." />
      ) : selectableProducts.length === 0 ? (
        <EmptyState
          icon={<Leaf size={36} color={colors.brand.text} />}
          title={
            products.length === 0
              ? 'Create a produce listing first'
              : 'All produce listings are already tracked'
          }
          description={
            products.length === 0
              ? 'Add a produce listing first, then link its sowing & expected harvest cycle here.'
              : 'Every active product already has a live crop batch running.'
          }
          actionTitle={products.length === 0 ? 'Add Produce Listing' : 'Go Back'}
          onAction={() =>
            products.length === 0
              ? router.replace('/farmer/product-form')
              : router.back()
          }
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 32 },
          ]}
        >
          {formError ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderColor: colors.status.danger,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText variant="bodySmall" color={colors.status.dangerText}>
                {formError}
              </AppText>
            </View>
          ) : null}

          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              1. Link to Produce Listing
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              Choose which product buyers will see live harvest progress on
            </AppText>

            <View style={styles.productsWrap}>
              {selectableProducts.map((prod) => {
                const chosen = selectedProduct?.id === prod.id;
                return (
                  <TouchableOpacity
                    key={prod.id}
                    onPress={() => handleSelectProduct(prod)}
                    style={[
                      styles.prodChip,
                      {
                        borderRadius: radius.lg,
                        backgroundColor: chosen
                          ? colors.brand.primary
                          : colors.background.container,
                        borderColor: chosen
                          ? colors.brand.primary
                          : colors.border.subtle,
                      },
                    ]}
                  >
                    <AppText
                      variant="label"
                      weight="bold"
                      color={chosen ? colors.text.onPrimary : colors.text.primary}
                    >
                      {prod.name}
                    </AppText>
                    <AppText
                      variant="caption"
                      color={chosen ? colors.text.onPrimary : colors.text.secondary}
                    >
                      per {prod.unit}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </View>
          </AppCard>

          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              2. Schedule & Yield
            </AppText>

            <AppInput
              label="Sowing Date (YYYY-MM-DD)"
              value={sowingDate}
              onChangeText={setSowingDate}
              leftIcon={<Calendar size={17} color={colors.text.muted} />}
            />

            <View style={styles.quickDatesRow}>
              {[
                { label: 'Today', days: 0 },
                { label: '15d ago', days: -15 },
                { label: '30d ago', days: -30 },
              ].map((preset) => (
                <TouchableOpacity
                  key={preset.label}
                  onPress={() => setSowingDate(addDaysIso(preset.days))}
                  style={[
                    styles.datePill,
                    {
                      backgroundColor: colors.background.container,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText variant="caption" weight="semibold" color={colors.brand.text}>
                    {preset.label}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>

            <AppInput
              label="Expected Harvest Date (YYYY-MM-DD)"
              value={harvestDate}
              onChangeText={setHarvestDate}
              leftIcon={<Calendar size={17} color={colors.text.muted} />}
            />

            <View style={styles.quickDatesRow}>
              {[
                { label: '+30 days', days: 30 },
                { label: '+45 days', days: 45 },
                { label: '+60 days', days: 60 },
                { label: '+90 days', days: 90 },
              ].map((preset) => (
                <TouchableOpacity
                  key={preset.label}
                  onPress={() => setHarvestDate(addDaysIso(preset.days))}
                  style={[
                    styles.datePill,
                    {
                      backgroundColor: colors.background.container,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText variant="caption" weight="semibold" color={colors.brand.text}>
                    {preset.label}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>

            <AppInput
              label={`Expected Harvest Yield (${selectedProduct?.unit || 'kg'})`}
              value={expectedQty}
              onChangeText={setExpectedQty}
              keyboardType="decimal-pad"
              placeholder="100"
            />
          </AppCard>

          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              3. Stage & Notes
            </AppText>

            <View style={styles.stagesRow}>
              {INITIAL_STAGES.map((st) => {
                const active = stage === st.key;
                return (
                  <TouchableOpacity
                    key={st.key}
                    onPress={() => setStage(st.key)}
                    style={[
                      styles.stageChip,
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
                      {st.label}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.switchRow}>
              <View style={styles.flexOne}>
                <AppText variant="body" weight="semibold">
                  Organic Cultivation
                </AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  Cultivated without synthetic chemical pesticides
                </AppText>
              </View>
              <Switch
                value={organic}
                onValueChange={setOrganic}
                trackColor={{ false: colors.border.strong, true: colors.brand.primary }}
                thumbColor={colors.background.surface}
              />
            </View>

            <AppInput
              label="Pre-book Cutoff (Days Before Harvest)"
              placeholder="0"
              value={prebookCutoffDays}
              onChangeText={setPrebookCutoffDays}
              keyboardType="number-pad"
            />

            <AppInput
              label="Field & Cultivation Notes (Optional)"
              placeholder="Soil prep, irrigation method, variety notes..."
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              style={styles.multiline}
            />
          </AppCard>

          <PrimaryButton
            title={submitting ? 'Creating Crop Batch...' : 'Start Crop Tracking'}
            size="lg"
            loading={submitting}
            onPress={handleSubmit}
            fullWidth
          />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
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
  errorBanner: {
    padding: 12,
    borderWidth: 1,
  },
  sectionCard: {
    gap: 12,
  },
  productsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  prodChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 2,
  },
  quickDatesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -4,
  },
  datePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  stagesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stageChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  flexOne: {
    flex: 1,
  },
  multiline: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
});
