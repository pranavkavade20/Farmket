import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
  maxWidth?: 'reading' | 'narrow' | 'default' | 'wide';
}

export const Container = React.forwardRef<HTMLDivElement, ContainerProps>(
  ({ className, as: Component = 'div', maxWidth = 'default', ...props }, ref) => {
    const maxWidthClasses = {
      reading: 'max-w-[75ch]',
      narrow: 'max-w-[var(--size-feed-max)]',
      default: 'max-w-[var(--size-content-max)]',
      wide: 'max-w-[var(--size-content-max)]',
    };

    return (
      <Component
        ref={ref}
        className={cn(
          'w-full min-w-0 mx-auto px-[var(--space-4)] min-[600px]:px-[var(--space-6)] min-[1200px]:px-[var(--space-8)]',
          maxWidthClasses[maxWidth],
          className
        )}
        {...props}
      />
    );
  }
);
Container.displayName = 'Container';
