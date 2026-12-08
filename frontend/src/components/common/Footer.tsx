import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import { AppIcon, Button, Container, Input } from '@/components/ui';

const EXPLORE_LINKS = [
  { name: 'Marketplace', to: '/marketplace' },
  { name: 'Platform Features', to: '/#features' },
  { name: 'How It Works', to: '/about#how-it-works' },
  { name: 'Farm & Buyer Flow', to: '/#how-farmket-works' },
] as const;

const COMPANY_LINKS = [
  { name: 'About Farmket', to: '/about' },
  { name: 'Community Feed', to: '/feed' },
  { name: 'Terms of Service', to: '/terms' },
  { name: 'Privacy Policy', to: '/privacy' },
] as const;

const Footer = () => {
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setSubscribed(false);
      setNewsletterError('Enter a valid email address.');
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
            <Link
              to="/"
              className="inline-flex items-center mb-4 p-1 -ml-1 rounded-[var(--radius-sm)] focus-ring"
              aria-label="Farmket Home"
            >
              <img
                src={farmketLogo}
                alt="Farmket"
                className="h-9 min-[600px]:h-10 w-auto object-contain dark:hidden"
              />
              <img
                src={farmketLogoDark}
                alt="Farmket"
                className="h-9 min-[600px]:h-10 w-auto object-contain hidden dark:block"
              />
            </Link>
            <p className="type-body text-on-surface-variant max-w-sm m-0">
              Connecting farmers directly with buyers for a transparent,
              traceable, and fresh agricultural marketplace without unnecessary
              middlemen.
            </p>
          </div>

          {/* Explore Links */}
          <div className="col-span-1 min-[600px]:col-span-6 min-[840px]:col-span-2">
            <h3 className="type-label text-on-surface mb-4 m-0">Platform</h3>
            <ul className="space-y-2 m-0 p-0 list-none">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.name}>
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
            <h3 className="type-label text-on-surface mb-4 m-0">Company</h3>
            <ul className="space-y-2 m-0 p-0 list-none">
              {COMPANY_LINKS.map((link) => (
                <li key={link.name}>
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
              Harvest Updates
            </h3>
            <p className="type-body text-on-surface-variant mb-4 m-0 max-w-sm">
              Stay notified on upcoming crop harvests and seasonal marketplace
              availability.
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
                    aria-label="Email address for harvest updates"
                    placeholder="Email address..."
                    error={newsletterError ?? undefined}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  aria-label="Subscribe to harvest updates"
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
                  <span>
                    Saved for preview — email newsletters are not wired to a
                    mail server yet.
                  </span>
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Meta Bar */}
        <div className="mt-10 pt-6 border-t border-outline-variant flex flex-col min-[600px]:flex-row justify-between items-center gap-4">
          <p className="type-body text-on-surface-variant m-0">
            &copy; {new Date().getFullYear()} Farmket. All rights reserved.
          </p>
          <p className="type-caption text-on-surface-variant tabular-nums m-0">
            English (EN) · INR (&#8377;)
          </p>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
