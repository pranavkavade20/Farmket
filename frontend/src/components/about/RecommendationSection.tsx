import { motion, useReducedMotion } from 'framer-motion';
import { Badge, Container, Icon, type IconName } from '@/components/ui';

interface SignalNode {
  icon: IconName;
  label: string;
  toneClassName: string;
}

const SIGNAL_NODES: SignalNode[] = [
  {
    icon: 'filter_list',
    label: 'Search History',
    toneClassName: 'bg-secondary-container text-on-secondary-container',
  },
  {
    icon: 'visibility',
    label: 'Product Views',
    toneClassName: 'bg-warning-container text-warning',
  },
  {
    icon: 'favorite',
    label: 'Saved Items',
    toneClassName: 'bg-error-container text-error',
  },
];

export const RecommendationSection = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="recommendations-title"
      className="w-full border-t border-outline-variant bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, ease: [0.2, 0, 0, 1] }
          }
          className="mx-auto mb-[var(--space-10)] min-[600px]:mb-[var(--space-12)] max-w-2xl text-center"
        >
          <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] [font:var(--type-label)] text-on-secondary-container">
            <Icon name="auto_awesome" size="sm" className="text-primary shrink-0" />
            <span>Personalized Matching</span>
          </div>
          <h2
            id="recommendations-title"
            className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface"
          >
            How recommendations work.
          </h2>
          <p className="mx-auto mt-[var(--space-4)] max-w-2xl [font:var(--type-body-large)] text-on-surface-variant">
            We synthesize thousands of data points in real-time to curate the perfect feed for every buyer.
          </p>
        </motion.div>

        {/* Responsive M3 3-Stage Recommendation Pipeline */}
        <div className="grid grid-cols-1 items-center gap-[var(--space-4)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-6)]">
          {/* Input Signal Nodes */}
          <div className="min-[840px]:col-span-4 flex flex-col gap-[var(--space-3)] min-w-0">
            {SIGNAL_NODES.map((node, index) => (
              <motion.div
                key={node.label}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.22, delay: index * 0.06, ease: [0.2, 0, 0, 1] }
                }
                className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-background p-[var(--space-4)]"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${node.toneClassName}`}
                >
                  <Icon name={node.icon} size="sm" />
                </span>
                <span className="[font:var(--type-subtitle)] text-on-surface truncate">
                  {node.label}
                </span>
              </motion.div>
            ))}
          </div>

          {/* Pipeline Connector + Engine Hub */}
          <div className="min-[840px]:col-span-4 flex flex-col min-[840px]:flex-row items-center justify-center gap-[var(--space-3)] min-w-0">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-background text-outline"
            >
              <Icon name="arrow_forward" size="sm" className="hidden min-[840px]:block" />
              <Icon name="expand_more" size="sm" className="block min-[840px]:hidden" />
            </span>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.24, delay: 0.14, ease: [0.2, 0, 0, 1] }
              }
              className="flex w-full min-[840px]:w-auto flex-col items-center justify-center rounded-[var(--radius-panel)] border-2 border-primary bg-primary-container/35 px-[var(--space-6)] py-[var(--space-6)] text-center"
            >
              <span className="mb-[var(--space-3)] flex h-12 w-12 items-center justify-center rounded-full bg-primary text-on-primary">
                <Icon name="auto_awesome" size="md" />
              </span>
              <span className="[font:var(--type-label)] tracking-wider text-primary">
                ENGINE
              </span>
              <span className="mt-[var(--space-1)] [font:var(--type-caption)] text-on-surface-variant">
                Real-time ranking
              </span>
            </motion.div>

            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-background text-primary"
            >
              <Icon name="arrow_forward" size="sm" className="hidden min-[840px]:block" />
              <Icon name="expand_more" size="sm" className="block min-[840px]:hidden" />
            </span>
          </div>

          {/* Output Result Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.26, delay: 0.2, ease: [0.2, 0, 0, 1] }
            }
            className="min-[840px]:col-span-4 flex min-w-0 justify-center"
          >
            <div className="w-full max-w-sm rounded-[var(--radius-panel)] border border-outline-variant bg-background p-[var(--space-4)] shadow-e1">
              <div className="relative mb-[var(--space-4)] flex h-36 w-full items-center justify-center overflow-hidden rounded-[var(--radius-card)] border border-outline-variant bg-primary-container">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-primary shadow-e1">
                  <Icon name="eco" size="md" />
                </span>
                <div className="absolute right-[var(--space-2)] top-[var(--space-2)]">
                  <Badge variant="brand" size="sm" icon={null}>
                    98% Match
                  </Badge>
                </div>
              </div>

              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                Premium Russet Potatoes
              </h3>
              <p className="mt-[var(--space-1)] mb-[var(--space-4)] [font:var(--type-caption)] text-on-surface-variant">
                Harvested 2 days ago · 15 miles away
              </p>

              <div className="inline-flex min-h-[var(--size-control-h)] w-full items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary px-[var(--space-4)] [font:var(--type-label)] text-on-primary">
                <Icon name="download" size="sm" />
                <span>Add to Order</span>
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
