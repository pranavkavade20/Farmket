import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSEO } from '@/hooks';
import {
  Badge,
  Button,
  Container,
  EmptyState,
  Icon,
  PageSkeleton,
  Textarea,
} from '@/components/ui';
import { productService } from '@/features/products';
import type { Product } from '@/types';
import CropTimeline from '@/features/products/components/CropTimeline';
import { HarvestCountdown } from '@/features/products/components/HarvestCountdown';
import { CropProgressBar } from '@/features/products/components/CropProgressBar';
import { DemandMeter } from '@/features/products/components/DemandMeter';
import { ProductStatusBadge } from '@/features/products/components/ProductStatusBadge';
import { ReservationModal } from '@/features/products/components/ReservationModal';
import { WaitlistModal } from '@/features/products/components/WaitlistModal';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { toast } from 'sonner';
import api from '@/lib/api';
import { cn } from '@/lib/utils/cn';

const ProductDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [growthDetails, setGrowthDetails] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);

  // Modals
  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false);

  const { addToCart } = useCart();
  const { user } = useAuth();

  useSEO({
    title: product ? `${product.name} | Farmket Marketplace` : 'Harvest Details | Farmket',
    description: product?.description.slice(0, 160) || 'View product and harvest details on Farmket.',
  });

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    productService
      .getProduct(id)
      .then(async (prod) => {
        if (!isMounted) return;
        setProduct(prod);
        setIsFollowing(prod.is_following);
        setQuantity(prod.minimum_order || 1);
        if (prod.active_crop_growth_id) {
          try {
            const res = await api.get(`/crops/crop-growths/${prod.active_crop_growth_id}/`);
            if (isMounted) setGrowthDetails(res.data);
          } catch (err) {
            console.error('Failed to load growth details', err);
          }
        }
      })
      .catch(() => {
        if (isMounted) toast.error('Failed to load product details');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleAddToCart = async () => {
    if (!product) return;
    if (!user) {
      toast.error('Please log in to add items to cart', { icon: '🔒' });
      return;
    }
    await addToCart(product, quantity);
  };

  const handleFollowToggle = async () => {
    if (!product || !user) {
      toast.error('Please log in to follow');
      return;
    }
    try {
      if (isFollowing) {
        await productService.unfollowProduct(product.slug);
        setIsFollowing(false);
        toast.success('Unfollowed crop');
      } else {
        await productService.followProduct(product.slug);
        setIsFollowing(true);
        toast.success('Following crop for updates');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to update follow status');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !user) return;
    if (!comment.trim()) {
      toast.error('Please write a comment');
      return;
    }
    setIsSubmittingReview(true);
    try {
      const newReview = await productService.createReview(product.slug, { rating, comment });
      setProduct({ ...product, reviews: [newReview, ...product.reviews] });
      setRating(5);
      setComment('');
      toast.success('Review submitted successfully!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to submit review');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const formattedPrice = useMemo(() => {
    if (!product) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(parseFloat(product.price || '0'));
  }, [product]);

  const { avgRating, reviewsCount } = useMemo(() => {
    if (product && product.reviews && product.reviews.length > 0) {
      const sum = product.reviews.reduce((s, r) => s + (r.rating || 0), 0);
      return {
        avgRating: (sum / product.reviews.length).toFixed(1),
        reviewsCount: product.reviews.length,
      };
    }
    return { avgRating: null, reviewsCount: 0 };
  }, [product]);

  if (isLoading) {
    return <PageSkeleton variant="grid" delayMs={150} />;
  }

  if (!product) {
    return (
      <Container className="py-[var(--space-12)]">
        <EmptyState
          icon={<Icon name="eco" className="w-12 h-12" />}
          iconVariant="neutral"
          title="Harvest Listing Not Found"
          description="This product may have been unlisted or the URL may be incorrect."
          action={
            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] state focus-ring touch-target whitespace-nowrap"
            >
              Return to Marketplace
            </Link>
          }
        />
      </Container>
    );
  }

  const images = product.images.length > 0 ? product.images.map((img) => img.image) : [];

  const renderCTA = () => {
    if (!user) {
      return (
        <Button
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          onClick={() => navigate('/login')}
        >
          Sign In to Buy
        </Button>
      );
    }

    if (user.user_type === 'farmer' || user.user_type === 'admin') {
      return (
        <Button
          type="button"
          variant="outline"
          size="lg"
          fullWidth
          disabled
        >
          {user.user_type === 'farmer' ? 'Farmers Cannot Buy' : 'Admins Cannot Buy'}
        </Button>
      );
    }

    switch (product.market_state) {
      case 'AVAILABLE_NOW':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<Icon name="shopping_cart" size="sm" />}
            onClick={handleAddToCart}
          >
            Buy Now
          </Button>
        );
      case 'LOW_STOCK':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<Icon name="shopping_cart" size="sm" />}
            onClick={handleAddToCart}
          >
            Buy Now (Low Stock)
          </Button>
        );
      case 'READY_FOR_PREBOOKING':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<Icon name="calendar_month" size="sm" />}
            onClick={() => setIsReservationModalOpen(true)}
          >
            Reserve Harvest
          </Button>
        );
      case 'READY_TO_HARVEST':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<Icon name="calendar_month" size="sm" />}
            onClick={() => setIsReservationModalOpen(true)}
          >
            Priority Harvest Reservation
          </Button>
        );
      case 'SOLD_OUT':
        return (
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            onClick={() => setIsWaitlistModalOpen(true)}
          >
            Join Waiting List
          </Button>
        );
      default:
        return (
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            disabled
          >
            Unavailable
          </Button>
        );
    }
  };

  return (
    <Container maxWidth="wide" className="py-[var(--space-6)] min-[600px]:py-[var(--space-10)] min-h-dvh">
      {/* Back button & Breadcrumbs */}
      <div className="mb-[var(--space-6)] flex flex-col gap-[var(--space-2)]">
        <Link
          to="/marketplace"
          className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] -ml-3 rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target w-fit"
        >
          <Icon name="arrow_back" size="sm" />
          <span>Back to Marketplace</span>
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-[var(--space-2)] [font:var(--type-caption)] font-medium text-on-surface-variant"
        >
          <Link to="/" className="hover:text-on-surface rounded-[var(--radius-xs)] focus-ring">
            Home
          </Link>
          <span>/</span>
          <Link to="/marketplace" className="hover:text-on-surface rounded-[var(--radius-xs)] focus-ring">
            Marketplace
          </Link>
          <span>/</span>
          <span className="text-on-surface truncate max-w-xs">
            {product.name}
          </span>
        </nav>
      </div>

      {/* Hero Section: Gallery (Left) & Info (Right) */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)] mb-[var(--space-12)] min-w-0">
        {/* Left: Image Gallery */}
        <div className="space-y-[var(--space-4)] min-w-0">
          <div className="aspect-[4/3] min-[600px]:aspect-square rounded-[var(--radius-card)] overflow-hidden bg-surface-container border border-outline-variant relative flex items-center justify-center p-[var(--space-6)] min-[600px]:p-[var(--space-10)]">
            {images.length > 0 ? (
              <img
                src={images[activeImage]}
                alt={product.name}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-on-surface-variant">
                <Icon name="eco" className="w-16 h-16" />
                <span className="[font:var(--type-caption)] mt-[var(--space-2)]">Farm Harvest</span>
              </div>
            )}

            {/* Overlay Badges */}
            <div className="absolute top-[var(--space-4)] left-[var(--space-4)] flex flex-col gap-[var(--space-2)] z-10">
              <ProductStatusBadge product={product} />
              {product.is_organic && (
                <Badge
                  variant="brand"
                  size="sm"
                  icon={<Icon name="eco" size="sm" />}
                >
                  Certified Organic
                </Badge>
              )}
            </div>
          </div>

          {/* Thumbnails Row */}
          {images.length > 1 && (
            <div className="flex gap-[var(--space-3)] overflow-x-auto pb-[var(--space-2)] custom-scrollbar">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={cn(
                    'relative h-[var(--size-list-row-tall)] w-[var(--size-list-row-tall)] shrink-0 rounded-[var(--radius-media)] overflow-hidden border-2 transition-colors p-[var(--space-1)] bg-surface focus-ring cursor-pointer',
                    activeImage === idx
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'border-outline-variant opacity-75 hover:opacity-100 hover:border-outline'
                  )}
                  aria-label={`View image ${idx + 1}`}
                >
                  <img
                    src={img}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover rounded-[var(--radius-sm)]"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info & Commerce Actions */}
        <div className="flex flex-col justify-start min-w-0">
          <div className="mb-[var(--space-6)]">
            <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-primary mb-[var(--space-2)] inline-block">
              {product.category_name || 'Farm Produce'}
            </span>

            <h1 className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface mb-[var(--space-3)] m-0">
              {product.name}
            </h1>

            {/* Ratings & Farmer Attribution Row */}
            <div className="flex flex-wrap items-center gap-[var(--space-2)] mb-[var(--space-5)]">
              {avgRating ? (
                <div className="inline-flex items-center gap-[var(--space-1)] bg-warning-container text-on-surface border border-warning/20 px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] [font:var(--type-label)]">
                  <Icon name="star" filled size="sm" className="text-warning" />
                  <span>
                    {avgRating} ({reviewsCount} review{reviewsCount !== 1 ? 's' : ''})
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-[var(--space-1)] bg-primary-container text-on-primary-container border border-primary/20 px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] [font:var(--type-label)]">
                  <Icon name="auto_awesome" size="sm" />
                  <span>Fresh Harvest • New</span>
                </div>
              )}

              <div className="inline-flex items-center gap-[var(--space-1)] text-on-surface [font:var(--type-label)] bg-surface-container border border-outline-variant px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)]">
                <Icon name="location_on" size="sm" className="text-primary" />
                <span title={product.farmer_name || 'Verified Farmer'}>
                  {product.farmer_name || 'Verified Farmer'}
                </span>
                <Icon name="verified" size="sm" className="text-primary" />
              </div>
            </div>

            {/* Pricing Section */}
            <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-2)] pb-[var(--space-5)] border-b border-outline-variant">
              <div className="flex items-baseline gap-[var(--space-2)]">
                <span className="[font:var(--type-display)] tabular-nums text-on-surface">
                  {formattedPrice}
                </span>
                <span className="[font:var(--type-body-large)] text-on-surface-variant">
                  / {product.unit}
                </span>
              </div>
              <span className="[font:var(--type-body)] text-on-surface-variant">
                {product.is_available && product.in_stock
                  ? `${product.available_quantity} ${product.unit} available in stock`
                  : 'Currently not in stock'}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="mb-[var(--space-6)]">
            <h3 className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider mb-[var(--space-2)] m-0">
              About This Harvest
            </h3>
            <p className="[font:var(--type-body-large)] text-on-surface-variant m-0">
              {product.description ||
                'Freshly harvested agricultural produce delivered straight from the farm to your doorstep. Grown with dedication and sustainable farm management.'}
            </p>
          </div>

          {/* Crop Growth & Pre-booking card if linked */}
          {product.market_state !== 'AVAILABLE_NOW' && product.active_crop_growth_id && (
            <div className="mb-[var(--space-6)] bg-surface-container rounded-[var(--radius-card)] p-[var(--space-5)] border border-outline-variant">
              <div className="flex flex-wrap justify-between items-start gap-[var(--space-3)] mb-[var(--space-4)]">
                <div>
                  <h3 className="[font:var(--type-subtitle)] text-on-surface m-0">
                    Crop Growth &amp; Pre-booking
                  </h3>
                  <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                    Real-time status of this harvest batch
                  </p>
                </div>
                {product.harvest_countdown > 0 && (
                  <HarvestCountdown days={product.harvest_countdown} />
                )}
              </div>

              <CropProgressBar
                progress={product.progress}
                stage={product.stage}
                className="mb-[var(--space-4)]"
              />

              <div className="grid grid-cols-2 gap-[var(--space-3)] mb-[var(--space-4)]">
                <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-3)] border border-outline-variant">
                  <p className="[font:var(--type-caption)] text-on-surface-variant font-medium uppercase mb-0.5 m-0">
                    Reserved
                  </p>
                  <p className="[font:var(--type-subtitle)] tabular-nums text-on-surface m-0">
                    {product.reserved_quantity} {product.unit}
                  </p>
                </div>
                <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-3)] border border-outline-variant">
                  <p className="[font:var(--type-caption)] text-on-surface-variant font-medium uppercase mb-0.5 m-0">
                    Remaining
                  </p>
                  <p className="[font:var(--type-subtitle)] tabular-nums text-on-surface m-0">
                    {product.available_quantity} {product.unit}
                  </p>
                </div>
              </div>

              {product.reservation_count > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pt-[var(--space-3)] border-t border-outline-variant">
                  <span className="[font:var(--type-caption)] font-medium text-on-surface-variant">
                    {product.reservation_count} buyers currently reserved
                  </span>
                  <DemandMeter reservationCount={product.reservation_count} />
                </div>
              )}
            </div>
          )}

          {growthDetails && growthDetails.stage_history && (
            <div className="mb-[var(--space-6)] bg-surface rounded-[var(--radius-card)] p-[var(--space-5)] border border-outline-variant">
              <CropTimeline
                currentStage={product.stage}
                history={growthDetails.stage_history}
              />
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-col gap-[var(--space-3)] mt-auto">
            {['AVAILABLE_NOW', 'LOW_STOCK'].includes(product.market_state) &&
              user?.user_type !== 'farmer' &&
              user?.user_type !== 'admin' ? (
              <div className="flex items-center gap-[var(--space-3)]">
                {/* Quantity Stepper */}
                <div className="flex items-center bg-surface border border-outline rounded-[var(--radius-button)] h-[var(--size-search-h)] p-[var(--space-1)] shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full bg-surface-container text-on-surface flex items-center justify-center state focus-ring cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Icon name="remove" size="sm" />
                  </button>
                  <span className="w-12 text-center [font:var(--type-label)] tabular-nums text-on-surface">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full bg-surface-container text-on-surface flex items-center justify-center state focus-ring cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Icon name="add" size="sm" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">{renderCTA()}</div>
              </div>
            ) : (
              <div className="w-full">{renderCTA()}</div>
            )}

            {user?.user_type !== 'farmer' && (
              <div className="flex flex-col min-[600px]:flex-row items-center gap-[var(--space-3)]">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  fullWidth
                  leftIcon={
                    <Icon
                      name="favorite"
                      filled={isFollowing}
                      size="sm"
                      className={isFollowing ? 'text-error' : undefined}
                    />
                  }
                  className={cn(
                    isFollowing
                      ? 'bg-error-container text-on-surface border-error/40'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                  onClick={handleFollowToggle}
                >
                  {isFollowing ? 'Following Harvest' : 'Follow Harvest'}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  fullWidth
                  leftIcon={<Icon name="chat" size="sm" className="text-primary" />}
                  onClick={() =>
                    navigate('/messages', { state: { userId: product.farmer } })
                  }
                >
                  Message Farmer
                </Button>
              </div>
            )}
          </div>

          {/* Quality Guarantees */}
          <div className="grid grid-cols-2 gap-[var(--space-4)] mt-[var(--space-8)] pt-[var(--space-6)] border-t border-outline-variant">
            <div className="flex items-center gap-[var(--space-3)] min-w-0">
              <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Icon name="local_shipping" size="sm" />
              </div>
              <div className="min-w-0">
                <h4 className="[font:var(--type-label)] text-on-surface m-0">Fast Dispatch</h4>
                <p className="[font:var(--type-caption)] text-on-surface-variant m-0">Direct from farm</p>
              </div>
            </div>

            <div className="flex items-center gap-[var(--space-3)] min-w-0">
              <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Icon name="verified_user" size="sm" />
              </div>
              <div className="min-w-0">
                <h4 className="[font:var(--type-label)] text-on-surface m-0">Fresh Quality</h4>
                <p className="[font:var(--type-caption)] text-on-surface-variant m-0">100% verified harvest</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <div className="pt-[var(--space-10)] border-t border-outline-variant">
        <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)] mb-[var(--space-8)]">
          <div>
            <h2 className="[font:var(--type-headline)] text-on-surface m-0">
              Customer Reviews &amp; Feedback
            </h2>
            <p className="[font:var(--type-body)] text-on-surface-variant mt-[var(--space-1)] m-0">
              Genuine experiences from verified buyers who received this produce
            </p>
          </div>

          {avgRating && (
            <div className="inline-flex items-center gap-[var(--space-2)] bg-surface px-[var(--space-4)] py-[var(--space-2)] rounded-[var(--radius-card)] border border-outline-variant w-fit">
              <Icon name="star" filled size="sm" className="text-warning" />
              <span className="[font:var(--type-label)] text-on-surface">{avgRating}</span>
              <span className="[font:var(--type-caption)] text-on-surface-variant">
                ({reviewsCount} reviews)
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)] min-[1200px]:gap-[var(--space-8)]">
          {/* Reviews List */}
          <div className="min-[840px]:col-span-2 space-y-[var(--space-4)] min-w-0">
            {product.reviews.length === 0 ? (
              <EmptyState
                size="sm"
                icon={<Icon name="chat" className="w-10 h-10" />}
                title="No reviews for this harvest yet. Be the first to share your experience!"
              />
            ) : (
              product.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-surface p-[var(--space-5)] min-[600px]:p-[var(--space-6)] rounded-[var(--radius-card)] border border-outline-variant"
                >
                  <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-2)]">
                    <span className="[font:var(--type-subtitle)] text-on-surface">
                      {rev.buyer_name || 'Verified Buyer'}
                    </span>
                    <span className="[font:var(--type-caption)] text-on-surface-variant">
                      {new Date(rev.created_at).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>

                  <div className="flex gap-[var(--space-1)] mb-[var(--space-3)]">
                    {[...Array(5)].map((_, i) => (
                      <Icon
                        key={i}
                        name="star"
                        filled={i < rev.rating}
                        className={cn(
                          'w-4 h-4',
                          i < rev.rating ? 'text-warning' : 'text-outline-variant'
                        )}
                      />
                    ))}
                  </div>

                  <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                    {rev.comment}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Write a Review Card */}
          <div className="h-fit min-[840px]:sticky min-[840px]:top-24 bg-surface p-[var(--space-6)] rounded-[var(--radius-card)] border border-outline-variant min-w-0">
            <h3 className="[font:var(--type-title)] text-on-surface mb-[var(--space-4)] m-0">
              Write a Review
            </h3>

            {user ? (
              user.id === product.farmer ? (
                <div className="text-center py-[var(--space-6)]">
                  <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                    You cannot review your own harvest listing.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-[var(--space-4)]">
                  <div>
                    <label className="block [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider mb-[var(--space-2)]">
                      Your Rating
                    </label>
                    <div className="flex gap-[var(--space-1)]">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-flex items-center justify-center state focus-ring touch-target cursor-pointer"
                          aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                        >
                          <Icon
                            name="star"
                            filled={star <= rating}
                            className={cn(
                              'w-6 h-6 transition-colors',
                              star <= rating ? 'text-warning' : 'text-outline-variant'
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <Textarea
                    label="Your Comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={4}
                    placeholder="Share details about produce freshness, packaging, and quality..."
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    isLoading={isSubmittingReview}
                  >
                    Submit Review
                  </Button>
                </form>
              )
            ) : (
              <div className="text-center py-[var(--space-6)] space-y-[var(--space-4)]">
                <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                  Please sign in to share a review for this harvest.
                </p>
                <Link
                  to="/login"
                  className="relative inline-flex items-center justify-center w-full min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] state focus-ring touch-target whitespace-nowrap"
                >
                  Sign In to Review
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reservation & Waitlist Modals */}
      <ReservationModal
        product={product}
        isOpen={isReservationModalOpen}
        onClose={() => setIsReservationModalOpen(false)}
      />

      <WaitlistModal
        product={product}
        isOpen={isWaitlistModalOpen}
        onClose={() => setIsWaitlistModalOpen(false)}
      />
    </Container>
  );
};

export default ProductDetails;
