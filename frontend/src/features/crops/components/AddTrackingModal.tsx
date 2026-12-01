import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { closeAddTrackingModal } from '../cropsSlice';
import { useCreateCropMutation } from '../cropsApi';
import { productService } from '@/features/products';
import { useAuth } from '@/features/auth';
import type { Product } from '@/types';
import { Icon } from '@/components/ui/Icon';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { Modal, Button, Textarea, Select, Input, Alert } from '@/components/ui';

const trackingSchema = z.object({
  product: z.string().min(1, 'Please select an eligible product'),
  sowing_date: z.string().min(1, 'Sowing date is required'),
  expected_harvest_date: z.string().min(1, 'Expected harvest date is required'),
  expected_quantity: z.string().min(1, 'Expected quantity is required'),
  organic: z.boolean(),
  notes: z.string().optional(),
});

type TrackingFormData = z.infer<typeof trackingSchema>;

export const AddTrackingModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { isAddTrackingModalOpen } = useAppSelector((state) => state.crops);
  const [createCrop, { isLoading: isSubmitting }] = useCreateCropMutation();

  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<TrackingFormData>({
    resolver: zodResolver(trackingSchema),
    defaultValues: { organic: false },
  });

  const selectedProductId = useWatch({ control, name: 'product' });
  const selectedProduct = availableProducts.find((p) => String(p.id) === selectedProductId);

  useEffect(() => {
    let isMounted = true;
    if (isAddTrackingModalOpen && user) {
      // Async product loader avoiding synchronous setState in effect body
      const fetchEligibleProducts = async () => {
        try {
          const res = await productService.getProducts({ ordering: '-created_at' });
          if (!isMounted) return;
          const eligible = res.results.filter(
            (p) => p.farmer === user.id && !p.active_crop_growth_id
          );
          setAvailableProducts(eligible);
        } catch {
          if (isMounted) {
            toast.error('Failed to load eligible products');
          }
        } finally {
          if (isMounted) {
            setIsLoadingProducts(false);
          }
        }
      };

      fetchEligibleProducts();
    }
    return () => {
      isMounted = false;
    };
  }, [isAddTrackingModalOpen, user]);

  const handleClose = () => {
    dispatch(closeAddTrackingModal());
    reset();
  };

  const onSubmit = async (data: TrackingFormData) => {
    if (new Date(data.expected_harvest_date) <= new Date(data.sowing_date)) {
      toast.error('Expected harvest date must be after sowing date');
      return;
    }

    try {
      await createCrop({
        product: parseInt(data.product, 10),
        sowing_date: data.sowing_date,
        expected_harvest_date: data.expected_harvest_date,
        expected_quantity: data.expected_quantity,
        organic: data.organic,
        notes: data.notes || '',
      }).unwrap();

      toast.success('Crop tracking started successfully!');
      handleClose();
    } catch (error: unknown) {
      const err = error as { data?: unknown };
      const apiErr = err?.data;
      if (apiErr && typeof apiErr === 'object') {
        const firstError = Object.values(apiErr)[0];
        toast.error(Array.isArray(firstError) ? firstError[0] : String(firstError));
      } else {
        toast.error('Failed to start tracking');
      }
    }
  };

  return (
    <Modal
      isOpen={isAddTrackingModalOpen}
      onClose={handleClose}
      title="Track Existing Crop"
      description="Connect an active catalog product to a live growth cycle to forecast harvests and accept pre-bookings."
      size="lg"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            form="tracking-form"
            variant="filled"
            disabled={isSubmitting || availableProducts.length === 0}
            isLoading={isSubmitting}
            leftIcon={<Icon name="auto_awesome" size="sm" />}
          >
            Start Tracking
          </Button>
        </>
      }
    >
      <form id="tracking-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* 1. Crop Product Selection */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant flex items-center gap-1.5">
              <Icon name="inventory_2" size="sm" className="text-primary" /> 1. Crop Selection
            </label>
            <Link
              to="/dashboard/products/new"
              onClick={handleClose}
              className="focus-ring rounded-[var(--radius-xs)] [font:var(--type-caption)] text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              <Icon name="add" size="sm" /> Add New Product Listing
            </Link>
          </div>

          {isLoadingProducts ? (
            <div className="w-full px-4 py-3 rounded-[var(--radius-input)] border border-outline-variant bg-surface flex items-center [font:var(--type-caption)] text-on-surface-variant">
              <Icon name="progress_activity" size="sm" className="mr-2 animate-spin text-primary shrink-0" />
              Loading your eligible products...
            </div>
          ) : (
            <Select
              aria-label="Choose a product to track"
              options={[
                { value: '', label: '-- Choose a product to track --' },
                ...availableProducts.map((p) => ({
                  value: p.id,
                  label: `${p.name} (${p.stock_quantity} ${p.unit} current stock)`,
                })),
              ]}
              error={errors.product?.message}
              {...register('product')}
            />
          )}

          {!isLoadingProducts && availableProducts.length === 0 && (
            <Alert variant="warning">
              All of your catalog products currently have active tracking cycles or none exist yet. You can create a new product first.
            </Alert>
          )}

          {/* Product Preview Card */}
          {selectedProduct && (
            <div className="p-3 rounded-[var(--radius-card)] bg-surface border border-outline-variant flex items-center gap-3">
              {selectedProduct.images?.[0]?.image ? (
                <img
                  src={selectedProduct.images[0].image}
                  alt={selectedProduct.name}
                  className="w-12 h-12 rounded-[var(--radius-chip)] object-cover border border-outline-variant shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center border border-outline-variant shrink-0">
                  <Icon name="eco" size="sm" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="[font:var(--type-label)] text-on-surface truncate">{selectedProduct.name}</p>
                <p className="[font:var(--type-caption)] text-on-surface-variant">
                  Category: {selectedProduct.category || 'Agricultural'} • Unit: {selectedProduct.unit}
                </p>
              </div>
            </div>
          )}

          {/* Organic Checkbox */}
          <label className="flex items-center gap-3 cursor-pointer py-1 group select-none">
            <input
              type="checkbox"
              {...register('organic')}
              className="h-4 w-4 rounded-[var(--radius-xs)] border-outline text-primary focus-ring bg-surface transition-colors cursor-pointer accent-primary shrink-0"
            />
            <span className="[font:var(--type-caption)] font-medium text-on-surface group-hover:text-primary transition-colors flex items-center gap-1.5">
              <Icon name="eco" size="sm" className="text-primary shrink-0" />
              Cultivated organically without synthetic chemical pesticides
            </span>
          </label>
        </div>

        {/* 2. Lifecycle Timeline */}
        <div className="space-y-3 pt-3 border-t border-outline-variant">
          <label className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant flex items-center gap-1.5">
            <Icon name="calendar_month" size="sm" className="text-primary" /> 2. Growing Timeline
          </label>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
            <Input
              type="date"
              label="Sowing / Planting Date *"
              error={errors.sowing_date?.message}
              {...register('sowing_date')}
            />

            <Input
              type="date"
              label="Expected Harvest Date *"
              error={errors.expected_harvest_date?.message}
              {...register('expected_harvest_date')}
            />
          </div>
        </div>

        {/* 3. Production Yield */}
        <div className="space-y-3 pt-3 border-t border-outline-variant">
          <label className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant flex items-center gap-1.5">
            <Icon name="eco" size="sm" className="text-primary" /> 3. Expected Yield Quantity
          </label>

          <Input
            type="number"
            step="0.01"
            min="0"
            placeholder="e.g. 500"
            className="pr-20"
            error={errors.expected_quantity?.message}
            rightElement={
              <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase pr-1">
                {selectedProduct?.unit || 'units'}
              </span>
            }
            {...register('expected_quantity')}
          />
        </div>

        {/* 4. Notes & Varieties */}
        <div className="space-y-2 pt-3 border-t border-outline-variant">
          <Textarea
            label="Field Notes & Seed Variety (Optional)"
            {...register('notes')}
            rows={2}
            placeholder="e.g. Alphonso graft, drip irrigated, high nitrogen organic soil..."
            error={errors.notes?.message}
          />
        </div>

      </form>
    </Modal>
  );
};

export default AddTrackingModal;
