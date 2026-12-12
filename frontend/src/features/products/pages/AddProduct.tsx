import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth';
import { useSEO } from '@/hooks';
import type { Category, Product, ProductImage } from '@/types';
import {
  Alert,
  AppIcon,
  Button,
  Card,
  ConfirmDialog,
  DatePicker,
  ErrorState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Textarea,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { cn, extractApiErrorMessage, resolveMediaUrl } from '@/lib/utils';
import { AddProductSummaryCard } from '../components/AddProductSummaryCard';
import {
  HARVEST_GRADE_OPTIONS,
  PRODUCT_UNIT_OPTIONS,
  getDefaultProductListingValues,
  productListingSchema,
  validateProductImageFile,
  type ProductListingFormValues,
} from '../schemas/productSchemas';
import { productService } from '../services/productService';
import { getPrimaryProductImage } from '../utils/inventoryHelpers';

interface LoadState {
  settledKey: string;
  categories: Category[];
  product: Product | null;
  error: string | null;
}

const AddProduct: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const isEditMode = Boolean(slug);
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const isAuthenticated = Boolean(user);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useSEO({
    title: isEditMode ? 'Edit Produce Listing' : 'Add Produce Listing',
    description: isEditMode
      ? 'Update produce specifications, inventory stock, harvest schedule, and photos.'
      : 'Publish a new farm produce listing directly to the Farmket marketplace.',
  });

  const [reloadTick, setReloadTick] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>({
    settledKey: '',
    categories: [],
    product: null,
    error: null,
  });

  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newImagePreviewUrl, setNewImagePreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deletingGalleryImage, setDeletingGalleryImage] = useState<ProductImage | null>(null);
  const [deletingImageId, setDeletingImageId] = useState<number | null>(null);

  // Redirect non-farmers cleanly
  useEffect(() => {
    if (!authLoading && (!isAuthenticated || user?.user_type !== 'farmer')) {
      navigate('/dashboard', { replace: true });
    }
  }, [authLoading, isAuthenticated, user, navigate]);

  // Revoke object URL on replacement or unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (newImagePreviewUrl) {
        URL.revokeObjectURL(newImagePreviewUrl);
      }
    };
  }, [newImagePreviewUrl]);

  const canLoadForm = Boolean(!authLoading && isAuthenticated && user?.user_type === 'farmer');
  const fetchKey = canLoadForm ? `${isEditMode ? slug ?? '' : 'new'}|${reloadTick}` : 'blocked';
  const isFormLoading = canLoadForm && loadState.settledKey !== fetchKey;

  useEffect(() => {
    if (!canLoadForm) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const categoriesPromise = productService.getCategories();
        const productPromise = isEditMode && slug ? productService.getProduct(slug) : Promise.resolve(null);
        const [categoriesRes, productRes] = await Promise.all([categoriesPromise, productPromise]);

        if (cancelled) return;
        setLoadState({
          settledKey: fetchKey,
          categories: categoriesRes,
          product: productRes,
          error: null,
        });
      } catch (error) {
        if (cancelled) return;
        setLoadState((prev) => ({
          settledKey: fetchKey,
          categories: prev.categories,
          product: prev.product,
          error: extractApiErrorMessage(error, 'Failed to load product listing details.'),
        }));
      }
    };

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [canLoadForm, fetchKey, isEditMode, slug]);

  const defaultValues = useMemo(
    () => getDefaultProductListingValues(loadState.product),
    [loadState.product]
  );

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProductListingFormValues>({
    resolver: zodResolver(productListingSchema),
    values: defaultValues,
  });

  const watchedValues = useWatch({ control });

  const handleSelectImageFile = (file: File | null | undefined) => {
    if (!file) return;
    const validationError = validateProductImageFile(file);
    if (validationError) {
      setImageError(validationError);
      toast.error(validationError);
      return;
    }

    setImageError(null);
    setNewImageFile(file);
    setNewImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveSelectedImage = () => {
    setNewImageFile(null);
    setNewImagePreviewUrl(null);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleConfirmDeleteExistingImage = async () => {
    if (!slug || !deletingGalleryImage) return;
    setDeletingImageId(deletingGalleryImage.id);
    try {
      await productService.deleteProductImage(slug, deletingGalleryImage.id);
      setLoadState((prev) => ({
        ...prev,
        product: prev.product
          ? {
              ...prev.product,
              images: prev.product.images.filter((img) => img.id !== deletingGalleryImage.id),
            }
          : null,
      }));
      toast.success('Photo removed from listing gallery');
      setDeletingGalleryImage(null);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Failed to remove gallery photo.'));
    } finally {
      setDeletingImageId(null);
    }
  };

  const onInvalid = () => {
    if (!isEditMode && !newImageFile) {
      setImageError('Please upload a primary produce photo before publishing.');
    }
    toast.error('Please resolve the highlighted fields before continuing.');
  };

  const onSubmit = async (values: ProductListingFormValues) => {
    setSubmitError(null);

    if (!isEditMode && !newImageFile) {
      const msg = 'Please upload a primary produce photo before publishing.';
      setImageError(msg);
      toast.error(msg);
      return;
    }

    try {
      if (isEditMode && slug) {
        const updated = await productService.updateProduct(slug, {
          name: values.name,
          description: values.description,
          category: Number.parseInt(values.category, 10),
          price: values.price,
          unit: values.unit,
          stock_quantity: Number.parseInt(values.stock_quantity, 10),
          minimum_order: Number.parseInt(values.minimum_order, 10),
          is_organic: values.is_organic,
          is_available: values.is_available,
          harvest_date: values.harvest_date || null,
          harvest_grade: values.harvest_grade,
          shelf_life_days: values.shelf_life_days ? Number.parseInt(values.shelf_life_days, 10) : null,
          low_stock_threshold: Number.parseInt(values.low_stock_threshold, 10),
          harvest_lot_code: values.harvest_lot_code,
          storage_tip: values.storage_tip,
        });

        if (newImageFile) {
          const imgData = new FormData();
          imgData.append('image', newImageFile);
          imgData.append('is_primary', 'true');
          await productService.uploadProductImage(updated.slug, imgData);
        }

        toast.success(`"${updated.name}" updated successfully`);
        navigate('/dashboard/products');
      } else {
        const formData = new FormData();
        formData.append('name', values.name);
        formData.append('description', values.description);
        formData.append('category', values.category);
        formData.append('price', values.price);
        formData.append('unit', values.unit);
        formData.append('stock_quantity', values.stock_quantity);
        formData.append('minimum_order', values.minimum_order);
        formData.append('is_organic', String(values.is_organic));
        formData.append('is_available', String(values.is_available));
        if (values.harvest_date) {
          formData.append('harvest_date', values.harvest_date);
        }
        if (values.harvest_grade) {
          formData.append('harvest_grade', values.harvest_grade);
        }
        if (values.shelf_life_days) {
          formData.append('shelf_life_days', values.shelf_life_days);
        }
        formData.append('low_stock_threshold', values.low_stock_threshold || '5');
        if (values.harvest_lot_code) {
          formData.append('harvest_lot_code', values.harvest_lot_code);
        }
        if (values.storage_tip) {
          formData.append('storage_tip', values.storage_tip);
        }
        if (newImageFile) {
          formData.append('image', newImageFile);
        }

        const created = await productService.createProduct(formData);
        if (newImageFile && (!created.images || created.images.length === 0)) {
          const imgData = new FormData();
          imgData.append('image', newImageFile);
          imgData.append('is_primary', 'true');
          await productService.uploadProductImage(created.slug, imgData);
        }

        toast.success(`"${created.name}" published to your inventory`);
        navigate('/dashboard/products');
      }
    } catch (error) {
      const message = extractApiErrorMessage(
        error,
        isEditMode ? 'Failed to update produce listing.' : 'Failed to create produce listing.'
      );
      setSubmitError(message);
      toast.error(message);
    }
  };

  if (authLoading || (user && user.user_type !== 'farmer')) {
    return (
      <WorkspacePage gap="sm">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 gap-[var(--space-6)] min-[840px]:grid-cols-12">
          <Skeleton className="h-[520px] min-[840px]:col-span-8" />
          <Skeleton className="h-[360px] min-[840px]:col-span-4" />
        </div>
      </WorkspacePage>
    );
  }

  if (isFormLoading) {
    return (
      <WorkspacePage gap="sm">
        <Skeleton className="h-16 w-80" />
        <div className="grid grid-cols-1 gap-[var(--space-6)] min-[840px]:grid-cols-12">
          <div className="min-[840px]:col-span-8 space-y-[var(--space-5)]">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
          <div className="min-[840px]:col-span-4">
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      </WorkspacePage>
    );
  }

  if (loadState.error) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title="Could not open produce editor"
            description={loadState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            action={
              <Link
                to="/dashboard/products"
                className="relative inline-flex min-h-[var(--size-control-h)] items-center justify-center rounded-[var(--radius-button)] border border-outline-variant bg-surface px-[var(--space-5)] py-[var(--space-2)] type-label text-on-surface hover:bg-surface-container transition-standard select-none whitespace-nowrap state focus-ring touch-target"
              >
                Back to Inventory
              </Link>
            }
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const categoryOptions = [
    { label: 'Select a category...', value: '' },
    ...loadState.categories.map((category) => ({
      label: category.name,
      value: String(category.id),
    })),
  ];

  const selectedCategoryName =
    loadState.categories.find((cat) => String(cat.id) === (watchedValues.category ?? ''))?.name ?? '';

  const primaryExistingImage = getPrimaryProductImage(loadState.product);
  const existingPreviewUrl = primaryExistingImage
    ? resolveMediaUrl(primaryExistingImage.image)
    : null;
  const activePreviewUrl = newImagePreviewUrl ?? existingPreviewUrl ?? null;

  return (
    <WorkspacePage>
      <PageHeader
          backLink={{ to: '/dashboard/products', label: 'Back to Inventory' }}
          title={isEditMode ? 'Edit Produce Listing' : 'Add Produce Listing'}
          description={
            isEditMode
              ? 'Update stock counts, pricing, harvest dates, or listing photos with live preview.'
              : 'Describe your harvest clearly so regional buyers can reserve or order directly.'
          }
        />

        {submitError && (
          <Alert variant="danger" title="Could not save listing">
            {submitError}
          </Alert>
        )}

        <form
          onSubmit={handleSubmit(onSubmit, onInvalid)}
          noValidate
          className="grid grid-cols-1 gap-[var(--space-6)] min-[840px]:grid-cols-12 items-start"
        >
          {/* Left Column: Structured Form Sections */}
          <div className="min-[840px]:col-span-8 space-y-[var(--space-5)]">
            {/* Section 1: Basic Produce Details */}
            <Card variant="outline" className="p-[var(--space-5)] space-y-[var(--space-4)] bg-surface-container-lowest">
              <div className="border-b border-outline-variant pb-[var(--space-3)]">
                <h2 className="type-title text-on-surface">1. Produce Identity</h2>
                <p className="mt-0.5 type-body-small text-on-surface-variant">
                  Give buyers a clear name, category, and harvest story.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
                <Input
                  label="Produce Name"
                  placeholder="e.g., Fresh Alphonso Mangoes"
                  error={errors.name?.message}
                  disabled={isSubmitting}
                  {...register('name')}
                />

                <Select
                  label="Category"
                  options={categoryOptions}
                  error={errors.category?.message}
                  disabled={isSubmitting}
                  {...register('category')}
                />
              </div>

              <Textarea
                label="Produce Description"
                rows={4}
                placeholder="Share variety, flavor profile, farming method, and freshness notes..."
                error={errors.description?.message}
                helperText="Minimum 10 characters. Buyers read this before placing bulk or pre-booking orders."
                disabled={isSubmitting}
                {...register('description')}
              />
            </Card>

            {/* Section 2: Pricing, Inventory & Harvest */}
            <Card variant="outline" className="p-[var(--space-5)] space-y-[var(--space-4)] bg-surface-container-lowest">
              <div className="border-b border-outline-variant pb-[var(--space-3)]">
                <h2 className="type-title text-on-surface">2. Pricing, Stock & Harvest</h2>
                <p className="mt-0.5 type-body-small text-on-surface-variant">
                  Set unit pricing, available warehouse volume, and expected harvest date.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
                <Input
                  label="Unit Price (INR)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  leftElement={<span className="type-label text-on-surface-variant">₹</span>}
                  error={errors.price?.message}
                  disabled={isSubmitting}
                  {...register('price')}
                />

                <Select
                  label="Selling Unit"
                  options={PRODUCT_UNIT_OPTIONS.map((opt) => ({
                    label: opt.label,
                    value: opt.value,
                  }))}
                  error={errors.unit?.message}
                  disabled={isSubmitting}
                  {...register('unit')}
                />
              </div>

              <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-3">
                <Input
                  label="Available Stock"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder="0"
                  helperText="Ready units on hand"
                  error={errors.stock_quantity?.message}
                  disabled={isSubmitting}
                  {...register('stock_quantity')}
                />

                <Input
                  label="Minimum Order"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  placeholder="1"
                  helperText="Smallest cart unit"
                  error={errors.minimum_order?.message}
                  disabled={isSubmitting}
                  {...register('minimum_order')}
                />

                <Controller
                  name="harvest_date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      label="Harvest Date (Optional)"
                      placeholder="Select harvest date"
                      error={errors.harvest_date?.message}
                      helperText="Leave blank if always in season"
                      disabled={isSubmitting}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-3 pt-2 border-t border-outline-variant">
                <Select
                  label="Harvest Grade"
                  options={HARVEST_GRADE_OPTIONS.map((opt) => ({
                    label: opt.label,
                    value: opt.value,
                  }))}
                  error={errors.harvest_grade?.message}
                  disabled={isSubmitting}
                  {...register('harvest_grade')}
                />

                <Input
                  label="Shelf Life (Days)"
                  type="number"
                  min="1"
                  max="365"
                  step="1"
                  inputMode="numeric"
                  placeholder="e.g., 5"
                  helperText="Freshness window"
                  error={errors.shelf_life_days?.message}
                  disabled={isSubmitting}
                  {...register('shelf_life_days')}
                />

                <Input
                  label="Low-Stock Threshold"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder="5"
                  helperText="Private farmer alert level"
                  error={errors.low_stock_threshold?.message}
                  disabled={isSubmitting}
                  {...register('low_stock_threshold')}
                />
              </div>

              <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
                <Input
                  label="Harvest Lot Code (Optional)"
                  placeholder="e.g., LOT-NASHIK-01"
                  error={errors.harvest_lot_code?.message}
                  disabled={isSubmitting}
                  {...register('harvest_lot_code')}
                />

                <Input
                  label="Storage & Handling Tip (Optional)"
                  placeholder="e.g., Store cool at 4–8°C away from sunlight"
                  error={errors.storage_tip?.message}
                  disabled={isSubmitting}
                  {...register('storage_tip')}
                />
              </div>
            </Card>

            {/* Section 3: Primary Photo Upload */}
            <Card variant="outline" className="p-[var(--space-5)] space-y-[var(--space-4)] bg-surface-container-lowest">
              <div className="border-b border-outline-variant pb-[var(--space-3)]">
                <h2 className="type-title text-on-surface">
                  3. {isEditMode ? 'Replace Primary Cover Photo' : 'Primary Listing Photo'}
                </h2>
                <p className="mt-0.5 type-body-small text-on-surface-variant">
                  Upload a natural-light photo (JPG, PNG, WebP, or GIF up to 5 MB).
                </p>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(false);
                  handleSelectImageFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  'relative rounded-[var(--radius-card)] border-2 border-dashed p-[var(--space-5)] text-center transition-standard',
                  isDraggingOver
                    ? 'border-primary bg-primary/5'
                    : imageError
                    ? 'border-error bg-error-container/20'
                    : 'border-outline-variant bg-surface-container-low hover:border-outline'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => handleSelectImageFile(e.target.files?.[0])}
                  disabled={isSubmitting}
                  className="sr-only"
                  id="product-primary-photo-input"
                />

                {newImagePreviewUrl && newImageFile ? (
                  <div className="flex flex-col sm:flex-row items-center gap-[var(--space-4)] text-left">
                    <div className="h-28 w-28 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-outline-variant bg-surface-container">
                      <img
                        src={newImagePreviewUrl}
                        alt="Selected produce preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="type-subtitle text-on-surface truncate">{newImageFile.name}</p>
                      <p className="type-caption text-on-surface-variant tabular-nums">
                        {(newImageFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label
                          htmlFor="product-primary-photo-input"
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[var(--radius-button)] border border-outline-variant bg-surface px-3 type-label-small text-on-surface hover:bg-surface-container transition-standard"
                        >
                          <AppIcon name="refresh" size="xs" />
                          <span>Replace Photo</span>
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleRemoveSelectedImage}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="product-primary-photo-input"
                    className="flex cursor-pointer flex-col items-center gap-2"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-highest text-primary">
                      <AppIcon name="upload-cloud" size="feature" />
                    </div>
                    <p className="type-label text-on-surface">
                      {isEditMode
                        ? 'Drop a replacement cover photo here, or click to browse'
                        : 'Drop your produce photo here, or click to browse'}
                    </p>
                    <p className="type-caption text-on-surface-variant">
                      Square or 16:10 framing recommended for marketplace cards
                    </p>
                  </label>
                )}
              </div>

              {imageError && (
                <p role="alert" className="flex items-center gap-1.5 type-caption text-error">
                  <AppIcon name="alert-circle" size="xs" />
                  <span>{imageError}</span>
                </p>
              )}
            </Card>

            {/* Section 4: Quality & Availability */}
            <Card variant="outline" className="p-[var(--space-5)] space-y-[var(--space-4)] bg-surface-container-lowest">
              <div className="border-b border-outline-variant pb-[var(--space-3)]">
                <h2 className="type-title text-on-surface">4. Visibility & Certification</h2>
                <p className="mt-0.5 type-body-small text-on-surface-variant">
                  Control marketplace discovery and organic certification tags.
                </p>
              </div>

              <div className="space-y-[var(--space-3)]">
                <div className="rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low p-[var(--space-3)]">
                  <Controller
                    name="is_available"
                    control={control}
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={isSubmitting}
                        label="Publish Live Immediately"
                        description="Allow buyers to find and order this product right after saving."
                      />
                    )}
                  />
                </div>

                <div className="rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low p-[var(--space-3)]">
                  <Controller
                    name="is_organic"
                    control={control}
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={isSubmitting}
                        label="Certified Organic Produce"
                        description="Highlights an Organic badge alongside your produce in search results."
                      />
                    )}
                  />
                </div>
              </div>
            </Card>

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-end gap-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container-lowest p-[var(--space-4)]">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/dashboard/products')}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
                leftIcon={<AppIcon name={isEditMode ? 'check-circle' : 'upload-cloud'} size="sm" />}
              >
                {isEditMode ? 'Save Listing Changes' : 'Publish Produce Listing'}
              </Button>
            </div>
          </div>

          {/* Right Column: Live Preview & Saved Gallery */}
          <div className="min-[840px]:col-span-4">
            <AddProductSummaryCard
              isEditMode={isEditMode}
              name={watchedValues.name ?? ''}
              categoryName={selectedCategoryName}
              price={watchedValues.price ?? ''}
              unit={watchedValues.unit ?? 'kg'}
              stockQuantity={watchedValues.stock_quantity ?? ''}
              minimumOrder={watchedValues.minimum_order ?? '1'}
              harvestDate={watchedValues.harvest_date ?? ''}
              isOrganic={Boolean(watchedValues.is_organic)}
              isAvailable={Boolean(watchedValues.is_available)}
              previewImageUrl={activePreviewUrl}
              existingImages={loadState.product?.images ?? []}
              deletingImageId={deletingImageId}
              onRequestDeleteImage={setDeletingGalleryImage}
            />
          </div>
        </form>

      <ConfirmDialog
        isOpen={Boolean(deletingGalleryImage)}
        onClose={() => setDeletingGalleryImage(null)}
        onConfirm={handleConfirmDeleteExistingImage}
        title="Remove Gallery Photo"
        description="This photo will be permanently deleted from your produce listing gallery."
        confirmLabel="Remove Photo"
        variant="danger"
        isLoading={Boolean(deletingImageId)}
      />
    </WorkspacePage>
  );
};

export default AddProduct;
