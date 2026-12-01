import React from 'react';
import { SocialFeed } from '../components/SocialFeed';
import { Container, Badge, Icon } from '@/components/ui';
import { useSEO } from '@/hooks';
import { useAppSelector } from '@/app/hooks';
import { Link } from 'react-router-dom';

const SocialFeedPage: React.FC = () => {
  useSEO({
    title: 'Farm Life & Community Stories | Farmket',
    description:
      'Explore real-time crop lifecycle milestones, harvest dates, and transparent agricultural stories directly from local farmers.',
  });

  const { user } = useAppSelector((state) => state.auth);
  const isFarmer = user?.user_type === 'farmer';

  return (
    <div className="min-h-dvh bg-background py-[var(--space-6)] min-[600px]:py-[var(--space-8)] pb-[var(--space-16)]">
      <Container>
        {/* Page Header */}
        <header className="mb-[var(--space-8)] flex flex-col items-center justify-center text-center max-w-2xl mx-auto gap-[var(--space-3)] pt-[var(--space-2)]">
          <Badge variant="brand" size="md" icon={<Icon name="newspaper" size="sm" />}>
            <span>Fresh Farm Stories</span>
          </Badge>

          <h1 className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface m-0">
            Community Harvest Feed
          </h1>

          <p className="[font:var(--type-body)] text-on-surface-variant max-w-lg m-0">
            Follow transparent farm journeys: track live crop growth, pre-booking windows, and harvest announcements directly from local producers.
          </p>

          {isFarmer && (
            <div className="pt-[var(--space-1)]">
              <Link
                to="/farmer/posts"
                className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary hover:underline state focus-ring touch-target"
              >
                <Icon name="menu_book" size="sm" />
                <span>Manage My Published Updates</span>
                <Icon name="arrow_forward" size="sm" />
              </Link>
            </div>
          )}
        </header>

        {/* Social Feed Component */}
        <SocialFeed />
      </Container>
    </div>
  );
};

export default SocialFeedPage;
