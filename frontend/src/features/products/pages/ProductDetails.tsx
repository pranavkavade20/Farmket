import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSEO } from '@/hooks';
import {
  AppIcon,
  Container,
  EmptyState,
  ErrorState,
  PageSkeleton,
} from '@/components/ui';
import { productService } from '@/features/products';
import type { Product } from '@/types';
import type { CropGrowth } from '@/types/crops';
import { ProductGallery } from '@/features/products/components/ProductGallery';
import { ProductPurchasePanel } from '@/features/products/components/ProductPurchasePanel';
import { ProductReviewsSection } from '@/features/products/components/ProductReviewsSection';
import { CartPrebookModal } from '@/features/products/components/CartPrebookModal';
import { WaitlistModal } from '@/features/products/components/WaitlistModal';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { formatCurrencyINR, parseNumericValue } from '@/lib/utils/format';
import { toast } from 'sonner';
import api from '@/lib/api';
import axios from 'axios';

const ProductDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [growthDetails, setGrowthDetails] = useState<CropGrowth | null>(null);
  const [settledKey, setSettledKey] = useState<string>('');
  const [loadErrorState, setLoadErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const [quantity, setQuantity] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);

  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false);

  const { addToCart } = useCart();
  const { user } = useAuth();

  const requestKey = id ? `${id}:${retryNonce}` : '';
  const isLoading = Boolean(id) && settledKey !== requestKey;
  const loadError =
    requestKey && loadErrorState?.key === requestKey ? loadErrorState.message : null;

  useSEO({
    title: product ? `${product.name} | Farmket Marketplace` : 'Harvest Details | Farmket',
    description:
      product?.description.slice(0, 160) ||
      'View product and harvest details on Farmket.',
  });

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    productService
      .getProduct(id)
      .then(async (prod) => {
        if (!isMounted) return;
        setProduct(prod);
        setLoadErrorState(null);
        setIsFollowing(Boolean(prod.is_following));
        setIsSaved(Boolean(prod.is_saved));
        setQuantity(Math.max(1, prod.minimum_order || 1));

        if (prod.active_crop_growth_id) {
          try {
            const res = await api.get<CropGrowth>(
              `/crops/${prod.active_crop_growth_id}/`
            );
            if (isMounted) setGrowthDetails(res.data);
          } catch {
            if (isMounted) setGrowthDetails(null);
          }
        } else {
          setGrowthDetails(null);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setProduct(null);
        setGrowthDetails(null);
        const isNotFound = axios.isAxiosError(err) && err.response?.status === 404;
        if (!isNotFound) {
          setLoadErrorState({
            key: requestKey,
            message: 'We could not load this harvest listing right now. Please try again.',
          });
        }
      })
      .finally(() => {
        if (isMounted) setSettledKey(requestKey);
      });

    return () => {
      isMounted = false;
    };
  }, [id, requestKey]);

  const handleAddToCart = async () => {
    if (!product) return;
    if (!user) {
      toast.error('Please sign in to add produce to your cart.', {
        action: {
          label: 'Sign In',
          onClick: () => navigate('/login'),
        },
      });
      return;
    }
    if (user.user_type !== 'buyer') {
      toast.info('Cart purchases are available on buyer accounts.');
      return;
    }
    await addToCart(product, quantity);
  };

  const handleSaveToggle = async () => {
    if (!product) return;
    if (!user) {
      toast.error('Please sign in as a buyer to save produce.', {
        action: {
          label: 'Sign In',
          onClick: () => navigate('/login'),
        },
      });
      return;
    }
    if (user.user_type !== 'buyer') {
      toast.info('Saving produce is available on buyer accounts.');
      return;
    }
    if (savingBookmark) return;
    const nextSaved = !isSaved;
    setIsSaved(nextSaved);
    setSavingBookmark(true);
    try {
      if (nextSaved) {
        await productService.saveProduct(product.slug);
        toast.success(`Saved ${product.name}`);
      } else {
        await productService.unsaveProduct(product.slug);
        toast.success(`Removed ${product.name} from saved items`);
      }
    } catch {
      setIsSaved(!nextSaved);
      toast.error('Failed to update saved item');
    } finally {
      setSavingBookmark(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!product) return;
    if (!user) {
      toast.error('Please sign in to follow harvest updates.', {
        action: {
          label: 'Sign In',
          onClick: () => navigate('/login'),
        },
      });
      return;
    }
    try {
      if (isFollowing) {
        await productService.unfollowProduct(product.slug);
        setIsFollowing(false);
        toast.success('Unfollowed harvest updates');
      } else {
        await productService.followProduct(product.slug);
        setIsFollowing(true);
        toast.success('Following crop for harvest updates');
      }
    } catch {
      toast.error('Failed to update follow status');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !user) return;
    if (!comment.trim()) {
      toast.error('Please write a review comment');
      return;
    }
    setIsSubmittingReview(true);
    try {
      const newReview = await productService.createReview(product.slug, {
        rating,
        comment: comment.trim(),
      });
      setProduct({ ...product, reviews: [newReview, ...product.reviews] });
      setRating(5);
      setComment('');
      toast.success('Review submitted');
    } catch {
      toast.error('Failed to submit review');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const formattedPrice = useMemo(() => {
    if (!product) return formatCurrencyINR(0);
    return formatCurrencyINR(parseNumericValue(product.price));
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

  if (loadError) {
    return (
      <Container maxWidth="narrow" className="py-[var(--space-12)] min-h-[70dvh] flex items-center">
        <ErrorState
          tone="error"
          title="Unable to Load Product"
          description={loadError}
          retryLabel="Try Again"
          onRetry={() => setRetryNonce((n) => n + 1)}
          action={
            <Link
              to="/marketplace"
              className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline type-label text-on-surface hover:border-primary"
            >
              <span>Back to Marketplace</span>
            </Link>
          }
        />
      </Container>
    );
  }

  if (!product) {
    return (
      <Container className="py-[var(--space-12)]">
        <EmptyState
          icon={<AppIcon name="leaf" size="2xl" />}
          iconVariant="neutral"
          title="Harvest Listing Not Found"
          description="This product may have been unlisted or the URL may be incorrect."
          action={
            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap"
            >
              Return to Marketplace
            </Link>
          }
        />
      </Container>
    );
  }

  const minOrder = Math.max(1, product.minimum_order || 1);
  const maxAvailable =
    product.is_available && product.in_stock
      ? product.stock_quantity || 0
      : product.available_quantity || 0;

  return (
    <Container maxWidth="wide" className="py-[var(--space-6)] min-[600px]:py-[var(--space-10)] min-h-dvh">
      {/* Back button & Breadcrumbs */}
      <div className="mb-[var(--space-6)] flex flex-col gap-[var(--space-2)]">
        <Link
          to="/marketplace"
          className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] -ml-3 rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target w-fit"
        >
          <AppIcon name="arrow-left" size="sm" />
          <span>Back to Marketplace</span>
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-[var(--space-2)] type-caption font-medium text-on-surface-variant"
        >
          <Link to="/" className="hover:text-on-surface rounded-[var(--radius-xs)] focus-ring">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/marketplace" className="hover:text-on-surface rounded-[var(--radius-xs)] focus-ring">
            Marketplace
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-on-surface truncate max-w-xs">
            {product.name}
          </span>
        </nav>
      </div>

      {/* Hero Section: Gallery (Left) & Commerce Panel (Right) */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)] mb-[var(--space-12)] min-w-0">
        <ProductGallery key={product.slug} product={product} />

        <ProductPurchasePanel
          product={product}
          growthDetails={growthDetails}
          user={user}
          formattedPrice={formattedPrice}
          avgRating={avgRating}
          reviewsCount={reviewsCount}
          quantity={quantity}
          onDecreaseQuantity={() => setQuantity((q) => Math.max(minOrder, q - 1))}
          onIncreaseQuantity={() =>
            setQuantity((q) => (maxAvailable > 0 ? Math.min(maxAvailable, q + 1) : q + 1))
          }
          isFollowing={isFollowing}
          isSaved={isSaved}
          savingBookmark={savingBookmark}
          onAddToCart={handleAddToCart}
          onOpenReservation={() => setIsReservationModalOpen(true)}
          onOpenWaitlist={() => setIsWaitlistModalOpen(true)}
          onToggleFollow={handleFollowToggle}
          onToggleSave={handleSaveToggle}
          onMessageFarmer={() =>
            navigate(`/messages?user=${product.farmer}`, {
              state: { userId: product.farmer },
            })
          }
          onNavigateLogin={() => navigate('/login')}
        />
      </div>

      <ProductReviewsSection
        product={product}
        user={user}
        avgRating={avgRating}
        reviewsCount={reviewsCount}
        rating={rating}
        onRatingChange={setRating}
        comment={comment}
        onCommentChange={setComment}
        isSubmittingReview={isSubmittingReview}
        onSubmitReview={handleSubmitReview}
      />

      {/* Reservation & Waitlist Modals */}
      <CartPrebookModal
        key={`reserve-${product.slug}`}
        product={product}
        isOpen={isReservationModalOpen}
        onClose={() => setIsReservationModalOpen(false)}
      />

      <WaitlistModal
        key={`waitlist-${product.slug}`}
        product={product}
        isOpen={isWaitlistModalOpen}
        onClose={() => setIsWaitlistModalOpen(false)}
      />
    </Container>
  );
};

export default ProductDetails;
