import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import { Container } from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';

const SOCIAL_LINKS: { label: string; icon: IconName; href: string }[] = [
  { label: 'Share Farmket updates', icon: 'share', href: '#' },
  { label: 'Community discussions', icon: 'chat', href: '#' },
  { label: 'Farmket news and stories', icon: 'newspaper', href: '#' },
  { label: 'Connect with growers and buyers', icon: 'people', href: '#' },
];

const Footer = () => {
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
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
          {/* Brand & Socials */}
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
            <p
              style={{ font: 'var(--type-body)' }}
              className="text-on-surface-variant mb-6 max-w-sm"
            >
              Connecting farmers directly with buyers for a sustainable, fresh, and organic agricultural future. No middlemen, absolute transparency.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={(e) => e.preventDefault()}
                  aria-label={item.label}
                  title={item.label}
                  className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full bg-surface border border-outline-variant inline-grid place-items-center text-on-surface-variant hover:text-on-surface state focus-ring touch-target transition-colors"
                >
                  <Icon name={item.icon} size="sm" />
                </a>
              ))}
            </div>
          </div>

          {/* Product Links */}
          <div className="col-span-1 min-[600px]:col-span-6 min-[840px]:col-span-2">
            <h3 style={{ font: 'var(--type-label)' }} className="text-on-surface mb-4">
              Product
            </h3>
            <ul className="space-y-2">
              {[
                { name: 'Features', to: '/about#features' },
                { name: 'How It Works', to: '/about#how-it-works' },
                { name: 'Pricing', to: '/pricing' },
                { name: 'Marketplace', to: '/marketplace' },
                { name: 'Success Stories', to: '/#success-stories' },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.to}
                    style={{ font: 'var(--type-body)' }}
                    className="inline-flex items-center py-1 text-on-surface-variant hover:text-primary transition-colors focus-ring rounded-[var(--radius-xs)]"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Links */}
          <div className="col-span-1 min-[600px]:col-span-6 min-[840px]:col-span-2">
            <h3 style={{ font: 'var(--type-label)' }} className="text-on-surface mb-4">
              Company
            </h3>
            <ul className="space-y-2">
              {[
                { name: 'About Us', to: '/about' },
                { name: 'Careers', to: '/careers' },
                { name: 'Blog', to: '/blog' },
                { name: 'Contact', to: '/contact' },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.to}
                    style={{ font: 'var(--type-body)' }}
                    className="inline-flex items-center py-1 text-on-surface-variant hover:text-primary transition-colors focus-ring rounded-[var(--radius-xs)]"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Newsletter Card */}
          <div className="col-span-1 min-[600px]:col-span-12 min-[840px]:col-span-4">
            <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant p-6 flex flex-col gap-4 h-full">
              <div className="flex items-center gap-3">
                <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-md)] bg-primary-container text-on-primary-container grid place-items-center shrink-0">
                  <Icon name="eco" size="sm" />
                </div>
                <h3 style={{ font: 'var(--type-subtitle)' }} className="text-on-surface">
                  Join our Newsletter
                </h3>
              </div>
              <p style={{ font: 'var(--type-body)' }} className="text-on-surface-variant flex-1">
                Get exclusive discounts and seasonal offers directly to your inbox.
              </p>

              <form className="flex flex-col gap-2 mt-auto" onSubmit={handleNewsletterSubmit} noValidate>
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (newsletterError) setNewsletterError(null);
                      if (subscribed) setSubscribed(false);
                    }}
                    aria-label="Email address for newsletter"
                    aria-invalid={newsletterError ? true : undefined}
                    placeholder="Email address..."
                    style={{ font: 'var(--type-body-large)' }}
                    className={cn(
                      'flex-1 min-w-0 h-[var(--size-field-h)] rounded-[var(--radius-input)] border bg-surface px-4 text-on-surface placeholder:text-on-surface-variant transition-colors focus:outline-none focus:ring-1',
                      newsletterError
                        ? 'border-error focus:border-error focus:ring-error'
                        : 'border-outline focus:border-primary focus:ring-primary'
                    )}
                  />
                  <button
                    type="submit"
                    aria-label="Subscribe to newsletter"
                    className="h-[var(--size-control-h)] w-[var(--size-control-h)] shrink-0 rounded-[var(--radius-button)] bg-secondary-container text-on-secondary-container inline-grid place-items-center state focus-ring touch-target cursor-pointer"
                  >
                    <Icon name="arrow_forward" size="sm" />
                  </button>
                </div>

                {newsletterError && (
                  <p
                    role="alert"
                    style={{ font: 'var(--type-caption)' }}
                    className="flex items-center gap-1.5 text-error px-1"
                  >
                    <Icon name="error" size="sm" />
                    <span>{newsletterError}</span>
                  </p>
                )}

                {subscribed && !newsletterError && (
                  <p
                    role="status"
                    style={{ font: 'var(--type-caption)' }}
                    className="flex items-center gap-1.5 text-success px-1"
                  >
                    <Icon name="check_circle" size="sm" />
                    <span>Thank you for subscribing.</span>
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Bottom Meta Bar */}
        <div className="mt-10 pt-6 border-t border-outline-variant flex flex-col min-[600px]:flex-row justify-between items-center gap-4">
          <p style={{ font: 'var(--type-body)' }} className="text-on-surface-variant">
            &copy; {new Date().getFullYear()} Farmket Inc. All rights reserved.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              style={{ font: 'var(--type-label)' }}
              className="h-[var(--size-control-h)] px-3 rounded-[var(--radius-button)] text-on-surface-variant state focus-ring touch-target cursor-pointer"
            >
              English (EN)
            </button>
            <button
              type="button"
              style={{ font: 'var(--type-label)' }}
              className="h-[var(--size-control-h)] px-3 rounded-[var(--radius-button)] text-on-surface-variant state focus-ring touch-target cursor-pointer"
            >
              INR (₹)
            </button>
          </div>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
