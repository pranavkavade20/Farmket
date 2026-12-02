import React, { useId, useState } from 'react';
import { cn } from '@/lib/utils/cn';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  placement?: 'top' | 'bottom';
  fullWidth?: boolean;
  className?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  placement = 'top',
  fullWidth = false,
  className,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const tooltipId = useId();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      setIsVisible(false);
    }
  };

  const triggerNode = React.isValidElement<React.HTMLAttributes<HTMLElement>>(children)
    ? React.cloneElement(children, {
        'aria-describedby': isVisible
          ? [children.props['aria-describedby'], tooltipId].filter(Boolean).join(' ')
          : children.props['aria-describedby'],
      })
    : children;

  return (
    <div
      className={cn(
        'relative items-center min-w-0',
        fullWidth ? 'flex w-full' : 'inline-flex'
      )}
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
      onKeyDown={handleKeyDown}
    >
      {triggerNode}
      {isVisible && (
        <div
          id={tooltipId}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute left-1/2 -translate-x-1/2 z-50 w-max max-w-xs px-[var(--space-2)] py-[var(--space-1)] rounded-[var(--radius-xs)] type-caption bg-inverse-surface text-inverse-on-surface shadow-e2',
            placement === 'top' ? 'bottom-full mb-[var(--space-2)]' : 'top-full mt-[var(--space-2)]',
            className
          )}
        >
          {content}
        </div>
      )}
    </div>
  );
};
