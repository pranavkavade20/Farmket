import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Leaf, Package, Trash2, X } from 'lucide-react-native';
import {
  Category,
  createProduct,
  deleteProductImage,
  fetchCategories,
  fetchProductDetail,
  Product,
  ProductUnit,
  updateProduct,
  uploadProductImage,
} from '../../api/products';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
  PrimaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const UNITS: ProductUnit[] = ['kg', 'g', 'l', 'unit', 'dozen'];

interface LocalPhoto {
  uri: string;
  name: string;
  type: string;
}

export default function FarmerProductFormScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const isEditing = Boolean(slug);
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const { data: existingProduct, isLoading: loadingProduct } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProductDetail(slug!),
    enabled: Boolean(slug),
  });

  if (!user || user.user_type !== 'farmer') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Produce Listing" showBack />
        <EmptyState
          icon={<Package size={36} color={colors.brand.text} />}
          title="Farmer Access Required"
          description="Only registered farmers can create or modify farm listings."
          actionTitle="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  if (isEditing && loadingProduct && !existingProduct) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Edit Produce" showBack />
        <LoadingState message="Loading product details..." />
      </View>
    );
  }

  return (
    <FarmerProductFormEditor
      key={existingProduct?.slug ?? slug ?? 'new'}
      slug={slug}
      existingProduct={existingProduct}
      categories={categories}
    />
  );
}

interface EditorProps {
  slug?: string;
  existingProduct?: Product;
  categories: Category[];
}

