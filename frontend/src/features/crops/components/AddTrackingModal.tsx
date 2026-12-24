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
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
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
  const { t } = useI18n();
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
          error: extractApiErrorMessage(error, t('cropPlanning.eligibleLoadError')),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [isAddTrackingModalOpen, user, fetchKey, t]);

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

      toast.success(t('cropPlanning.trackingStartedToast'));
      handleClose();
    } catch (error) {
      const message = extractApiErrorMessage(error, t('cropPlanning.trackingStartError'));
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
      title={t('cropPlanning.trackExistingBtn')}
      description={t('cropPlanning.addTrackingDesc')}
      size="lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
            {t('common.cancel')}
          </Button>

          <Button
            type="submit"
            form="tracking-form"
            variant="primary"
            disabled={isSubmitting || isLoadingProducts || loadState.products.length === 0}
            isLoading={isSubmitting}
            leftIcon={<AppIcon name="sparkles" size="sm" />}
          >
            {t('cropPlanning.startTrackingBtn')}
          </Button>
        </>
      }
    >
      <form id="tracking-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        {submitError && (
          <Alert variant="danger" title={t('cropPlanning.couldNotStartTitle')}>
            {submitError}
          </Alert>
        )}

        {/* 1. Crop Product Selection */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="type-overline text-on-surface-variant flex items-center gap-1.5">
              <AppIcon name="package" size="sm" className="text-primary" /> {t('cropPlanning.step1Selection')}
            </span>
            <Link
              to="/dashboard/products/new"
              onClick={handleClose}
              className="focus-ring rounded-[var(--radius-xs)] type-caption text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              <AppIcon name="plus" size="sm" /> {t('cropPlanning.addNewListingLink')}
            </Link>
          </div>

          {isLoadingProducts ? (
            <div className="w-full px-4 py-3 rounded-[var(--radius-input)] border border-outline-variant bg-surface flex items-center type-caption text-on-surface-variant">
              <AppIcon
                name="loader"
                size="sm"
                className="mr-2 text-primary shrink-0"
              />
              {t('cropPlanning.loadingEligible')}
            </div>
          ) : loadState.error ? (
            <Alert
              variant="danger"
              title={t('cropPlanning.couldNotLoadProducts')}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setReloadTick((tick) => tick + 1)}
                >
                  {t('common.retry')}
                </Button>
              }
            >
              {loadState.error}
            </Alert>
          ) : (
            <Select
              aria-label={t('cropPlanning.chooseProductAria')}
              options={[
                { value: '', label: t('cropPlanning.chooseProductPlaceholder') },
                ...loadState.products.map((p) => ({
                  value: String(p.id),
                  label: t('cropPlanning.productStockOption', {
                    name: p.name,
                    stock: p.stock_quantity,
                    unit: getUnitLabel(t, p.unit),
                  }),
                })),
              ]}
              error={errors.product?.message}
              disabled={isSubmitting}
              {...register('product')}
            />
          )}

          {!isLoadingProducts && !loadState.error && loadState.products.length === 0 && (
            <Alert variant="warning">
              {t('cropPlanning.noEligibleWarning')}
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
                  {t('cropPlanning.unitSuffixLine', {
                    cat: selectedProduct.category_name || t('inventory.uncategorized'),
                    unit: getUnitLabel(t, selectedProduct.unit),
                  })}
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
                    <span>{t('cropPlanning.organicCheckbox')}</span>
                  </span>
                }
              />
            )}
          />
        </div>

        {/* 2. Lifecycle Timeline */}
        <div className="space-y-3 pt-3 border-t border-outline-variant">
          <span className="type-overline text-on-surface-variant flex items-center gap-1.5">
            <AppIcon name="calendar" size="sm" className="text-primary" /> {t('cropPlanning.step2Timeline')}
          </span>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
            <Controller
              name="sowing_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label={t('cropPlanning.sowingReqLabel')}
                  placeholder={t('cropPlanning.selectSowingPlaceholder')}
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
                  label={t('cropPlanning.harvestReqLabel')}
                  placeholder={t('cropPlanning.selectHarvestPlaceholder')}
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
            <AppIcon name="leaf" size="sm" className="text-primary" /> {t('cropPlanning.step3Yield')}
          </span>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
            <Input
              type="number"
              step="0.01"
              min="0.01"
              placeholder={t('cropPlanning.expectedYieldPlaceholder')}
              className="pr-20"
              error={errors.expected_quantity?.message}
              disabled={isSubmitting}
              rightElement={
                <span className="type-caption font-medium text-on-surface-variant uppercase pr-1">
                  {getUnitLabel(t, selectedProduct?.unit) || t('units.unit')}
                </span>
              }
              {...register('expected_quantity')}
            />
            <Input
              label={t('cropPlanning.prebookCutoffLabel')}
              type="number"
              step="1"
              min="0"
              max="60"
              placeholder={t('cropPlanning.prebookCutoffPlaceholder')}
              error={errors.prebook_cutoff_days?.message}
              disabled={isSubmitting}
              {...register('prebook_cutoff_days')}
            />
          </div>
        </div>

        {/* 4. Notes & Varieties */}
        <div className="space-y-2 pt-3 border-t border-outline-variant">
          <Textarea
            label={t('cropPlanning.fieldNotesLabel')}
            rows={2}
            placeholder={t('cropPlanning.fieldNotesPlaceholder')}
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
