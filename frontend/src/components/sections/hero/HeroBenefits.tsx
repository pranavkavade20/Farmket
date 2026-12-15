import { AppIcon, type AppIconName } from '@/components/ui';

interface BenefitItem {
  icon: AppIconName;
  title: string;
  description: string;
}

const HERO_BENEFITS: BenefitItem[] = [
  {
    icon: 'wallet',
    title: 'Direct Farm Pricing',
    description: 'Grower-set rates with zero broker markups',
  },
  {
    icon: 'leaf',
    title: 'Fresh & Healthy Produce',
    description: 'Harvested to order straight from local farms',
  },
  {
    icon: 'sprout',
    title: 'Support Local Farmers',
    description: 'Connect and trade directly with the grower',
  },
];

export const HeroBenefits = () => (
  <dl
    aria-label="Farmket marketplace highlights"
    className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-y-[var(--space-3)] min-[600px]:gap-y-0 min-[600px]:divide-x min-[600px]:divide-outline-variant border-t border-outline-variant pt-[var(--space-4)] min-[840px]:pt-[var(--space-5)] m-0"
  >
    {HERO_BENEFITS.map((item, idx) => (
      <div
        key={item.title}
        className={
          idx === 0
            ? 'flex items-start gap-[var(--space-3)] min-[600px]:pr-[var(--space-5)] min-[840px]:pr-[var(--space-8)] min-w-0'
            : idx === 1
              ? 'flex items-start gap-[var(--space-3)] min-[600px]:px-[var(--space-5)] min-[840px]:px-[var(--space-8)] min-w-0'
              : 'flex items-start gap-[var(--space-3)] min-[600px]:pl-[var(--space-5)] min-[840px]:pl-[var(--space-8)] min-w-0'
        }
      >
        <span
          aria-hidden="true"
          className="h-9 w-9 rounded-full bg-primary-container text-brand-text inline-flex items-center justify-center shrink-0 mt-0.5"
        >
          <AppIcon name={item.icon} size="md" />
        </span>

        <div className="min-w-0">
          <dt className="type-subtitle text-on-surface m-0">{item.title}</dt>
          <dd className="mt-0.5 type-body-small min-[840px]:type-body text-on-surface-variant m-0">
            {item.description}
          </dd>
        </div>
      </div>
    ))}
  </dl>
);
