import React, { useState } from 'react';
import { cn } from '@/lib/utils/cn';

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: 'none' | 'unseen' | 'seen';
}

const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  ({ src, alt = 'Avatar', fallback, size = 'md', ring = 'none', className, ...props }, ref) => {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const imageError = Boolean(src && failedSrc === src);

    const sizes: Record<NonNullable<AvatarProps['size']>, string> = {
      xs: 'h-6 w-6',
      sm: 'h-8 w-8',
      md: 'h-[var(--size-avatar)] w-[var(--size-avatar)]',
      lg: 'h-14 w-14',
      xl: 'h-16 w-16',
    };

    const typeStyle: Record<NonNullable<AvatarProps['size']>, string> = {
      xs: 'var(--type-caption)',
      sm: 'var(--type-caption)',
      md: 'var(--type-label)',
      lg: 'var(--type-subtitle)',
      xl: 'var(--type-headline)',
    };

    const ringStyles: Record<NonNullable<AvatarProps['ring']>, string> = {
      none: '',
      unseen: 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_5px_var(--color-primary)]',
      seen: 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-outline-variant)]',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'relative inline-flex items-center justify-center shrink-0 overflow-hidden rounded-full bg-primary-container text-on-primary-container',
          sizes[size],
          ringStyles[ring],
          className
        )}
        {...props}
      >
        {src && !imageError ? (
          <img
            src={src}
            alt={alt}
            className="aspect-square h-full w-full object-cover"
            onError={() => setFailedSrc(src ?? null)}
          />
        ) : (
          <span
            style={{ font: typeStyle[size], fontWeight: 500 }}
            className="uppercase select-none leading-none"
          >
            {fallback || alt?.charAt(0) || '?'}
          </span>
        )}
      </div>
    );
  }
);
Avatar.displayName = 'Avatar';

export { Avatar };
