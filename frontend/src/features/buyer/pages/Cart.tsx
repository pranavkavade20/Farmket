import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import {
  AppIcon,
  Badge,
  EmptyState,
  ErrorState,
  Skeleton,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { buyerService, useCart } from '@/features/buyer';
import { orderService, PaymentGatewayModal, type PlaceOrderPayload } from '@/features/orders';
import type { DeliverySlot } from '@/features/orders/services/deliverySlotService';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import type { PaymentSession } from '@/types';
import { extractApiErrorMessage } from '@/lib/utils';
import { cn } from '@/lib/utils/cn';
import { CartItemList } from '../components/CartItemList';
import { CartSummaryPanel } from '../components/CartSummaryPanel';
import { CheckoutAddressStep } from '../components/CheckoutAddressStep';
import { OrderReviewConfirm } from '../components/OrderReviewConfirm';
import {
  checkoutSchema,
  getCartItemMaxQuantity,
  POPULAR_CATEGORIES,
  summarizeCartItems,
  type BasketFilterMode,
  type CheckoutFormValues,
} from '../schemas/cartSchemas';

const CartSkeleton = () => {
  const { t } = useI18n();
  return (
  <div
    role="status"
    aria-busy="true"
    aria-label={t('cart.loadingAria')}
    className="space-y-[var(--space-6)] py-[var(--space-2)]"
  >
    <Skeleton rounded="sm" className="h-10 w-56 max-w-full" />
    <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)]">
      <div className="min-[840px]:col-span-2 space-y-[var(--space-4)]">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] flex gap-[var(--space-4)] items-center"
          >
            <Skeleton rounded="media" className="h-24 w-24 shrink-0" />
            <div className="flex-1 space-y-[var(--space-3)] min-w-0">
              <Skeleton rounded="sm" className="h-5 w-1/3 max-w-full" />
              <Skeleton rounded="sm" className="h-4 w-1/4 max-w-full" />
              <Skeleton rounded="button" className="h-9 w-36 max-w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-[var(--radius-card)] bg-surface-container border border-outline-variant p-[var(--space-6)] space-y-[var(--space-4)]">
        <Skeleton rounded="sm" className="h-6 w-1/2" />
        <Skeleton rounded="sm" className="h-4 w-full" />
        <Skeleton rounded="sm" className="h-4 w-3/4" />
        <Skeleton rounded="button" className="h-[var(--size-search-h)] w-full mt-[var(--space-4)]" />
      </div>
    </div>
  </div>
  );
};

