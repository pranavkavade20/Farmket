import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';

import { AboutHero } from '@/components/about/AboutHero';
import { FarmerStory } from '@/components/about/FarmerStory';
import { BuyerStory } from '@/components/about/BuyerStory';
import { MarketplaceFlow } from '@/components/about/MarketplaceFlow';
import { AISection } from '@/components/about/AISection';
import { FutureVision } from '@/components/about/FutureVision';

const About = () => {
  const { t } = useI18n();
  useSEO({
    title: t('about.seoTitle'),
    description: t('about.seoDesc'),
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
