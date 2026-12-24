import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AppIcon,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  ProductCardSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  WorkspacePage,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import { farmerService, type FarmerProfileData } from '@/features/farmer/services/farmerService';
import { ProductCard, productService } from '@/features/products';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { extractApiErrorMessage, formatNumber, parseNumericValue, resolveMediaUrl } from '@/lib/utils';
import type { Product } from '@/types';

const SavedItems: React.FC = () => {
  const { t } = useI18n();
  useSEO({
    title: t('saved.seoTitle'),
    description: t('saved.seoDesc'),
  });

  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [activeTab, setActiveTab] = useState<'produce' | 'farms'>('produce');
  const [products, setProducts] = useState<Product[]>([]);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsPage, setProductsPage] = useState(1);
  const [productsHasNext, setProductsHasNext] = useState(false);

  const [farms, setFarms] = useState<FarmerProfileData[]>([]);
  const [farmsTotal, setFarmsTotal] = useState(0);
  const [farmsPage, setFarmsPage] = useState(1);
  const [farmsHasNext, setFarmsHasNext] = useState(false);

  const [settledKey, setSettledKey] = useState('');
  const [retryNonce, setRetryNonce] = useState(0);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [removingFarmId, setRemovingFarmId] = useState<number | null>(null);

  const requestKey = `${user?.id ?? 'guest'}:${productsPage}:${farmsPage}:${retryNonce}`;
  const loading = user?.user_type === 'buyer' && settledKey !== requestKey;
  const error = errorState?.key === requestKey ? errorState.message : null;

  useEffect(() => {
    if (user?.user_type !== 'buyer') return;
    let cancelled = false;

    Promise.all([
      productService.getSavedProducts(productsPage),
      farmerService.getSavedFarmers(farmsPage),
    ])
      .then(([prodRes, farmRes]) => {
        if (cancelled) return;
        setProducts(Array.isArray(prodRes.results) ? prodRes.results : []);
        setProductsTotal(typeof prodRes.count === 'number' ? prodRes.count : 0);
        setProductsHasNext(Boolean(prodRes.next));

        setFarms(Array.isArray(farmRes.results) ? farmRes.results : []);
        setFarmsTotal(typeof farmRes.count === 'number' ? farmRes.count : 0);
        setFarmsHasNext(Boolean(farmRes.next));
        setErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorState({
          key: requestKey,
          message: extractApiErrorMessage(err, t('saved.loadErrorFallback')),
        });
      })
      .finally(() => {
        if (!cancelled) setSettledKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [user, productsPage, farmsPage, requestKey, t]);

  const handleUnsaveProduct = (product: Product, nextSaved: boolean) => {
    if (!nextSaved) {
      const remaining = products.filter((item) => item.id !== product.id);
      setProducts(remaining);
      setProductsTotal((prev) => Math.max(0, prev - 1));
      if (remaining.length === 0 && productsPage > 1) {
        setProductsPage((p) => Math.max(1, p - 1));
      }
    }
  };

  const handleUnsaveFarm = async (farm: FarmerProfileData) => {
    setRemovingFarmId(farm.id);
    try {
      await farmerService.unsaveFarmer(farm.id);
      const remaining = farms.filter((item) => item.id !== farm.id);
      setFarms(remaining);
      setFarmsTotal((prev) => Math.max(0, prev - 1));
      if (remaining.length === 0 && farmsPage > 1) {
        setFarmsPage((p) => Math.max(1, p - 1));
      }
      toast.success(t('saved.removeFarmToast', { name: farm.farm_name }));
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('saved.removeFarmError')));
    } finally {
      setRemovingFarmId(null);
    }
  };

  const handleAddToCart = async (product: Product) => {
    await addToCart(product, Math.max(1, product.minimum_order || 1));
  };

  return (
    <WorkspacePage>
      <PageHeader
        title={t('saved.title')}
        description={t('saved.subtitle')}
        actions={
          <Link
            to="/marketplace"
            className="inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring whitespace-nowrap"
          >
            <AppIcon name="store" size="sm" />
            <span>{t('cart.exploreMarketplace')}</span>
          </Link>
        }
      />

      {error ? (
        <ErrorState
          tone="error"
          title={t('saved.loadErrorTitle')}
          description={error}
          retryLabel={t('common.tryAgain')}
          onRetry={() => setRetryNonce((n) => n + 1)}
        />
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'produce' | 'farms')}
        >
          <TabsList aria-label={t('saved.tabsAria')}>
            <TabsTrigger value="produce">
              {t('saved.tabProduce', { count: formatNumber(productsTotal, 0) })}
            </TabsTrigger>
            <TabsTrigger value="farms">
              {t('saved.tabFarms', { count: formatNumber(farmsTotal, 0) })}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="produce">
            {loading ? (
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-3 gap-[var(--space-5)]">
                {Array.from({ length: 3 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : products.length === 0 ? (
              <EmptyState
                icon={<AppIcon name="bookmark" size="2xl" />}
                iconVariant="brand"
                title={t('saved.emptyProduceTitle')}
                description={t('saved.emptyProduceDesc')}
                action={{
                  label: t('saved.browseMarketplace'),
                  onClick: () => navigate('/marketplace'),
                }}
              />
            ) : (
              <div className="space-y-[var(--space-5)]">
                <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-3 gap-[var(--space-5)]">
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={{ ...product, is_saved: true }}
                      onAddToCart={handleAddToCart}
                      onSaveChange={handleUnsaveProduct}
                    />
                  ))}
                </div>

                {(productsPage > 1 || productsHasNext) && (
                  <div className="flex items-center justify-between pt-[var(--space-2)]">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={productsPage <= 1}
                      onClick={() => setProductsPage((p) => Math.max(1, p - 1))}
                    >
                      {t('common.previous')}
                    </Button>
                    <span className="type-caption text-on-surface-variant">
                      {t('saved.pageIndicator', { page: productsPage })}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!productsHasNext}
                      onClick={() => setProductsPage((p) => p + 1)}
                    >
                      {t('common.next')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="farms">
            {loading ? (
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
                {Array.from({ length: 2 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : farms.length === 0 ? (
              <EmptyState
                icon={<AppIcon name="store" size="2xl" />}
                iconVariant="brand"
                title={t('saved.emptyFarmsTitle')}
                description={t('saved.emptyFarmsDesc')}
                action={{
                  label: t('saved.discoverFarmers'),
                  onClick: () => navigate('/marketplace'),
                }}
              />
            ) : (
              <div className="space-y-[var(--space-5)]">
                <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
                  {farms.map((farm) => {
                    const ratingNum = parseNumericValue(farm.rating);
                    return (
                      <Card
                        key={farm.id}
                        variant="default"
                        className="p-[var(--space-5)] flex flex-col justify-between gap-[var(--space-4)]"
                      >
                        <div className="flex items-start gap-[var(--space-3)] min-w-0">
                          <Avatar
                            src={resolveMediaUrl(farm.user.profile_picture) || undefined}
                            alt={farm.farm_name}
                            fallback={(farm.farm_name || 'F').charAt(0)}
                            size="lg"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                to={`/farmers/${farm.user.id}`}
                                className="type-title text-on-surface hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                              >
                                {farm.farm_name}
                              </Link>
                              {Boolean(farm.is_farmer_verified) && (
                                <AppIcon
                                  name="shield-check"
                                  size="sm"
                                  className="text-primary shrink-0"
                                  aria-label={t('saved.verifiedProducerAria')}
                                />
                              )}
                            </div>

                            {farm.location && (
                              <p className="type-caption text-on-surface-variant flex items-center gap-1 mt-1 mb-0">
                                <AppIcon name="map-pin" size="xs" className="shrink-0" />
                                <span className="truncate">{farm.location}</span>
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-[var(--space-2)] mt-[var(--space-2)]">
                              {farm.organic_certified && (
                                <Badge variant="success" size="sm" autoIcon={false}>
                                  {t('saved.organicSelfDeclared')}
                                </Badge>
                              )}
                              {ratingNum > 0 && (
                                <span className="inline-flex items-center gap-1 type-caption font-medium text-on-surface tabular-nums">
                                  <AppIcon name="star" filled size="xs" className="text-warning" />
                                  {ratingNum.toFixed(1)}
                                </span>
                              )}
                              {farm.total_sales > 0 && (
                                <span className="type-caption text-on-surface-variant tabular-nums">
                                  {t('saved.salesCount', { count: formatNumber(farm.total_sales, 0) })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-[var(--space-2)] pt-[var(--space-3)] border-t border-outline-variant">
                          <Link
                            to={`/farmers/${farm.user.id}`}
                            className="flex-1 inline-flex items-center justify-center gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring whitespace-nowrap"
                          >
                            <span>{t('saved.viewStorefront')}</span>
                            <AppIcon name="arrow-up-right" size="xs" />
                          </Link>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            isLoading={removingFarmId === farm.id}
                            onClick={() => void handleUnsaveFarm(farm)}
                            leftIcon={<AppIcon name="trash" size="xs" />}
                          >
                            {t('common.remove')}
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>

                {(farmsPage > 1 || farmsHasNext) && (
                  <div className="flex items-center justify-between pt-[var(--space-2)]">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={farmsPage <= 1}
                      onClick={() => setFarmsPage((p) => Math.max(1, p - 1))}
                    >
                      {t('common.previous')}
                    </Button>
                    <span className="type-caption text-on-surface-variant">
                      {t('saved.pageIndicator', { page: farmsPage })}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!farmsHasNext}
                      onClick={() => setFarmsPage((p) => p + 1)}
                    >
                      {t('common.next')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </WorkspacePage>
  );
};

export default SavedItems;