function FarmerProductFormEditor({ slug, existingProduct, categories }: EditorProps) {
  const isEditing = Boolean(slug);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();

  const initialCategoryId = existingProduct
    ? typeof existingProduct.category === 'object' && existingProduct.category
      ? existingProduct.category.id
      : typeof existingProduct.category === 'number'
      ? existingProduct.category
      : null
    : null;

  const [name, setName] = useState(existingProduct?.name || '');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    initialCategoryId
  );
  const [price, setPrice] = useState(
    existingProduct?.price !== undefined ? String(existingProduct.price) : ''
  );
  const [unit, setUnit] = useState<ProductUnit>(
    (existingProduct?.unit as ProductUnit) || 'kg'
  );
  const [stockQty, setStockQty] = useState(
    existingProduct?.stock_quantity !== undefined
      ? String(existingProduct.stock_quantity)
      : '25'
  );
  const [minimumOrder, setMinimumOrder] = useState(
    existingProduct?.minimum_order !== undefined
      ? String(existingProduct.minimum_order)
      : '1'
  );
  const [harvestDate, setHarvestDate] = useState(existingProduct?.harvest_date || '');
  const [harvestGrade, setHarvestGrade] = useState<'' | 'grade_a' | 'grade_b' | 'heirloom'>(
    (existingProduct?.harvest_grade as '' | 'grade_a' | 'grade_b' | 'heirloom') || ''
  );
  const [shelfLifeDays, setShelfLifeDays] = useState(
    existingProduct?.shelf_life_days != null ? String(existingProduct.shelf_life_days) : ''
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    existingProduct?.low_stock_threshold != null ? String(existingProduct.low_stock_threshold) : '5'
  );
  const [harvestLotCode, setHarvestLotCode] = useState(existingProduct?.harvest_lot_code || '');
  const [storageTip, setStorageTip] = useState(existingProduct?.storage_tip || '');
  const [description, setDescription] = useState(existingProduct?.description || '');
  const [isOrganic, setIsOrganic] = useState(
    existingProduct ? Boolean(existingProduct.is_organic) : true
  );
  const [isAvailable, setIsAvailable] = useState(
    existingProduct ? Boolean(existingProduct.is_available) : true
  );

  const [pendingPhotos, setPendingPhotos] = useState<LocalPhoto[]>([]);
  const [deleteImageId, setDeleteImageId] = useState<number | null>(null);
  const [deletingImage, setDeletingImage] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setFormError('Photo library permission is needed to attach produce photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });
    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      const fileName = asset.fileName || `produce-${Date.now()}.jpg`;
      setPendingPhotos((prev) => [
        ...prev,
        {
          uri: asset.uri,
          name: fileName,
          type: asset.mimeType || 'image/jpeg',
        },
      ]);
      setFormError(null);
    }
  };

  const handleConfirmDeleteImage = async () => {
    if (!slug || deleteImageId === null) return;
    setDeletingImage(true);
    try {
      await deleteProductImage(slug, deleteImageId);
      await queryClient.invalidateQueries({ queryKey: ['product', slug] });
      setDeleteImageId(null);
    } catch {
      setFormError('Could not remove image right now.');
    } finally {
      setDeletingImage(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setFormError('Produce name is required.');
      return;
    }
    const priceNum = Number(price);
    const stockNum = Number(stockQty);
    const minOrderNum = Math.max(1, Number(minimumOrder) || 1);

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError('Enter a valid selling price greater than 0.');
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setFormError('Stock quantity cannot be negative.');
      return;
    }
    if (!description.trim()) {
      setFormError('Provide a short description of freshness, grade, or origin.');
      return;
    }
    if (harvestDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(harvestDate.trim())) {
      setFormError('Harvest date must follow YYYY-MM-DD format.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const shelfLifeNum = shelfLifeDays.trim() ? Number(shelfLifeDays) : null;
      if (shelfLifeNum !== null && (!Number.isInteger(shelfLifeNum) || shelfLifeNum < 1 || shelfLifeNum > 365)) {
        setFormError('Shelf life must be a whole number between 1 and 365 days.');
        return;
      }
      const thresholdNum = Math.max(0, Math.floor(Number(lowStockThreshold) || 0));

      const payload = {
        name: name.trim(),
        category: selectedCategoryId,
        price: priceNum,
        unit,
        stock_quantity: Math.floor(stockNum),
        minimum_order: Math.floor(minOrderNum),
        harvest_date: harvestDate.trim() || null,
        harvest_grade: harvestGrade,
        shelf_life_days: shelfLifeNum,
        low_stock_threshold: thresholdNum,
        harvest_lot_code: harvestLotCode.trim(),
        storage_tip: storageTip.trim(),
        description: description.trim(),
        is_organic: isOrganic,
        is_available: isAvailable,
      };

      const saved =
        isEditing && slug
          ? await updateProduct(slug, payload)
          : await createProduct(payload);

      const existingImageCount = existingProduct?.images?.length ?? 0;
      for (let i = 0; i < pendingPhotos.length; i += 1) {
        await uploadProductImage(
          saved.slug,
          pendingPhotos[i],
          existingImageCount === 0 && i === 0
        );
      }

      await queryClient.invalidateQueries({ queryKey: ['farmer-products'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-products-preview'] });
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      if (slug) {
        await queryClient.invalidateQueries({ queryKey: ['product', slug] });
      }
      router.back();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setFormError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          'Unable to save produce listing. Please verify all fields.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title={isEditing ? 'Edit Produce' : 'Add Farm Produce'}
        subtitle={isEditing ? existingProduct?.name : 'List harvest for buyers & pre-bookings'}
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
            <AppText variant="bodySmall" color={colors.status.dangerText} weight="medium">
              {formError}
            </AppText>
          </View>
        ) : null}

        {/* Photos Card */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <View style={styles.photoHeader}>
            <View style={styles.flexOne}>
              <AppText variant="h3" weight="bold">
                Produce Photos
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                Clear daylight harvest photos boost buyer trust
              </AppText>
            </View>
            <TouchableOpacity
              onPress={handlePickPhoto}
              style={[
                styles.addPhotoBtn,
                {
                  backgroundColor: colors.brand.soft,
                  borderColor: colors.brand.primary,
                  borderRadius: radius.full,
                },
              ]}
            >
              <Camera size={16} color={colors.brand.text} />
              <AppText variant="label" weight="bold" color={colors.brand.text}>
                Add Photo
              </AppText>
            </TouchableOpacity>
          </View>

          {(existingProduct?.images?.length || 0) + pendingPhotos.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photosRow}
            >
              {(existingProduct?.images || []).map((img) => (
                <View key={`ex-${img.id}`} style={styles.photoBox}>
                  <Image
                    source={{ uri: img.image }}
                    style={[styles.photoImg, { borderRadius: radius.lg }]}
                  />
                  {img.is_primary ? (
                    <View style={styles.primaryTag}>
                      <AppBadge label="Primary" variant="brand" size="xs" />
                    </View>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => setDeleteImageId(img.id)}
                    accessibilityLabel="Delete existing photo"
                    style={[styles.removePhotoBtn, { backgroundColor: colors.status.danger }]}
                  >
                    <Trash2 size={12} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}

              {pendingPhotos.map((photo, index) => (
                <View key={`pending-${index}`} style={styles.photoBox}>
                  <Image
                    source={{ uri: photo.uri }}
                    style={[styles.photoImg, { borderRadius: radius.lg }]}
                  />
                  <View style={styles.primaryTag}>
                    <AppBadge label="New" variant="info" size="xs" />
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      setPendingPhotos((prev) => prev.filter((_, idx) => idx !== index))
                    }
                    accessibilityLabel="Remove pending photo"
                    style={[styles.removePhotoBtn, { backgroundColor: colors.text.primary }]}
                  >
                    <X size={12} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          ) : (
            <TouchableOpacity
              onPress={handlePickPhoto}
              style={[
                styles.emptyPhotoBox,
                {
                  borderColor: colors.border.strong,
                  backgroundColor: colors.background.container,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <Leaf size={26} color={colors.brand.text} />
              <AppText variant="bodySmall" color={colors.text.secondary}>
                Tap to select produce images from your gallery
              </AppText>
            </TouchableOpacity>
          )}
        </AppCard>

        {/* Core Product Details */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <AppText variant="h3" weight="bold">
            Harvest Details
          </AppText>

          <AppInput
            label="Produce Title"
            placeholder="e.g., Fresh Alphonso Mangoes or Vine Tomatoes"
            value={name}
            onChangeText={setName}
          />

          <View style={styles.fieldBlock}>
            <AppText variant="label" weight="semibold" color={colors.text.secondary}>
              Category
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {categories.map((cat) => {
                const selected = selectedCategoryId === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setSelectedCategoryId(cat.id)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.full,
                        backgroundColor: selected
                          ? colors.brand.primary
                          : colors.background.container,
                        borderColor: selected
                          ? colors.brand.primary
                          : colors.border.subtle,
                      },
                    ]}
                  >
                    <AppText
                      variant="label"
                      weight="semibold"
                      color={selected ? colors.text.onPrimary : colors.text.secondary}
                    >
                      {cat.name}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.rowTwo}>
            <View style={styles.flexOne}>
              <AppInput
                label="Price (₹)"
                placeholder="80"
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.flexOne}>
              <AppInput
                label="Stock Quantity"
                placeholder="50"
                value={stockQty}
                onChangeText={setStockQty}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <AppText variant="label" weight="semibold" color={colors.text.secondary}>
              Selling Unit
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {UNITS.map((u) => {
                const selected = unit === u;
                return (
                  <TouchableOpacity
                    key={u}
                    onPress={() => setUnit(u)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.full,
                        backgroundColor: selected
                          ? colors.brand.primary
                          : colors.background.container,
                        borderColor: selected
                          ? colors.brand.primary
                          : colors.border.subtle,
                      },
                    ]}
                  >
                    <AppText
                      variant="label"
                      weight="bold"
                      color={selected ? colors.text.onPrimary : colors.text.secondary}
                    >
                      per {u}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.rowTwo}>
            <View style={styles.flexOne}>
              <AppInput
                label="Minimum Order"
                placeholder="1"
                value={minimumOrder}
                onChangeText={setMinimumOrder}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.flexOne}>
              <AppInput
                label="Harvest Date"
                placeholder="YYYY-MM-DD"
                value={harvestDate}
                onChangeText={setHarvestDate}
              />
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <AppText variant="label" weight="semibold" color={colors.text.secondary}>
              Harvest Grade (optional)
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {(
                [
                  { value: '', label: 'Standard' },
                  { value: 'grade_a', label: 'Grade A' },
                  { value: 'grade_b', label: 'Grade B' },
                  { value: 'heirloom', label: 'Heirloom' },
                ] as const
              ).map((opt) => {
                const selected = harvestGrade === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value || 'standard'}
                    onPress={() => setHarvestGrade(opt.value)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.full,
                        backgroundColor: selected
                          ? colors.brand.primary
                          : colors.background.container,
                        borderColor: selected
                          ? colors.brand.primary
                          : colors.border.subtle,
                      },
                    ]}
                  >
                    <AppText
                      variant="label"
                      weight="bold"
                      color={selected ? colors.text.onPrimary : colors.text.secondary}
                    >
                      {opt.label}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.rowTwo}>
            <View style={styles.flexOne}>
              <AppInput
                label="Low-Stock Threshold"
                placeholder="5"
                value={lowStockThreshold}
                onChangeText={setLowStockThreshold}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.flexOne}>
              <AppInput
                label="Shelf Life (Days)"
                placeholder="e.g. 7"
                value={shelfLifeDays}
                onChangeText={setShelfLifeDays}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.rowTwo}>
            <View style={styles.flexOne}>
              <AppInput
                label="Harvest Lot Code"
                placeholder="e.g. LOT-2026-A1"
                value={harvestLotCode}
                onChangeText={setHarvestLotCode}
              />
            </View>
            <View style={styles.flexOne}>
              <AppInput
                label="Storage Tip"
                placeholder="e.g. Store in cool dry place"
                value={storageTip}
                onChangeText={setStorageTip}
              />
            </View>
          </View>

          <AppInput
            label="Description"
            placeholder="Describe cultivation method, sweetness/grade, harvest timing, and packaging..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            style={styles.multiline}
          />
        </AppCard>

        {/* Visibility & Organic Switches */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <View style={styles.switchRow}>
            <View style={styles.flexOne}>
              <AppText variant="body" weight="bold">
                100% Organic Grown
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                Highlight organic badge to health-conscious buyers
              </AppText>
            </View>
            <Switch
              value={isOrganic}
              onValueChange={setIsOrganic}
              trackColor={{ false: colors.border.strong, true: colors.brand.primary }}
              thumbColor={colors.background.surface}
            />
          </View>

          <View
            style={[
              styles.switchRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.border.subtle,
                paddingTop: 12,
              },
            ]}
          >
            <View style={styles.flexOne}>
              <AppText variant="body" weight="bold">
                Visible in Marketplace
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                Buyers can browse and place orders immediately
              </AppText>
            </View>
            <Switch
              value={isAvailable}
              onValueChange={setIsAvailable}
              trackColor={{ false: colors.border.strong, true: colors.brand.primary }}
              thumbColor={colors.background.surface}
            />
          </View>
        </AppCard>

        <PrimaryButton
          title={
            submitting
              ? 'Saving Listing...'
              : isEditing
              ? 'Save Produce Updates'
              : 'Publish Farm Produce'
          }
          size="lg"
          loading={submitting}
          onPress={handleSave}
          fullWidth
        />
      </ScrollView>

      <ConfirmationDialog
        visible={deleteImageId !== null}
        title="Remove photo?"
        description="This image will be permanently deleted from your listing."
        confirmLabel="Remove"
        destructive
        loading={deletingImage}
        onConfirm={handleConfirmDeleteImage}
        onCancel={() => setDeleteImageId(null)}
      />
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
  photoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
  addPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 38,
  },
  photosRow: {
    gap: 10,
    paddingVertical: 4,
  },
  photoBox: {
    width: 96,
    height: 96,
    position: 'relative',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  primaryTag: {
    position: 'absolute',
    left: 6,
    bottom: 6,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPhotoBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fieldBlock: {
    gap: 6,
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
