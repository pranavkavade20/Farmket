import { useSEO } from '@/hooks';

import { AboutHero } from '@/components/about/AboutHero';
import { FarmerStory } from '@/components/about/FarmerStory';
import { BuyerStory } from '@/components/about/BuyerStory';
import { MarketplaceFlow } from '@/components/about/MarketplaceFlow';
import { AISection } from '@/components/about/AISection';
import { FutureVision } from '@/components/about/FutureVision';

const About = () => {
  useSEO({
    title: 'About Farmket | Our Ecosystem',
    description:
      'Learn how Farmket connects farmers and buyers directly with transparent harvest pricing, crop pre-bookings, and clear product discovery.',
  });

  return (
    <div className="flex min-h-dvh w-full min-w-0 flex-col bg-background text-on-surface">
      <AboutHero />
      <MarketplaceFlow />
      <FarmerStory />
      <BuyerStory />
      <AISection />
      <FutureVision />
    </div>
  );
};

export default About;
