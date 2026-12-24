import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import {
  AppIcon,
  Button,
  Container,
  EmptyState,
  ErrorState,
  PageSkeleton,
  ProductCardSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { ProductCard } from '@/features/products';
import { FarmerProfileHeader } from '../components/FarmerProfileHeader';
import { FarmerAboutTab } from '../components/FarmerAboutTab';
import { farmerService, type FarmerProfileData } from '../services/farmerService';
import type { Product } from '@/types';
import { formatNumber } from '@/lib/utils/format';
import { toast } from 'sonner';

export const FarmerProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const { t } = useI18n();

  const [profile, setProfile] = useState<FarmerProfileData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [settledKey, setSettledKey] = useState<string>('');
  const [loadErrorState, setLoadErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [activeTab, setActiveTab] = useState<'produce' | 'about'>('produce');
  const [isSavedFarm, setIsSavedFarm] = useState(false);
  const [savingFarm, setSavingFarm] = useState(false);
  const [receiveUpdates, setReceiveUpdates] = useState(true);
  const [togglingUpdates, setTogglingUpdates] = useState(false);

  const requestKey = id ? `${id}:${retryNonce}` : '';
  const isLoading = Boolean(id) && settledKey !== requestKey;
  const loadError =
    requestKey && loadErrorState?.key === requestKey ? loadErrorState.message : null;

  useSEO({
    title: profile
      ? t('farmerProfile.seoTitle', { name: profile.farm_name })
      : t('farmerProfile.seoTitleDefault'),
    description: profile
      ? profile.location
        ? t('farmerProfile.seoDescWithLocation', {
            name: profile.farm_name,
            location: profile.location,
          })
        : t('farmerProfile.seoDesc', { name: profile.farm_name })
      : t('farmerProfile.seoDescDefault'),
  });

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    farmerService
      .getFarmerProfile(id)
      .then((data) => {
        if (!isMounted) return null;
        setProfile(data);
        setIsSavedFarm(Boolean(data.is_saved));
        setReceiveUpdates(data.receive_updates ?? true);
        setLoadErrorState(null);
        return farmerService.getFarmerProducts(data.user.id);
      })
      .then((farmerProducts) => {
        if (!isMounted || !farmerProducts) return;
        setProducts(Array.isArray(farmerProducts) ? farmerProducts : []);
      })
      .catch(() => {
        if (!isMounted) return;
        setProfile(null);
        setProducts([]);
        setLoadErrorState({
          key: requestKey,
          message: t('farmerProfile.loadErrorDesc'),
        });
      })
      .finally(() => {
        if (isMounted) setSettledKey(requestKey);
      });

    return () => {
      isMounted = false;
    };
  }, [id, requestKey, t]);

  const handleRetry = () => {
    if (!id) return;
    setRetryNonce((prev) => prev + 1);
  };

  const isOwner = Boolean(
    currentUser && profile && currentUser.id === profile.user.id
  );

  const handleToggleSaveFarm = async () => {
    if (!profile) return;
    if (!currentUser) {
      toast.error(t('farmerProfile.signInSaveFarm'), {
        action: { label: t('product.signInAction'), onClick: () => navigate('/login') },
      });
      return;
    }
    if (currentUser.user_type !== 'buyer') {
      toast.info(t('farmerProfile.buyerSaveFarmOnly'));
      return;
    }
    if (savingFarm) return;
    const nextSaved = !isSavedFarm;
    setIsSavedFarm(nextSaved);
    setSavingFarm(true);
    try {
      if (nextSaved) {
        await farmerService.saveFarmer(profile.id);
        toast.success(t('farmerProfile.savedFarmToast', { name: profile.farm_name }));
      } else {
        await farmerService.unsaveFarmer(profile.id);
        toast.success(t('farmerProfile.removedFarmToast', { name: profile.farm_name }));
      }
    } catch {
      setIsSavedFarm(!nextSaved);
      toast.error(t('farmerProfile.updateSavedFarmError'));
    } finally {
      setSavingFarm(false);
    }
  };

  const handleToggleFollowUpdates = async () => {
    if (!profile || !currentUser || currentUser.user_type !== 'buyer' || !isSavedFarm || togglingUpdates) return;
    const nextVal = !receiveUpdates;
    setReceiveUpdates(nextVal);
    setTogglingUpdates(true);
    try {
      await farmerService.toggleFollowUpdates(profile.id, nextVal);
      toast.success(
        nextVal
          ? t('farmerProfile.alertsOnToast', { name: profile.farm_name })
          : t('farmerProfile.alertsMutedToast', { name: profile.farm_name })
      );
    } catch {
      setReceiveUpdates(!nextVal);
      toast.error(t('farmerProfile.alertsErrorToast'));
    } finally {
      setTogglingUpdates(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: profile?.farm_name || t('farmerProfile.headerTitle'),
          text: t('farmerProfile.shareWebText', { name: profile?.farm_name || '' }),
          url,
        });
      } catch {
        // User cancelled share
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success(t('farmerProfile.linkCopiedToast'));
    }
  };

  const handleMessageFarmer = () => {
    if (!currentUser) {
      toast.error(t('farmerProfile.signInMessage'), {
        action: {
          label: t('product.signInAction'),
          onClick: () => navigate('/login'),
        },
      });
      return;
    }
    navigate(
      profile?.user?.id ? `/messages?user=${profile.user.id}` : '/messages',
      profile?.user?.id ? { state: { userId: profile.user.id } } : undefined
    );
  };

  const handleAddToCart = async (product: Product) => {
    if (!currentUser) {
      toast.error(t('product.signInToCart'), {
        action: {
          label: t('product.signInAction'),
          onClick: () => navigate('/login'),
        },
      });
      return;
    }
    if (currentUser.user_type !== 'buyer') {
      toast.info(t('product.buyerCartOnly'));
      return;
    }
    await addToCart(product, Math.max(1, product.minimum_order || 1));
  };

  if (id && isLoading && !profile) {
    return (
      <Container className="py-[var(--space-8)] min-h-dvh">
        <PageSkeleton />
      </Container>
    );
  }

  if (!id || loadError || !profile) {
    return (
      <Container
        maxWidth="narrow"
        className="py-[var(--space-12)] min-h-[70dvh] flex items-center"
      >
        <ErrorState
          tone="error"
          title={t('farmerProfile.unavailableTitle')}
          description={
            !id
              ? t('farmerProfile.missingId')
              : loadError || t('farmerProfile.loadErrorFallback')
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-[var(--space-3)]">
              {id && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleRetry}
                  isLoading={isLoading}
                  leftIcon={<AppIcon name="refresh" size="sm" />}
                >
                  {t('common.tryAgain')}
                </Button>
              )}
              <Link
                to="/marketplace"
                className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline type-label text-on-surface hover:border-primary"
              >
                <span>{t('saved.browseMarketplace')}</span>
              </Link>
            </div>
          }
        />
      </Container>
    );
  }

  return (
    <div className="bg-background min-h-dvh pb-24">
      {/* 1. Architectural Botanical Banner Surface (theme-adaptive, zero third-party stock requests) */}
      <div
        aria-hidden="true"
        className="relative w-full h-40 min-[600px]:h-48 min-[840px]:h-56 overflow-hidden border-b border-outline-variant bg-gradient-to-br from-primary-container via-surface-container to-secondary-container"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_30%,color-mix(in_srgb,var(--color-primary)_14%,transparent)_0%,transparent_55%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
      </div>

      <Container className="-mt-16 min-[600px]:-mt-20 relative z-10">
        {/* 2. Storefront Header Card */}
        <FarmerProfileHeader
          profile={profile}
          isOwner={isOwner}
          canSaveFarm={!isOwner && currentUser?.user_type !== 'farmer' && currentUser?.user_type !== 'admin'}
          isSavedFarm={isSavedFarm}
          savingFarm={savingFarm}
          receiveUpdates={receiveUpdates}
          togglingUpdates={togglingUpdates}
          onToggleSaveFarm={handleToggleSaveFarm}
          onToggleUpdates={handleToggleFollowUpdates}
          onShare={handleShare}
          onMessageFarmer={handleMessageFarmer}
        />

        {/* 3. Storefront Navigation Tabs & Content */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'produce' | 'about')}
        >
          <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-end justify-between gap-[var(--space-2)] border-b border-outline-variant mb-[var(--space-6)]">
            <TabsList
              aria-label={t('farmerProfile.tabsAria')}
              className="border-b-0 flex-1"
            >
              <TabsTrigger value="produce">
                {t('farmerProfile.tabProduce', { count: formatNumber(products.length, 0) })}
              </TabsTrigger>
              <TabsTrigger value="about">{t('farmerProfile.tabAbout')}</TabsTrigger>
            </TabsList>

            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 type-label text-link hover:underline py-[var(--space-2)] min-[600px]:pb-[var(--space-3)] shrink-0 focus-ring rounded-[var(--radius-xs)] self-start min-[600px]:self-end"
            >
              <span>{t('farmerProfile.allMarketplaceProduce')}</span>
              <AppIcon name="arrow-right" size="sm" />
            </Link>
          </div>

          <TabsContent value="produce">
            {isLoading ? (
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-[var(--space-6)]">
                {Array.from({ length: 4 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : products.length > 0 ? (
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-[var(--space-6)]">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<AppIcon name="leaf" size="xl" />}
                iconVariant="brand"
                title={t('farmerProfile.noProduceTitle')}
                description={t('farmerProfile.noProduceDesc', { name: profile.farm_name })}
                action={{
                  label: t('cart.exploreMarketplace'),
                  onClick: () => navigate('/marketplace'),
                  variant: 'primary',
                }}
              />
            )}
          </TabsContent>

          <TabsContent value="about">
            <FarmerAboutTab
              profile={profile}
              onMessageFarmer={handleMessageFarmer}
            />
          </TabsContent>
        </Tabs>
      </Container>
    </div>
  );
};

export default FarmerProfile;
