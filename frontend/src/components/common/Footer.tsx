import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppIcon, Button, Container, Input } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { FarmketLogo } from './FarmketLogo';

const Footer = () => {
  const { locale, t } = useI18n();
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  const exploreLinks = [
    { name: t('footer.marketplace'), to: '/marketplace' },
    { name: t('footer.platformFeatures'), to: '/#features' },
    { name: t('footer.howItWorks'), to: '/about#how-it-works' },
    { name: t('footer.farmBuyerFlow'), to: '/#how-farmket-works' },
  ];

  const companyLinks = [
    { name: t('footer.aboutFarmket'), to: '/about' },
    { name: t('footer.communityFeed'), to: '/feed' },
    { name: t('footer.termsOfService'), to: '/terms' },
    { name: t('footer.privacyPolicy'), to: '/privacy' },
  ];

  const activeLocaleLabel =
    locale === 'hi'
      ? t('footer.localeHi')
      : locale === 'mr'
        ? t('footer.localeMr')
        : t('footer.localeEn');

  const handleNewsletterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setSubscribed(false);
      setNewsletterError(t('footer.invalidEmail'));
      return;
    }
    setNewsletterError(null);
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="bg-surface-container w-full border-t border-outline-variant text-on-surface">
      <Container className="pt-12 min-[600px]:pt-16 pb-10 max-w-[var(--size-content-max)]">
        <div className="grid grid-cols-1 min-[600px]:grid-cols-12 gap-8 min-[840px]:gap-10">
          {/* Brand Column */}
          <div className="col-span-1 min-[600px]:col-span-12 min-[840px]:col-span-4 min-[840px]:pr-6">
            <FarmketLogo size="lg" className="mb-4 p-1 -ml-1" />
            <p className="type-body text-on-surface-variant max-w-sm m-0">
              {t('footer.tagline')}
            </p>
          </div>

          {/* Explore Links */}
          <div className="col-span-1 min-[600px]:col-span-6 min-[840px]:col-span-2">
            <h3 className="type-label text-on-surface mb-4 m-0">{t('footer.platformHeading')}</h3>
            <ul className="space-y-2 m-0 p-0 list-none">
              {exploreLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex items-center py-1 type-body text-on-surface-variant hover:text-primary transition-standard focus-ring rounded-[var(--radius-xs)]"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Legal Links */}
          <div className="col-span-1 min-[600px]:col-span-6 min-[840px]:col-span-2">
            <h3 className="type-label text-on-surface mb-4 m-0">{t('footer.companyHeading')}</h3>
            <ul className="space-y-2 m-0 p-0 list-none">
              {companyLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex items-center py-1 type-body text-on-surface-variant hover:text-primary transition-standard focus-ring rounded-[var(--radius-xs)]"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Seasonal Harvest Updates */}
          <div className="col-span-1 min-[600px]:col-span-12 min-[840px]:col-span-4">
            <h3 className="type-label text-on-surface mb-2 m-0">
              {t('footer.harvestUpdatesHeading')}
            </h3>
            <p className="type-body text-on-surface-variant mb-4 m-0 max-w-sm">
              {t('footer.harvestUpdatesDesc')}
            </p>

            <form
              className="flex flex-col gap-2"
              onSubmit={handleNewsletterSubmit}
              noValidate
            >
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <Input
                    type="email"
                    inputSize="md"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (newsletterError) setNewsletterError(null);
                      if (subscribed) setSubscribed(false);
                    }}
                    aria-label={t('footer.emailAria')}
                    placeholder={t('footer.emailPlaceholder')}
                    error={newsletterError ?? undefined}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  aria-label={t('footer.subscribeAria')}
                  className="h-[var(--size-field-h)] w-[var(--size-field-h)] px-0 shrink-0 rounded-[var(--radius-input)]"
                >
                  <AppIcon name="arrow-right" size="sm" />
                </Button>
              </div>

              {subscribed && !newsletterError && (
                <p
                  role="status"
                  className="flex items-center gap-1.5 type-caption text-success px-1 m-0"
                >
                  <AppIcon name="check-circle" size="sm" />
                  <span>{t('footer.previewNotice')}</span>
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Meta Bar */}
        <div className="mt-10 pt-6 border-t border-outline-variant flex flex-col min-[600px]:flex-row justify-between items-center gap-4">
          <p className="type-body text-on-surface-variant m-0">
            {t('footer.copyright', { year: new Date().getFullYear() })}
          </p>
          <p className="type-caption text-on-surface-variant tabular-nums m-0">
            {t('footer.localeMeta', { language: activeLocaleLabel })}
          </p>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
