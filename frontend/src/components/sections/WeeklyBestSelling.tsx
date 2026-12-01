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
  Button,
  EmptyState,
  Icon,
  ProductCardSkeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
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
    transition: { staggerChildren: 0.06 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: 'easeOut' },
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
  const shouldReduceMotion = useReducedMotion();

  const tabOptions = useMemo(() => {
    if (categories.length > 0) {
      const names = categories
        .map((c) => c.name)
        .filter((name): name is string => Boolean(name && name.trim()));
      return [ALL_PRODUCE_TAB, ...Array.from(new Set(names)).slice(0, 6)];
    }

    const productCategories = products
      .map((p) => {
        const record = p as unknown as Record<string, unknown>;
        const cat = record.category;
        if (typeof cat === 'string') return cat;
        if (
          cat &&
          typeof cat === 'object' &&
          'name' in cat &&
          typeof (cat as { name?: unknown }).name === 'string'
        ) {
          return (cat as { name: string }).name;
        }
        if (typeof record.category_name === 'string') {
          return record.category_name;
        }
        return '';
      })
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
          <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] mb-[var(--space-3)]">
            <Icon name="eco" size="sm" />
            <span>Direct Farm Listings</span>
          </div>
          <h2
            id="featured-produce-heading"
            className="[font:var(--type-headline)] text-on-surface m-0"
          >
            Featured <span className="text-primary">Agricultural Produce</span>
          </h2>
          <p className="[font:var(--type-body)] text-on-surface-variant mt-[var(--space-1)] max-w-[75ch] m-0">
            Compare available harvests, unit pricing, and farmer listings ready for
            direct purchase.
          </p>
        </div>

        <Link
          to="/marketplace"
          className="state touch-target focus-ring self-start min-[840px]:self-auto inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline [font:var(--type-label)] text-primary whitespace-nowrap shrink-0"
        >
          <span>View Full Marketplace</span>
          <Icon name="chevron_right" size="sm" />
        </Link>
      </div>

      {/* Category Filter Tabs */}
      <div className="mb-[var(--space-6)]">
        <Tabs
          value={currentTab}
          onValueChange={setActiveTab}
          className="w-full"
        >
          <TabsList aria-label="Filter featured produce by category">
            {tabOptions.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {tab}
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
          aria-label="Loading featured agricultural products"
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
                : { opacity: 0, transition: { duration: 0.15 } }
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
          icon={<Icon name="inventory_2" className="w-12 h-12" />}
          title={
            currentTab !== ALL_PRODUCE_TAB
              ? `No featured listings in "${currentTab}" right now`
              : 'No featured produce listings available yet'
          }
          description={
            currentTab !== ALL_PRODUCE_TAB
              ? 'Switch back to all produce categories or browse the full marketplace catalog to discover more listings.'
              : 'Farmers can list fresh harvest lots directly from their seller dashboard, or you can browse the marketplace catalog.'
          }
          size="md"
          action={
            currentTab !== ALL_PRODUCE_TAB ? (
              <Button
                variant="filled"
                onClick={() => setActiveTab(ALL_PRODUCE_TAB)}
                leftIcon={<Icon name="refresh" size="sm" />}
              >
                Show All Produce
              </Button>
            ) : (
              <Link
                to="/marketplace"
                className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] whitespace-nowrap"
              >
                <span>Browse Marketplace</span>
                <Icon name="chevron_right" size="sm" />
              </Link>
            )
          }
          secondaryAction={
            currentTab !== ALL_PRODUCE_TAB ? (
              <Link
                to="/marketplace"
                className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] border border-outline text-primary [font:var(--type-label)] whitespace-nowrap"
              >
                <span>Browse Marketplace</span>
                <Icon name="chevron_right" size="sm" />
              </Link>
            ) : undefined
          }
        />
      )}
    </section>
  );
};
