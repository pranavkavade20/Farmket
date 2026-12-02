import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'interactive' | 'elevated' | 'outline' | 'flat' | 'subtle';
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    const variantStyles: Record<NonNullable<CardProps['variant']>, string> = {
      default: 'border border-outline-variant bg-surface text-on-surface',
      interactive:
        'border border-outline-variant bg-surface text-on-surface cursor-pointer state focus-ring hover:border-outline',
      elevated: 'border border-outline-variant bg-surface-elevated text-on-surface shadow-e1',
      outline: 'border border-outline bg-transparent text-on-surface',
      flat: 'border border-transparent bg-surface-container text-on-surface',
      subtle: 'border border-outline-variant bg-surface-container text-on-surface',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'min-w-0 rounded-[var(--radius-card)] transition-standard',
          variantStyles[variant],
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = 'Card';

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col gap-[var(--space-1)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)]', className)}
      {...props}
    />
  )
);
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, style, ...props }, ref) => (
    <h3
      ref={ref}
      style={style}
      className={cn('type-subtitle text-on-surface', className)}
      {...props}
    />
  )
);
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, style, ...props }, ref) => (
    <p
      ref={ref}
      style={style}
      className={cn('type-body text-on-surface-variant', className)}
      {...props}
    />
  )
);
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('px-[var(--space-4)] pb-[var(--space-4)] min-[600px]:px-[var(--space-5)] min-[600px]:pb-[var(--space-5)]', className)}
      {...props}
    />
  )
);
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'flex items-center gap-[var(--space-2)] px-[var(--space-4)] pb-[var(--space-4)] min-[600px]:px-[var(--space-5)] min-[600px]:pb-[var(--space-5)]',
        className
      )}
      {...props}
    />
  )
);
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