const Cart = () => {
  const { t, plural } = useI18n();
  useSEO({
    title: t('cart.seoTitle'),
    description: t('cart.seoDesc'),
  });

  const checkoutFormId = useId();
  const { cart, loading, error, removeItem, updateQuantity, refreshCart, clearCartLocal } =
    useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = Boolean(useReducedMotion());

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [filterMode, setFilterMode] = useState<BasketFilterMode>('all');
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);
  const [buyerDeliveryAddress, setBuyerDeliveryAddress] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<DeliverySlot | null>(null);
  const [activePaymentSession, setActivePaymentSession] = useState<PaymentSession | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<number | null>(null);

  useEffect(() => {
    if (user?.user_type === 'buyer') {
      void refreshCart().catch(() => {
        // Error state is tracked in Redux cart slice and surfaced via useCart().error.
      });
    }
  }, [refreshCart, user?.user_type]);

  useEffect(() => {
    if (!user?.id || user.user_type !== 'buyer') return;
    let cancelled = false;

    const loadBuyerAddress = async () => {
      const profile = await buyerService.getBuyerProfile(user.id);
      if (!cancelled && profile?.delivery_address?.trim()) {
        setBuyerDeliveryAddress(profile.delivery_address.trim());
      }
    };

    void loadBuyerAddress();
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.user_type]);

  const savedAddress = useMemo(
    () => (buyerDeliveryAddress || user?.address || '').trim(),
    [buyerDeliveryAddress, user?.address]
  );

  const syncedFormValues = useMemo<CheckoutFormValues>(
    () => ({
      delivery_address: savedAddress,
      payment_method: 'cod',
      notes: '',
    }),
    [savedAddress]
  );

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    values: syncedFormValues,
    resetOptions: {
      keepDirtyValues: true,
    },
  });

  const currentAddress = useWatch({ control, name: 'delivery_address', defaultValue: '' });
  const currentPaymentMethod = useWatch({
    control,
    name: 'payment_method',
    defaultValue: 'cod',
  });
  const currentNotes = useWatch({ control, name: 'notes', defaultValue: '' });

  const items = useMemo(() => cart?.items ?? [], [cart?.items]);
  const summary = useMemo(() => summarizeCartItems(items), [items]);
  const hasOutOfStockItem = useMemo(
    () =>
      items.some(
        (item) =>
          !item.is_prebooking &&
          (!item.product_details.in_stock || getCartItemMaxQuantity(item) === 0)
      ),
    [items]
  );

  const handleUpdateQty = async (itemId: number, newQty: number) => {
    try {
      setUpdatingItemId(itemId);
      await updateQuantity(itemId, newQty);
    } catch {
      // Thunk handles user-facing toast notifications cleanly without double toasting.
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleRemove = async (itemId: number) => {
    try {
      setUpdatingItemId(itemId);
      await removeItem(itemId);
    } catch {
      // Thunk handles user-facing toast notifications cleanly without double toasting.
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleProceedToCheckout = () => {
    if (hasOutOfStockItem) {
      toast.error(t('cart.removeOutOfStockToast'));
      return;
    }
    setSubmitError(null);
    setStep('checkout');
  };

  const handlePlaceOrder = async (values: CheckoutFormValues) => {
    if (hasOutOfStockItem) {
      setSubmitError(t('cart.removeOutOfStockError'));
      return;
    }

    setSubmitError(null);
    try {
      const payload: PlaceOrderPayload = {
        delivery_address: values.delivery_address,
        payment_method: values.payment_method,
        notes: values.notes,
        ...(selectedSlot ? { delivery_slot_id: selectedSlot.id } : {}),
      };
      const order = await orderService.placeOrder(payload);
      clearCartLocal();
      if (order.payment_session) {
        setCreatedOrderId(order.id);
        setActivePaymentSession(order.payment_session);
        toast.info(t('checkout.orderCreatedPaymentInfo'));
      } else {
        toast.success(t('checkout.orderPlacedSuccess'));
        navigate(`/dashboard/orders/${order.id}`);
      }
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        t('checkout.orderPlaceError')
      );
      setSubmitError(message);
      toast.error(message);
    }
  };

  if (loading && !cart) {
    return (
      <WorkspacePage>
        <CartSkeleton />
      </WorkspacePage>
    );
  }

  if (error && !cart) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            tone="error"
            title={t('cart.loadErrorTitle')}
            description={error}
            onRetry={() => void refreshCart().catch(() => undefined)}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  if (items.length === 0 && step === 'cart' && !activePaymentSession) {
    return (
      <WorkspacePage>
        <WorkspaceState className="text-center">
          <EmptyState
            icon={<AppIcon name="bag" size="2xl" />}
            iconVariant="brand"
            title={t('cart.emptyTitle')}
            description={t('cart.emptyDesc')}
            action={{
              label: t('cart.exploreMarketplace'),
              onClick: () => navigate('/marketplace'),
              icon: <AppIcon name="leaf" size="sm" />,
            }}
            className="max-w-xl mx-auto"
          />

          <div className="mt-[var(--space-8)] pt-[var(--space-8)] border-t border-outline-variant max-w-lg mx-auto">
            <p className="type-caption uppercase tracking-wider font-medium text-on-surface-variant mb-[var(--space-3)]">
              {t('cart.popularCategoriesHeading')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-[var(--space-2)]">
              {POPULAR_CATEGORIES.map((chip) => (
                <button
                  key={chip.cat}
                  type="button"
                  onClick={() => navigate(`/marketplace?category=${chip.cat}`)}
                  className="relative inline-flex items-center h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label bg-surface text-on-surface border border-outline hover:border-primary hover:text-primary transition-standard state focus-ring touch-target cursor-pointer"
                >
                  {t(chip.labelKey, chip.label)}
                </button>
              ))}
            </div>
          </div>
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const isAddressReady = currentAddress.trim().length >= 8;

  return (
    <WorkspacePage gap="sm" className="pb-24 min-[840px]:pb-0">
      <header className="flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-[var(--space-4)] pb-[var(--space-5)] border-b border-outline-variant">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <Link
              to="/marketplace"
              className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] -ml-2 rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface transition-standard state focus-ring touch-target shrink-0"
              aria-label={t('cart.continueShoppingAria')}
            >
              <AppIcon name="arrow-left" size="sm" />
            </Link>
            <h1 className="type-headline min-[600px]:type-display text-on-surface m-0">
              {step === 'cart' ? t('cart.basketTitle') : t('cart.checkoutTitle')}
            </h1>
            <Badge variant="brand" size="sm" autoIcon={false}>
              {plural('common.itemCount', items.length)}
            </Badge>
          </div>
          <p className="type-body text-on-surface-variant mt-[var(--space-1)] mb-0">
            {step === 'cart'
              ? t('cart.basketSubtitle')
              : t('cart.checkoutSubtitle')}
          </p>
        </div>

        <nav
          aria-label={t('cart.stepProgressAria')}
          className="flex items-center gap-[var(--space-2)] select-none self-end min-[600px]:self-auto shrink-0"
        >
          <button
            type="button"
            onClick={() => setStep('cart')}
            className="relative inline-flex items-center gap-[var(--space-2)] px-[var(--space-2)] py-1 rounded-[var(--radius-chip)] cursor-pointer group state focus-ring touch-target"
          >
            <span
              className={cn(
                'h-9 w-9 rounded-full flex items-center justify-center type-label transition-standard',
                step === 'cart'
                  ? 'bg-primary text-on-primary ring-4 ring-primary/20'
                  : 'bg-primary-container text-on-primary-container border border-outline-variant'
              )}
            >
              {step === 'checkout' ? <AppIcon name="check" size="sm" /> : '1'}
            </span>
            <span
              className={cn(
                'type-caption font-medium uppercase tracking-wider transition-standard',
                step === 'cart' ? 'text-primary' : 'text-on-surface-variant group-hover:text-on-surface'
              )}
            >
              {t('cart.stepBasket')}
            </span>
          </button>

          <div className="w-8 min-[600px]:w-12 h-0.5 bg-surface-variant rounded-full relative overflow-hidden">
            <motion.div
              className="absolute inset-y-0 left-0 bg-primary rounded-full"
              initial={{ width: '0%' }}
              animate={{ width: step === 'checkout' ? '100%' : '0%' }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.28 }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (items.length > 0 && !hasOutOfStockItem) {
                setStep('checkout');
              }
            }}
            disabled={items.length === 0 || hasOutOfStockItem}
            className="relative inline-flex items-center gap-[var(--space-2)] px-[var(--space-2)] py-1 rounded-[var(--radius-chip)] state focus-ring touch-target cursor-pointer disabled:cursor-not-allowed disabled:opacity-[var(--state-disabled)]"
          >
            <span
              className={cn(
                'h-9 w-9 rounded-full flex items-center justify-center type-label transition-standard',
                step === 'checkout'
                  ? 'bg-primary text-on-primary ring-4 ring-primary/20'
                  : 'bg-surface-variant text-on-surface-variant border border-outline-variant'
              )}
            >
              2
            </span>
            <span
              className={cn(
                'type-caption font-medium uppercase tracking-wider transition-standard',
                step === 'checkout' ? 'text-primary' : 'text-on-surface-variant'
              )}
            >
              {t('cart.stepCheckout')}
            </span>
          </button>
        </nav>
      </header>

      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)] items-start">
        <div className="min-[840px]:col-span-2 min-w-0">
          <AnimatePresence mode="wait">
            {step === 'cart' ? (
              <motion.div
                key="cart-step"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
              >
                <CartItemList
                  items={items}
                  filterMode={filterMode}
                  onFilterModeChange={setFilterMode}
                  summary={summary}
                  updatingItemId={updatingItemId}
                  onUpdateQuantity={handleUpdateQty}
                  onRemoveItem={handleRemove}
                />
              </motion.div>
            ) : (
              <motion.div
                key="checkout-step"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                className="flex flex-col gap-[var(--space-5)]"
              >
                <CheckoutAddressStep
                  user={user}
                  savedAddress={savedAddress}
                  checkoutFormId={checkoutFormId}
                  register={register}
                  control={control}
                  errors={errors}
                  currentAddress={currentAddress}
                  paymentMethod={currentPaymentMethod}
                  hasPrebookingItems={summary.hasPrebooking}
                  selectedSlotId={selectedSlot?.id ?? null}
                  onSelectSlot={setSelectedSlot}
                  onApplySavedAddress={() =>
                    setValue('delivery_address', savedAddress, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  onSubmitForm={handleSubmit(handlePlaceOrder)}
                />

                <OrderReviewConfirm
                  summary={summary}
                  deliveryAddress={currentAddress}
                  paymentMethod={currentPaymentMethod}
                  notes={currentNotes}
                  selectedSlot={selectedSlot}
                  submitError={submitError}
                  hasOutOfStockItem={hasOutOfStockItem}
                  isSubmitting={isSubmitting}
                  isAddressReady={isAddressReady}
                  checkoutFormId={checkoutFormId}
                  onDismissError={() => setSubmitError(null)}
                  onBackToBasket={() => setStep('cart')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <CartSummaryPanel
          items={items}
          summary={summary}
          step={step}
          paymentMethod={currentPaymentMethod}
          isAddressReady={isAddressReady}
          isPlacing={isSubmitting}
          hasOutOfStockItem={hasOutOfStockItem}
          checkoutFormId={checkoutFormId}
          onProceedToCheckout={handleProceedToCheckout}
        />
      </div>

      <PaymentGatewayModal
        session={activePaymentSession}
        onClose={() => {
          const targetId = createdOrderId ?? activePaymentSession?.order_id;
          setActivePaymentSession(null);
          if (targetId) navigate(`/dashboard/orders/${targetId}`);
        }}
        onSuccess={(updatedOrder) => {
          setActivePaymentSession(null);
          navigate(`/dashboard/orders/${updatedOrder.id}`);
        }}
        onFailureOrCancel={(updatedOrder) => {
          const targetId = updatedOrder?.id ?? createdOrderId ?? activePaymentSession?.order_id;
          setActivePaymentSession(null);
          if (targetId) navigate(`/dashboard/orders/${targetId}`);
        }}
      />
    </WorkspacePage>
  );
};

export default Cart;
