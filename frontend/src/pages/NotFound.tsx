import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useSEO } from '@/hooks';
import { Button, Container, Icon } from '@/components/ui';

import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';

const NotFound = () => {
  const prefersReducedMotion = useReducedMotion();
  useSEO({ title: '404 — Page Not Found' });

  return (
    <Container className="flex min-h-[80dvh] flex-col items-center justify-center py-[var(--space-10)] text-center">
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.24, ease: [0.2, 0, 0, 1] }
        }
        className="w-full max-w-md min-w-0"
      >
        <div className="mb-[var(--space-6)] flex justify-center">
          <Link
            to="/"
            aria-label="Farmket Home"
            className="inline-flex items-center justify-center rounded-[var(--radius-sm)] focus-ring"
          >
            <img
              src={farmketLogo}
              alt="Farmket Logo"
              className="h-12 min-[600px]:h-14 w-auto object-contain dark:hidden"
            />
            <img
              src={farmketLogoDark}
              alt="Farmket Logo"
              className="h-12 min-[600px]:h-14 w-auto object-contain hidden dark:block"
            />
          </Link>
        </div>

        {/* Display error numeral */}
        <p className="text-6xl min-[600px]:text-7xl font-medium leading-none tracking-tight text-primary tabular-nums select-none">
          404
        </p>

        <h1 className="mt-[var(--space-4)] [font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface">
          Page not found
        </h1>
        <p className="mx-auto mt-[var(--space-3)] max-w-sm [font:var(--type-body)] text-on-surface-variant">
          Looks like this field is empty. The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>

        <div className="mt-[var(--space-8)] flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center justify-center gap-[var(--space-3)]">
          <Link
            to="/"
            className="relative inline-flex min-h-[var(--size-search-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary px-[var(--space-6)] py-[var(--space-3)] [font:var(--type-label)] text-on-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
          >
            <Icon name="home" size="sm" />
            <span>Go Home</span>
          </Link>
          <Button
            variant="outlined"
            size="lg"
            onClick={() => window.history.back()}
            leftIcon={<Icon name="arrow_back" size="sm" />}
            className="min-h-[var(--size-search-h)]"
          >
            Go back
          </Button>
        </div>
      </motion.div>
    </Container>
  );
};

export default NotFound;
