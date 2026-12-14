import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils/cn';
import farmketLogoText from '@/assets/images/farmket_logo.png';
import farmketLogoTextDark from '@/assets/images/farmket_logo_dark.png';

export type FarmketLogoSize = 'sm' | 'md' | 'lg' | 'xl';

export interface FarmketLogoProps {
  to?: string;
  size?: FarmketLogoSize;
  className?: string;
  imgClassName?: string;
  ariaLabel?: string;
}

interface SizePreset {
  iconClasses: string;
  iconDim: number;
  wordmarkClasses: string;
  wordmarkWidth: number;
  wordmarkHeight: number;
  gapClasses: string;
}

const SIZE_CONFIG: Record<FarmketLogoSize, SizePreset> = {
  sm: {
    iconClasses: 'h-7 w-7 min-[600px]:h-8 min-[600px]:w-8',
    iconDim: 32,
    wordmarkClasses: 'h-5 min-[600px]:h-6 w-auto',
    wordmarkWidth: 72,
    wordmarkHeight: 24,
    gapClasses: 'gap-0.5',
  },
  md: {
    iconClasses: 'h-8 w-8 min-[600px]:h-10 min-[600px]:w-10',
    iconDim: 40,
    wordmarkClasses: 'h-6 min-[600px]:h-7 w-auto',
    wordmarkWidth: 84,
    wordmarkHeight: 28,
    gapClasses: 'gap-0.5 min-[600px]:gap-1',
  },
  lg: {
    iconClasses: 'h-10 w-10 min-[600px]:h-11 min-[600px]:w-11',
    iconDim: 44,
    wordmarkClasses: 'h-8 min-[600px]:h-9 w-auto',
    wordmarkWidth: 108,
    wordmarkHeight: 36,
    gapClasses: 'gap-1',
  },
  xl: {
    iconClasses: 'h-12 w-12 min-[600px]:h-14 min-[600px]:w-14',
    iconDim: 56,
    wordmarkClasses: 'h-10 min-[600px]:h-12 w-auto',
    wordmarkWidth: 145,
    wordmarkHeight: 48,
    gapClasses: 'gap-1.5',
  },
};

/**
 * Shared Farmket brand lockup pairing the official web-farmket.png logo mark
 * with the Farmket light/dark text design on the right.
 */
export const FarmketLogo = ({
  to = '/',
  size = 'md',
  className,
  imgClassName,
  ariaLabel = 'Farmket Home',
}: FarmketLogoProps) => {
  const {
    iconClasses,
    iconDim,
    wordmarkClasses,
    wordmarkWidth,
    wordmarkHeight,
    gapClasses,
  } = SIZE_CONFIG[size];

  return (
    <Link
      to={to}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center rounded-[var(--radius-sm)] state focus-ring shrink-0',
        gapClasses,
        className
      )}
    >
      <img
        src="/web-farmket.png"
        alt="Farmket"
        width={iconDim}
        height={iconDim}
        decoding="async"
        className={cn('aspect-square object-contain block shrink-0', iconClasses, imgClassName)}
      />
      <img
        src={farmketLogoText}
        alt=""
        aria-hidden="true"
        width={wordmarkWidth}
        height={wordmarkHeight}
        decoding="async"
        className={cn('object-contain shrink-0 dark:hidden', wordmarkClasses)}
      />
      <img
        src={farmketLogoTextDark}
        alt=""
        aria-hidden="true"
        width={wordmarkWidth}
        height={wordmarkHeight}
        decoding="async"
        className={cn('object-contain shrink-0 hidden dark:block', wordmarkClasses)}
      />
    </Link>
  );
};

export default FarmketLogo;
