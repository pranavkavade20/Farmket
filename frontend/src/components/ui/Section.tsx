import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
  spacing?: 'sm' | 'md' | 'lg' | 'none';
}

export const Section = React.forwardRef<HTMLElement, SectionProps>(
  ({ className, as: Component = 'section', spacing = 'md', ...props }, ref) => {
    const spacingClasses = {
      sm: 'py-[var(--space-8)] min-[840px]:py-[var(--space-12)]',
      md: 'py-[var(--space-12)] min-[840px]:py-[var(--space-16)]',
      lg: 'py-[var(--space-12)] min-[840px]:py-[calc(var(--space-16)+var(--space-4))]',
      none: '',
    };

    return (
      <Component
        ref={ref}
        className={cn('w-full min-w-0', spacingClasses[spacing], className)}
        {...props}
      />
    );
  }
);
Section.displayName = 'Section';
