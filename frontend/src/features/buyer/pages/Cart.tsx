import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import {
  Alert,
  Container,
  EmptyState,
  Button,
  Badge,
  Icon,
  IconButton,
  Skeleton,
  Textarea,
  type IconName,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { orderService, type PlaceOrderPayload } from '@/features/orders';
import { toast } from 'sonner';
import { cn } from '@/lib/utils/cn';

type PaymentMethod = 'cod' | 'upi' | 'online';

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  desc: string;
  icon: IconName;
}[] = [
  {
    id: 'cod',
    label: 'Pay on Delivery',
    desc: 'Settle in cash or UPI upon delivery',
    icon: 'payments',
  },
  {
    id: 'upi',
    label: 'Direct UPI Preference',
    desc: 'Coordinate UPI settlement with farmer',
    icon: 'smartphone',
  },
  {
    id: 'online',
    label: 'Online / Bank Preference',
    desc: 'Record preference for direct bank settlement',
    icon: 'credit_card',
  },
];

const TRUST_BADGES: { icon: IconName; top: string; bottom: string }[] = [
  { icon: 'verified_user', top: 'Direct Producer', bottom: 'Orders' },
  { icon: 'local_shipping', top: 'Farm-Direct', bottom: 'Coordination' },
  { icon: 'verified', top: 'Transparent', bottom: 'Unit Pricing' },
];

const POPULAR_CATEGORIES = [
  { label: 'Fresh Vegetables', cat: 'Vegetables' },
  { label: 'Seasonal Fruits', cat: 'Fruits' },
  { label: 'Organic Grains', cat: 'Grains' },
  { label: 'Fresh Herbs', cat: 'Herbs' },
];

const CartSkeleton = () => (
  <Container maxWidth="wide" className="py-[var(--space-8)]">
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading harvest basket"
      className="space-y-[var(--space-6)]"
    >
      <Skeleton rounded="sm" className="h-10 w-56 max-w-full" />
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)]">
        <div className="min-[840px]:col-span-2 space-y-[var(--space-4)]">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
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
  </Container>
);

const Cart = () => {
  useSEO({ title: 'Your Basket | Farmket', description: 'Review your fresh harvest basket and checkout.' });

  const { cart, loading, removeItem, updateQuantity, clearCartLocal } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [address, setAddress] = useState(user?.address ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);

  const fmt = (n: number | string) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(typeof n === 'string' ? parseFloat(n) : n);

  const handleUpdateQty = async (itemId: number, newQty: number) => {
    if (newQty <= 0) {
      handleRemove(itemId);
      return;
    }
    try {
      setUpdatingItemId(itemId);
      await updateQuantity(itemId, newQty);
    } catch {
      toast.error('Failed to update quantity');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleRemove = async (itemId: number) => {
    try {
      await removeItem(itemId);
      toast.success('Item removed from basket');
    } catch {
      toast.error('Failed to remove item');
    }
  };

  const handlePlaceOrder = async () => {
    if (!address.trim()) {
      toast.error('Please enter a delivery address');
      return;
    }
    if (address.trim().length < 8) {
      toast.error('Please enter a complete delivery address with street and postal code');
      return;
    }

    setPlacing(true);
    try {
      const payload: PlaceOrderPayload = {
        delivery_address: address.trim(),
        payment_method: paymentMethod,
        notes: notes.trim(),
      };
      const order = await orderService.placeOrder(payload);
      clearCartLocal();
      toast.success('Order placed successfully');
      navigate(`/dashboard/orders/${order.id}`);
    } catch {
      toast.error('Failed to place order. Please check your network and try again.');
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return <CartSkeleton />;
  }

  const items = cart?.items ?? [];
  const total = items.reduce((sum, item) => sum + parseFloat(String(item.subtotal)), 0);
  const hasPrebookingItems = items.some((i) => i.is_prebooking);

  if (items.length === 0 && step === 'cart') {
    return (
      <Container maxWidth="narrow" className="py-[var(--space-16)] text-center min-h-dvh">
        <EmptyState
          icon={<Icon name="shopping_bag" className="w-12 h-12" />}
          iconVariant="brand"
          title="Your harvest basket is empty"
          description="Discover freshly harvested vegetables, seasonal fruits, and grains directly from verified local growers."
          action={{
            label: 'Explore Marketplace',
            onClick: () => navigate('/marketplace'),
            icon: <Icon name="eco" size="sm" />,
          }}
          className="max-w-xl mx-auto py-[var(--space-12)]"
        />

        {/* Quick Category Chips */}
        <div className="mt-[var(--space-8)] pt-[var(--space-8)] border-t border-outline-variant max-w-lg mx-auto">
          <p className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant mb-[var(--space-3)]">
            Popular Farm Categories
          </p>
          <div className="flex flex-wrap items-center justify-center gap-[var(--space-2)]">
            {POPULAR_CATEGORIES.map((chip) => (
              <button
                key={chip.cat}
                type="button"
                onClick={() => navigate(`/marketplace?category=${chip.cat}`)}
                className="relative inline-flex items-center h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] bg-surface text-on-surface border border-outline hover:border-primary hover:text-primary transition-colors state focus-ring touch-target cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container maxWidth="wide" className="py-[var(--space-6)] min-[600px]:py-[var(--space-8)] min-h-dvh">
      {/* 1. Header with Back link & Multi-step indicator */}
      <div className="flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-[var(--space-4)] pb-[var(--space-6)] border-b border-outline-variant mb-[var(--space-6)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <Link
              to="/marketplace"
              className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] -ml-2 rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface transition-colors state focus-ring touch-target shrink-0"
              aria-label="Continue shopping"
            >
              <Icon name="arrow_back" size="sm" />
            </Link>
            <h1 className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface m-0">
              {step === 'cart' ? 'Harvest Basket' : 'Checkout & Delivery'}
            </h1>
            <Badge variant="brand" size="sm" autoIcon={false}>
              {items.length} {items.length === 1 ? 'Item' : 'Items'}
            </Badge>
          </div>
          <p className="[font:var(--type-body)] text-on-surface-variant mt-[var(--space-1)] mb-0">
            {step === 'cart'
              ? 'Review your selected items and modify quantities before checking out.'
              : 'Complete your delivery destination and confirm your preferred payment option.'}
          </p>
        </div>

        {/* Multi-step Stepper Indicator */}
        <nav
          aria-label="Checkout Progress"
          className="flex items-center gap-[var(--space-2)] select-none self-end min-[600px]:self-auto shrink-0"
        >
          {/* Step 1: Cart */}
          <button
            type="button"
            onClick={() => setStep('cart')}
            className="relative inline-flex items-center gap-[var(--space-2)] px-[var(--space-2)] py-1 rounded-[var(--radius-chip)] cursor-pointer group state focus-ring touch-target"
          >
            <span
              className={cn(
                'h-9 w-9 rounded-full flex items-center justify-center [font:var(--type-label)] transition-colors',
                step === 'cart'
                  ? 'bg-primary text-on-primary ring-4 ring-primary/20'
                  : 'bg-primary-container text-on-primary-container border border-outline-variant'
              )}
            >
              {step === 'checkout' ? <Icon name="check" size="sm" /> : '1'}
            </span>
            <span
              className={cn(
                '[font:var(--type-caption)] font-medium uppercase tracking-wider transition-colors',
                step === 'cart' ? 'text-primary' : 'text-on-surface-variant group-hover:text-on-surface'
              )}
            >
              Basket
            </span>
          </button>

          {/* Stepper Connector Track */}
          <div className="w-8 min-[600px]:w-12 h-0.5 bg-surface-variant rounded-full relative overflow-hidden">
            <motion.div
              className="absolute inset-y-0 left-0 bg-primary rounded-full"
              initial={{ width: '0%' }}
              animate={{ width: step === 'checkout' ? '100%' : '0%' }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.28 }}
            />
          </div>

          {/* Step 2: Checkout */}
          <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-2)] py-1">
            <span
              className={cn(
                'h-9 w-9 rounded-full flex items-center justify-center [font:var(--type-label)] transition-colors',
                step === 'checkout'
                  ? 'bg-primary text-on-primary ring-4 ring-primary/20'
                  : 'bg-surface-variant text-on-surface-variant border border-outline-variant'
              )}
            >
              2
            </span>
            <span
              className={cn(
                '[font:var(--type-caption)] font-medium uppercase tracking-wider transition-colors',
                step === 'checkout' ? 'text-primary' : 'text-on-surface-variant'
              )}
            >
              Checkout
            </span>
          </div>
        </nav>
      </div>

      {/* 2. Main Body Grid */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)] items-start">
        {/* Left Column: Cart Items or Checkout Form */}
        <div className="min-[840px]:col-span-2 space-y-[var(--space-6)] min-w-0">
          <AnimatePresence mode="wait">
            {step === 'cart' ? (
              <motion.div
                key="cart-step"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                className="space-y-[var(--space-4)]"
              >
                {items.map((item) => {
                  const isUpdating = updatingItemId === item.id;
                  const unit = item.product_details.unit || 'kg';
                  const primaryImage =
                    item.product_details.images.find((i) => i.is_primary)?.image ||
                    item.product_details.images[0]?.image;

                  return (
                    <motion.div
                      key={item.id}
                      layout={!shouldReduceMotion}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                      className="flex flex-col min-[600px]:flex-row gap-[var(--space-4)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)] rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-outline transition-colors duration-[var(--motion-fast)] min-w-0"
                    >
                      {/* Thumbnail */}
                      <div className="h-24 w-24 min-[600px]:h-28 min-[600px]:w-28 shrink-0 flex items-center justify-center rounded-[var(--radius-media)] bg-surface-container border border-outline-variant overflow-hidden relative">
                        {primaryImage ? (
                          <img
                            src={primaryImage}
                            alt={item.product_details.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Icon name="eco" className="w-8 h-8 text-primary" />
                        )}
                        {item.is_prebooking && (
                          <div className="absolute top-1.5 left-1.5 z-10">
                            <Badge variant="warning" size="sm" autoIcon={false}>
                              Pre-Booking
                            </Badge>
                          </div>
                        )}
                      </div>

                      {/* Item Content */}
                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div className="flex items-start justify-between gap-[var(--space-3)]">
                          <div className="min-w-0">
                            <Link
                              to={`/marketplace/${item.product_details.id}`}
                              className="[font:var(--type-title)] text-on-surface hover:text-primary transition-colors line-clamp-1 focus-ring rounded-[var(--radius-xs)]"
                            >
                              {item.product_details.name}
                            </Link>
                            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 mb-0">
                              By{' '}
                              <strong className="font-medium text-on-surface">
                                {item.product_details.farmer_name || 'Verified Farmer'}
                              </strong>
                            </p>
                            <p className="[font:var(--type-caption)] font-medium text-on-surface-variant mt-1 mb-0 tabular-nums">
                              ₹{item.product_details.price} /{unit}
                            </p>
                          </div>

                          {/* Remove Button */}
                          <IconButton
                            icon="delete"
                            label={`Remove ${item.product_details.name}`}
                            onClick={() => handleRemove(item.id)}
                            className="text-on-surface-variant hover:text-error shrink-0"
                          />
                        </div>

                        {/* Stepper & Subtotal Row */}
                        <div className="flex items-center justify-between gap-[var(--space-3)] pt-[var(--space-3)] mt-[var(--space-3)] border-t border-outline-variant">
                          {/* Quantity Stepper */}
                          <div className="inline-flex items-center gap-[var(--space-1)] p-1 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(item.id, item.quantity - 1)}
                              disabled={isUpdating}
                              className="relative h-8 w-8 rounded-full inline-grid place-items-center bg-surface border border-outline-variant text-on-surface state focus-ring touch-target cursor-pointer disabled:opacity-[var(--state-disabled)] disabled:pointer-events-none"
                              aria-label="Decrease quantity"
                            >
                              <Icon name="remove" size="sm" />
                            </button>

                            <span className="w-10 text-center [font:var(--type-label)] text-on-surface tabular-nums select-none">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleUpdateQty(item.id, item.quantity + 1)}
                              disabled={isUpdating}
                              className="relative h-8 w-8 rounded-full inline-grid place-items-center bg-surface border border-outline-variant text-on-surface state focus-ring touch-target cursor-pointer disabled:opacity-[var(--state-disabled)] disabled:pointer-events-none"
                              aria-label="Increase quantity"
                            >
                              <Icon name="add" size="sm" />
                            </button>
                          </div>

                          {/* Line Subtotal */}
                          <div className="text-right">
                            <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                              Subtotal
                            </p>
                            <p className="[font:var(--type-title)] text-on-surface tabular-nums m-0">
                              {fmt(item.subtotal)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {/* Continue Shopping Link */}
                <div className="pt-[var(--space-2)]">
                  <Link
                    to="/marketplace"
                    className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-on-surface-variant hover:text-primary state focus-ring touch-target"
                  >
                    <Icon name="arrow_back" size="sm" />
                    <span>Continue Browsing Marketplace</span>
                  </Link>
                </div>
              </motion.div>
            ) : (
              /* Step 2: Comprehensive Multi-Step Checkout Experience */
              <motion.div
                key="checkout-step"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                className="space-y-[var(--space-6)]"
              >
                {/* 1. Recipient Contact Summary */}
                {user && (
                  <div className="p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface border border-outline-variant flex flex-wrap items-center justify-between gap-[var(--space-3)]">
                    <div className="flex items-center gap-[var(--space-3)] min-w-0">
                      <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                        <Icon name="person" size="sm" />
                      </div>
                      <div className="min-w-0">
                        <p className="[font:var(--type-label)] text-on-surface m-0 truncate">
                          {user.full_name || user.username}
                        </p>
                        <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                          Verified Buyer Account
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-[var(--space-4)] [font:var(--type-caption)] text-on-surface-variant flex-wrap">
                      {user.email && (
                        <span className="flex items-center gap-1.5">
                          <Icon name="mail" className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span>{user.email}</span>
                        </span>
                      )}
                      {user.phone_number && (
                        <span className="flex items-center gap-1.5">
                          <Icon name="call" className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span>{user.phone_number}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* 2. Pre-booking Alert Notice if applicable */}
                {hasPrebookingItems && (
                  <Alert variant="warning" title="Pre-Order Items Included">
                    Your basket contains crops scheduled for upcoming harvests. The farmer will prepare and dispatch these items directly on the scheduled harvest completion date.
                  </Alert>
                )}

                {/* 3. Delivery Details & Payment Card */}
                <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-6)] min-w-0">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] mb-[var(--space-3)]">
                      <div className="flex items-center gap-[var(--space-3)]">
                        <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                          <Icon name="location_on" size="sm" />
                        </div>
                        <div>
                          <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface block">
                            1. Delivery Address *
                          </span>
                          <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                            Where should our farm partner deliver your produce?
                          </p>
                        </div>
                      </div>

                      {user?.address && user.address !== address && (
                        <Button
                          type="button"
                          variant="text"
                          size="sm"
                          onClick={() => setAddress(user.address)}
                        >
                          Use Saved Profile Address
                        </Button>
                      )}
                    </div>

                    <Textarea
                      aria-label="Delivery Address"
                      rows={3}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Enter your complete street address, house/flat number, landmark, locality, and 6-digit postal code..."
                      helperText="Used by the farmer to coordinate delivery or farm pickup."
                    />
                  </div>

                  {/* 4. Payment Method Card Selector */}
                  <div className="pt-[var(--space-6)] border-t border-outline-variant">
                    <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-4)]">
                      <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                        <Icon name="credit_card" size="sm" />
                      </div>
                      <div>
                        <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface block">
                          2. Preferred Settlement Method *
                        </span>
                        <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                          Records your payment preference on the order. No online payment gateway charge runs during checkout.
                        </p>
                      </div>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Select Payment Method"
                      className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-3)]"
                    >
                      {PAYMENT_OPTIONS.map((pm) => {
                        const isSelected = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => setPaymentMethod(pm.id)}
                            className={cn(
                              'relative p-[var(--space-4)] rounded-[var(--radius-card)] border text-left transition-colors duration-[var(--motion-fast)] cursor-pointer flex flex-col justify-between gap-[var(--space-3)] state focus-ring touch-target min-w-0',
                              isSelected
                                ? 'border-primary bg-primary-container text-on-primary-container'
                                : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                            )}
                          >
                            <div className="flex items-center justify-between gap-[var(--space-2)]">
                              <div
                                className={cn(
                                  'h-9 w-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0',
                                  isSelected
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                                )}
                              >
                                <Icon name={pm.icon} size="sm" />
                              </div>
                              {isSelected && (
                                <Icon name="check_circle" filled size="sm" className="text-primary shrink-0" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <span
                                className={cn(
                                  '[font:var(--type-label)] block mb-0.5',
                                  isSelected ? 'text-on-primary-container' : 'text-on-surface'
                                )}
                              >
                                {pm.label}
                              </span>
                              <span
                                className={cn(
                                  '[font:var(--type-caption)] block',
                                  isSelected
                                    ? 'text-on-primary-container/90'
                                    : 'text-on-surface-variant'
                                )}
                              >
                                {pm.desc}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Settlement Clarification Note */}
                    <div className="mt-[var(--space-4)] p-[var(--space-3)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant [font:var(--type-caption)] text-on-surface-variant flex items-center gap-[var(--space-2)]">
                      <Icon name="info" size="sm" className="text-primary shrink-0" />
                      {paymentMethod === 'cod' ? (
                        <span>
                          <strong className="font-medium text-on-surface">Pay on Delivery:</strong>{' '}
                          Orders are submitted immediately and settled directly at delivery or pickup.
                        </span>
                      ) : paymentMethod === 'upi' ? (
                        <span>
                          <strong className="font-medium text-on-surface">Direct UPI Preference:</strong>{' '}
                          Records UPI as your preferred method. Coordinate transfer details directly with the farmer after order confirmation; no UPI gateway opens here.
                        </span>
                      ) : (
                        <span>
                          <strong className="font-medium text-on-surface">Direct Online / Bank Preference:</strong>{' '}
                          Submits your order with online transfer noted as your settlement preference; no card form or automated payment gateway runs here.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 5. Special Instructions & Harvest Notes */}
                  <div className="pt-[var(--space-6)] border-t border-outline-variant">
                    <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-3)]">
                      <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                        <Icon name="assignment" size="sm" />
                      </div>
                      <div>
                        <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface block">
                          3. Delivery Instructions &amp; Notes (Optional)
                        </span>
                        <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                          Special requests for the grower or logistics partner
                        </p>
                      </div>
                    </div>
                    <Textarea
                      aria-label="Delivery Instructions and Notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Please leave at front door, call before arrival, package carefully with dry paper..."
                    />
                  </div>
                </div>

                {/* Back to Cart Action */}
                <div className="flex items-center justify-between pt-[var(--space-1)]">
                  <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => setStep('cart')}
                    leftIcon={<Icon name="arrow_back" size="sm" />}
                  >
                    Back to Basket
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Column: Sticky Order Summary Card */}
        <div className="min-[840px]:sticky min-[840px]:top-24 min-w-0">
          <div className="rounded-[var(--radius-card)] bg-surface-container text-on-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)]">
            <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-4)]">
              <h2 className="[font:var(--type-title)] text-on-surface m-0">
                Order Breakdown
              </h2>
              {step === 'checkout' && (
                <Badge variant="brand" size="sm" autoIcon={false}>
                  Final Review
                </Badge>
              )}
            </div>

            {/* Items Summary list */}
            <div className="space-y-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant [font:var(--type-caption)]">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between items-center gap-[var(--space-2)]">
                  <span className="truncate flex-1 text-on-surface-variant">
                    {item.product_details.name}{' '}
                    <strong className="font-medium text-on-surface">×{item.quantity}</strong>
                  </span>
                  <span className="font-medium text-on-surface tabular-nums shrink-0">
                    {fmt(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            {/* Price Calculations */}
            <div className="space-y-[var(--space-2)] py-[var(--space-4)] border-b border-outline-variant [font:var(--type-caption)]">
              <div className="flex justify-between items-center text-on-surface-variant">
                <span>Produce Subtotal</span>
                <span className="font-medium text-on-surface tabular-nums">{fmt(total)}</span>
              </div>
              <div className="flex justify-between items-center text-on-surface-variant">
                <span className="flex items-center gap-1.5">
                  <span>Delivery Arrangement</span>
                  <Icon name="local_shipping" className="w-3.5 h-3.5 text-primary shrink-0" />
                </span>
                <span className="font-medium text-on-surface">Direct with Producer</span>
              </div>

              {step === 'checkout' && (
                <div className="flex justify-between items-center text-on-surface-variant pt-1">
                  <span>Settlement Preference</span>
                  <span className="font-medium text-on-surface uppercase">
                    {paymentMethod === 'cod' ? 'Pay on Delivery' : paymentMethod === 'upi' ? 'Direct UPI' : 'Online / Bank'}
                  </span>
                </div>
              )}
            </div>

            {/* Total Row */}
            <div className="py-[var(--space-4)] flex justify-between items-baseline gap-[var(--space-2)]">
              <div>
                <p className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant m-0">
                  Order Total
                </p>
                <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                  Based on listed unit prices
                </p>
              </div>
              <span className="[font:var(--type-display)] text-primary tabular-nums">
                {fmt(total)}
              </span>
            </div>

            {/* Primary Action Button */}
            <div className="pt-[var(--space-1)]">
              {step === 'cart' ? (
                <Button
                  id="proceed-to-checkout-btn"
                  fullWidth
                  variant="primary"
                  size="lg"
                  onClick={() => setStep('checkout')}
                  rightIcon={<Icon name="chevron_right" size="sm" />}
                >
                  Proceed to Checkout
                </Button>
              ) : (
                <Button
                  id="place-order-btn"
                  fullWidth
                  variant="primary"
                  size="lg"
                  onClick={handlePlaceOrder}
                  isLoading={placing}
                  disabled={placing || !address.trim()}
                  leftIcon={<Icon name="lock" size="sm" />}
                >
                  Place Farm Order · {fmt(total)}
                </Button>
              )}
            </div>

            {/* Trust Badges */}
            <div className="mt-[var(--space-5)] pt-[var(--space-5)] border-t border-outline-variant grid grid-cols-3 gap-[var(--space-2)] text-center text-on-surface-variant">
              {TRUST_BADGES.map((badge) => (
                <div key={badge.top} className="flex flex-col items-center gap-[var(--space-1)]">
                  <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-surface border border-outline-variant text-primary flex items-center justify-center">
                    <Icon name={badge.icon} size="sm" />
                  </div>
                  <span className="[font:var(--type-caption)] font-medium leading-tight">
                    {badge.top}
                    <br />
                    {badge.bottom}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
};

export default Cart;
