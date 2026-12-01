import { Link } from 'react-router-dom';
import { ProductCard } from '@/features/products';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { Icon } from '@/components/ui';
import type { Product } from '@/types';

interface ProductGridSectionProps {
  title: string;
  products: Product[];
  onAddToCart: (product: Product) => void;
  badge?: string;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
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

export const ProductGridSection = ({
  title,
  products,
  onAddToCart,
  badge = 'Trending',
}: ProductGridSectionProps) => {
  const shouldReduceMotion = useReducedMotion();
  const titleWords = title.split(' ');
  const firstWord = titleWords[0];
  const restWords = titleWords.slice(1).join(' ');

  return (
    <section className="relative w-full min-w-0">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-50px' }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.4 }}
        className="flex flex-col min-[600px]:flex-row min-[600px]:items-end justify-between mb-[var(--space-8)] gap-[var(--space-4)]"
      >
        <div className="min-w-0">
          <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] mb-[var(--space-3)]">
            <Icon name="auto_awesome" size="sm" />
            <span>{badge}</span>
          </div>
          <h2 className="[font:var(--type-headline)] text-on-surface m-0">
            {firstWord}{' '}
            {restWords && <span className="text-primary">{restWords}</span>}
          </h2>
        </div>

        <Link
          to="/marketplace"
          className="state touch-target focus-ring self-start min-[600px]:self-auto inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline [font:var(--type-label)] text-primary whitespace-nowrap shrink-0"
        >
          <span>View All</span>
          <Icon name="chevron_right" size="sm" />
        </Link>
      </motion.div>

      <motion.div
        variants={shouldReduceMotion ? undefined : containerVariants}
        initial={shouldReduceMotion ? undefined : 'hidden'}
        whileInView={shouldReduceMotion ? undefined : 'visible'}
        viewport={{ once: true, margin: '-50px' }}
        className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-[var(--space-4)]"
      >
        {products.map((p) => (
          <motion.div
            key={p.id}
            variants={shouldReduceMotion ? undefined : itemVariants}
            className="h-full min-w-0"
          >
            <ProductCard product={p} onAddToCart={onAddToCart} hideAddToCart={true} />
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
};
