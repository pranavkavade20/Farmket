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
  ({ src, alt = '', fallback, size = 'md', ring = 'none', className, ...props }, ref) => {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const imageError = Boolean(src && failedSrc === src);

    const sizes: Record<NonNullable<AvatarProps['size']>, string> = {
      xs: 'h-6 w-6',
      sm: 'h-8 w-8',
      md: 'h-[var(--size-avatar)] w-[var(--size-avatar)]',
      lg: 'h-14 w-14',
      xl: 'h-16 w-16',
    };

    const typeClass: Record<NonNullable<AvatarProps['size']>, string> = {
      xs: 'type-label-small',
      sm: 'type-label-medium',
      md: 'type-label',
      lg: 'type-subtitle',
      xl: 'type-headline',
    };

    const ringStyles: Record<NonNullable<AvatarProps['ring']>, string> = {
      none: '',
      unseen: 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-primary)]',
      seen: 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_3.5px_var(--color-outline-variant)]',
    };

    const initial = fallback || (alt ? alt.trim().charAt(0) : '') || '?';

    return (
      <div
        ref={ref}
        className={cn(
          'relative inline-flex items-center justify-center shrink-0 overflow-hidden rounded-full bg-primary-container text-on-primary-container transition-transform duration-150 ease-out',
          'after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_8%,transparent)]',
          sizes[size],
          ringStyles[ring],
          className
        )}
        {...props}
      >
        {src && !imageError ? (
          <img
            src={src}
            alt={alt || 'Avatar'}
            className="aspect-square h-full w-full object-cover"
            onError={() => setFailedSrc(src ?? null)}
          />
        ) : (
          <span
            className={cn(
              typeClass[size],
              'font-semibold tracking-[-0.01em] uppercase select-none leading-none'
            )}
          >
            {initial}
          </span>
        )}
      </div>
    );
  }
);
Avatar.displayName = 'Avatar';

export { Avatar };