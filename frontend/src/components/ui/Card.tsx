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
        'border border-outline-variant bg-surface text-on-surface cursor-pointer transition-all duration-150 ease-out state focus-ring hover:bg-surface-container hover:border-outline active:scale-[0.99]',
      elevated:
        'border border-outline-variant bg-surface-elevated text-on-surface shadow-e2',
      outline: 'border border-outline-variant bg-transparent text-on-surface',
      flat: 'border border-transparent bg-surface-container text-on-surface',
      subtle: 'border border-outline-variant bg-surface-container text-on-surface',
    };

    return (
      <div
        ref={ref}
        data-card="true"
        className={cn(
          'min-w-0 rounded-2xl overflow-hidden',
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
      data-card-header="true"
      className={cn(
        'flex flex-col gap-[var(--space-1)] px-[var(--space-4)] pt-[var(--space-4)] pb-[var(--space-3)] min-[600px]:px-[var(--space-5)] min-[600px]:pt-[var(--space-5)] min-[600px]:pb-[var(--space-4)]',
        className
      )}
      {...props}
    />
  )
);
CardHeader.displayName = 'CardHeader';

export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: 'h2' | 'h3' | 'h4' | 'div';
}

const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, style, as: Component = 'h3', ...props }, ref) => (
    <Component
      ref={ref}
      style={style}
      className={cn('type-subtitle font-semibold tracking-[-0.015em] text-on-surface m-0', className)}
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
      className={cn('type-body leading-relaxed text-on-surface-variant m-0', className)}
      {...props}
    />
  )
);
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'p-[var(--space-4)] min-[600px]:p-[var(--space-5)] [[data-card-header]+&]:pt-0',
        className
      )}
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
        'flex items-center justify-between gap-[var(--space-2)] px-[var(--space-4)] pb-[var(--space-4)] min-[600px]:px-[var(--space-5)] min-[600px]:pb-[var(--space-5)]',
        className
      )}
      {...props}
    />
  )
);
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };