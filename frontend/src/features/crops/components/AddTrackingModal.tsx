import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useAuth } from '@/features/auth';
import { productService } from '@/features/products';
import type { Product } from '@/types';
import {
  Alert,
  AppIcon,
  Button,
  Checkbox,
  DatePicker,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import { extractApiErrorMessage, resolveMediaUrl } from '@/lib/utils';
import { useCreateCropMutation } from '../cropsApi';
import { closeAddTrackingModal } from '../cropsSlice';
import { trackingSchema, type TrackingFormValues } from '../schemas/cropSchemas';

interface EligibleLoadState {
  settledKey: string;
  products: Product[];
  error: string | null;
}

export const AddTrackingModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { isAddTrackingModalOpen } = useAppSelector((state) => state.crops);
  const [createCrop, { isLoading: isSubmitting }] = useCreateCropMutation();

  const [reloadTick, setReloadTick] = useState(0);
  const [failedThumbSrc, setFailedThumbSrc] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<EligibleLoadState>({
    settledKey: '',
    products: [],
    error: null,
  });

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<TrackingFormValues>({
    resolver: zodResolver(trackingSchema),
    defaultValues: {
      product: '',
      sowing_date: '',
      expected_harvest_date: '',
      expected_quantity: '',
      organic: false,
      prebook_cutoff_days: '0',
      notes: '',
    },
  });

  const selectedProductId = useWatch({ control, name: 'product' });
  const sowingDateValue = useWatch({ control, name: 'sowing_date' });
  const selectedProduct = loadState.products.find((p) => String(p.id) === selectedProductId);

  const minExpectedHarvestDate = (() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sowingDateValue?.trim() ?? '');
    if (!match) return undefined;
    const next = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  })();

  const fetchKey =
    isAddTrackingModalOpen && user ? `${user.id}|${reloadTick}` : 'closed';
  const isLoadingProducts = Boolean(
    isAddTrackingModalOpen && user && loadState.settledKey !== fetchKey
  );

  useEffect(() => {
    if (!isAddTrackingModalOpen || !user) return;
    let cancelled = false;

    productService
      .getProducts({ farmer: user.id, ordering: '-created_at' })
      .then((res) => {
        if (cancelled) return;
        const eligible = res.results.filter(
          (p) => p.farmer === user.id && !p.active_crop_growth_id
        );
        setLoadState({
          settledKey: fetchKey,
          products: eligible,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadState((prev) => ({
          settledKey: fetchKey,
          products: prev.products,
          error: extractApiErrorMessage(error, 'Failed to load eligible produce listings.'),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [isAddTrackingModalOpen, user, fetchKey]);

  const handleClose = () => {
    setSubmitError(null);
    dispatch(closeAddTrackingModal());
    reset();
  };

  const onSubmit = async (data: TrackingFormValues) => {
    setSubmitError(null);
    try {
      await createCrop({
        product: Number.parseInt(data.product, 10),
        sowing_date: data.sowing_date,
        expected_harvest_date: data.expected_harvest_date,
        expected_quantity: data.expected_quantity,
        organic: data.organic,
        prebook_cutoff_days: data.prebook_cutoff_days ? Number.parseInt(data.prebook_cutoff_days, 10) : 0,
        notes: data.notes || '',
      }).unwrap();

      toast.success('Crop lifecycle tracking started');
      handleClose();
    } catch (error) {
      const message = extractApiErrorMessage(error, 'Failed to start crop tracking.');
      setSubmitError(message);
      toast.error(message);
    }
  };

  const rawThumb = selectedProduct?.images?.[0]?.image;
  const resolvedThumb = rawThumb ? resolveMediaUrl(rawThumb) : null;
  const showThumb = Boolean(resolvedThumb && failedThumbSrc !== resolvedThumb);

  return (
    <Modal
      isOpen={isAddTrackingModalOpen}
      onClose={handleClose}
      title="Track Existing Crop"
      description="Connect an active catalog listing to a live growth cycle to forecast harvests and accept pre-bookings."
      size="lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>

          <Button
            type="submit"
            form="tracking-form"
            variant="primary"
            disabled={isSubmitting || isLoadingProducts || loadState.products.length === 0}
            isLoading={isSubmitting}
            leftIcon={<AppIcon name="sparkles" size="sm" />}
          >
            Start Tracking
          </Button>
        </>
      }
    >
      <form id="tracking-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        {submitError && (
          <Alert variant="danger" title="Could not start tracking">
            {submitError}
          </Alert>
        )}

        {/* 1. Crop Product Selection */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="type-overline text-on-surface-variant flex items-center gap-1.5">
              <AppIcon name="package" size="sm" className="text-primary" /> 1. Crop Selection
            </span>
            <Link
              to="/dashboard/products/new"
              onClick={handleClose}
              className="focus-ring rounded-[var(--radius-xs)] type-caption text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              <AppIcon name="plus" size="sm" /> Add New Product Listing
            </Link>
          </div>

          {isLoadingProducts ? (
            <div className="w-full px-4 py-3 rounded-[var(--radius-input)] border border-outline-variant bg-surface flex items-center type-caption text-on-surface-variant">
              <AppIcon
                name="loader"
                size="sm"
                className="mr-2 text-primary shrink-0"
              />
              Loading your eligible produce listings...
            </div>
          ) : loadState.error ? (
            <Alert
              variant="danger"
              title="Could not load products"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setReloadTick((tick) => tick + 1)}
                >
                  Retry
                </Button>
              }
            >
              {loadState.error}
            </Alert>
          ) : (
            <Select
              aria-label="Choose a product to track"
              options={[
                { value: '', label: '-- Choose a product to track --' },
                ...loadState.products.map((p) => ({
                  value: String(p.id),
                  label: `${p.name} (${p.stock_quantity} ${p.unit} current stock)`,
                })),
              ]}
              error={errors.product?.message}
              disabled={isSubmitting}
              {...register('product')}
            />
          )}

          {!isLoadingProducts && !loadState.error && loadState.products.length === 0 && (
            <Alert variant="warning">
              All of your catalog products currently have active tracking cycles or none exist yet. You can create a new produce listing first.
            </Alert>
          )}

          {/* Product Preview Card */}
          {selectedProduct && (
            <div className="p-3 rounded-[var(--radius-card)] bg-surface border border-outline-variant flex items-center gap-3">
              {showThumb && resolvedThumb ? (
                <img
                  src={resolvedThumb}
                  alt={selectedProduct.name}
                  className="w-12 h-12 rounded-[var(--radius-chip)] object-cover border border-outline-variant shrink-0"
                  onError={() => setFailedThumbSrc(resolvedThumb)}
                />
              ) : (
                <div className="w-12 h-12 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center border border-outline-variant shrink-0">
                  <AppIcon name="leaf" size="sm" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="type-label text-on-surface truncate">{selectedProduct.name}</p>
                <p className="type-caption text-on-surface-variant">
                  {selectedProduct.category_name || 'Uncategorized'} · Unit: {selectedProduct.unit}
                </p>
              </div>
            </div>
          )}

          {/* Organic Checkbox */}
          <Controller
            name="organic"
            control={control}
            render={({ field }) => (
              <Checkbox
                checked={field.value}
                onChange={field.onChange}
                disabled={isSubmitting}
                label={
                  <span className="inline-flex items-center gap-1.5">
                    <AppIcon name="leaf" size="sm" className="text-primary shrink-0" />
                    <span>Cultivated organically without synthetic chemical pesticides</span>
                  </span>
                }
              />
            )}
          />
        </div>

        {/* 2. Lifecycle Timeline */}
        <div className="space-y-3 pt-3 border-t border-outline-variant">
          <span className="type-overline text-on-surface-variant flex items-center gap-1.5">
            <AppIcon name="calendar" size="sm" className="text-primary" /> 2. Growing Timeline
          </span>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
            <Controller
              name="sowing_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Sowing / Planting Date *"
                  placeholder="Select sowing date"
                  error={errors.sowing_date?.message}
                  disabled={isSubmitting}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />

            <Controller
              name="expected_harvest_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Expected Harvest Date *"
                  placeholder="Select harvest date"
                  min={minExpectedHarvestDate}
                  error={errors.expected_harvest_date?.message}
                  disabled={isSubmitting}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </div>
        </div>

        {/* 3. Production Yield */}
        <div className="space-y-3 pt-3 border-t border-outline-variant">
          <span className="type-overline text-on-surface-variant flex items-center gap-1.5">
            <AppIcon name="leaf" size="sm" className="text-primary" /> 3. Expected Yield Quantity & Pre-Book Cutoff
          </span>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
            <Input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="e.g. 500"
              className="pr-20"
              error={errors.expected_quantity?.message}
              disabled={isSubmitting}
              rightElement={
                <span className="type-caption font-medium text-on-surface-variant uppercase pr-1">
                  {selectedProduct?.unit || 'units'}
                </span>
              }
              {...register('expected_quantity')}
            />
            <Input
              label="Pre-book Cutoff (Days Before Harvest)"
              type="number"
              step="1"
              min="0"
              max="60"
              placeholder="0 (no cutoff)"
              error={errors.prebook_cutoff_days?.message}
              disabled={isSubmitting}
              {...register('prebook_cutoff_days')}
            />
          </div>
        </div>

        {/* 4. Notes & Varieties */}
        <div className="space-y-2 pt-3 border-t border-outline-variant">
          <Textarea
            label="Field Notes & Seed Variety (Optional)"
            rows={2}
            placeholder="e.g. Alphonso graft, drip irrigated, organic compost soil..."
            error={errors.notes?.message}
            disabled={isSubmitting}
            {...register('notes')}
          />
        </div>
      </form>
    </Modal>
  );
};

export default AddTrackingModal;
