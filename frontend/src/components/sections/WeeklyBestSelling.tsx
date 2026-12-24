import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '@/features/products';
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  type Variants,
} from 'framer-motion';
import {
  AppIcon,
  Button,
  EmptyState,
  ProductCardSkeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';
import type { Product, Category } from '@/types';

interface WeeklyBestSellingProps {
  products: Product[];
  onAddToCart: (product: Product) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  categories?: Category[];
  isLoading?: boolean;
}

const ALL_PRODUCE_TAB = 'All Produce';
const FALLBACK_TABS = [
  ALL_PRODUCE_TAB,
  'Fresh Vegetables',
  'Fruits',
  'Grains & Pulses',
  'Spices & Herbs',
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATION.base, ease: MOTION_EASE.decelerate },
  },
};

export const WeeklyBestSelling = ({
  products,
  onAddToCart,
  activeTab,
  setActiveTab,
  categories = [],
  isLoading = false,
}: WeeklyBestSellingProps) => {
  const { t } = useI18n();
  const shouldReduceMotion = useReducedMotion();

  const tabLabel = (tab: string) => {
    if (tab === ALL_PRODUCE_TAB) return t('home.allProduceTab');
    if (tab === 'Fresh Vegetables') return t('home.tabFreshVeg');
    if (tab === 'Fruits') return t('home.tabFruits');
    if (tab === 'Grains & Pulses') return t('home.tabGrains');
    if (tab === 'Spices & Herbs') return t('home.tabSpices');
    return tab;
  };

  const tabOptions = useMemo(() => {
    if (categories.length > 0) {
      const names = categories
        .map((c) => c.name)
        .filter((name): name is string => Boolean(name && name.trim()));
      return [ALL_PRODUCE_TAB, ...Array.from(new Set(names)).slice(0, 6)];
    }

    const productCategories = products
      .map((p) => p.category_name?.trim() || '')
      .filter(Boolean);

    if (productCategories.length > 0) {
      return [ALL_PRODUCE_TAB, ...Array.from(new Set(productCategories)).slice(0, 6)];
    }

    return FALLBACK_TABS;
  }, [categories, products]);

  const currentTab = tabOptions.includes(activeTab)
    ? activeTab
    : ALL_PRODUCE_TAB;

  return (
    <section aria-labelledby="featured-produce-heading" className="relative w-full min-w-0">
      <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-end justify-between mb-[var(--space-6)] gap-[var(--space-4)]">
        <div className="min-w-0">
          <span className="type-overline text-primary block mb-[var(--space-2)]">
            {t('home.featuredEyebrow')}
          </span>
          <h2
            id="featured-produce-heading"
            className="type-headline min-[600px]:type-display-small text-on-surface m-0"
          >
            {t('home.featuredHeading')}
          </h2>
          <p className="type-body-large text-on-surface-variant mt-[var(--space-2)] max-w-[54ch] m-0">
            {t('home.featuredDesc')}
          </p>
        </div>

        <Link
          to="/marketplace"
          className="state touch-target focus-ring self-start min-[840px]:self-auto inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline type-label text-primary whitespace-nowrap shrink-0"
        >
          <span>{t('home.viewFullMarketplaceBtn')}</span>
          <AppIcon name="chevron-right" size="sm" />
        </Link>
      </div>

      {/* Category Filter Tabs */}
      <div className="mb-[var(--space-6)]">
        <Tabs
          value={currentTab}
          onValueChange={setActiveTab}
          className="w-full"
        >
          <TabsList aria-label={t('home.filterByCategoryAria')}>
            {tabOptions.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {tabLabel(tab)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Product Grid / Loading Skeletons / Empty State */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-[var(--space-4)]"
          aria-busy="true"
          aria-label={t('home.loadingFeaturedAria')}
        >
          {Array.from({ length: 4 }).map((_, idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      ) : products.length > 0 ? (
        <AnimatePresence mode="wait">
          <motion.div
            key={currentTab}
            variants={shouldReduceMotion ? undefined : containerVariants}
            initial={shouldReduceMotion ? undefined : 'hidden'}
            animate={shouldReduceMotion ? undefined : 'visible'}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, transition: { duration: MOTION_DURATION.fast } }
            }
            className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-[var(--space-4)]"
          >
            {products.slice(0, 8).map((p) => (
              <motion.div
                key={p.id}
                variants={shouldReduceMotion ? undefined : itemVariants}
                className="h-full min-w-0"
              >
                <ProductCard
                  product={p}
                  onAddToCart={onAddToCart}
                  hideAddToCart={false}
                />
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <EmptyState
          icon={<AppIcon name="package" size="2xl" />}
          title={
            currentTab !== ALL_PRODUCE_TAB
              ? t('home.featuredEmptyCatTitle', { category: tabLabel(currentTab) })
              : t('home.featuredEmptyTitle')
          }
          description={
            currentTab !== ALL_PRODUCE_TAB
              ? t('home.featuredEmptyCatDesc')
              : t('home.featuredEmptyDesc')
          }
          size="md"
          action={
            currentTab !== ALL_PRODUCE_TAB ? (
              <Button
                variant="filled"
                onClick={() => setActiveTab(ALL_PRODUCE_TAB)}
                leftIcon={<AppIcon name="refresh" size="sm" />}
              >
                {t('home.showAllProduceBtn')}
              </Button>
            ) : (
              <Link
                to="/marketplace"
                className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label whitespace-nowrap"
              >
                <span>{t('home.browseMarketplaceBtn')}</span>
                <AppIcon name="chevron-right" size="sm" />
              </Link>
            )
          }
          secondaryAction={
            currentTab !== ALL_PRODUCE_TAB ? (
              <Link
                to="/marketplace"
                className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] border border-outline text-primary type-label whitespace-nowrap"
              >
                <span>{t('home.browseMarketplaceBtn')}</span>
                <AppIcon name="chevron-right" size="sm" />
              </Link>
            ) : undefined
          }
        />
      )}
    </section>
  );
};
