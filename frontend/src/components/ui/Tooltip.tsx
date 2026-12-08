import React, { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils/cn';
import { useFloatingPosition } from './floatingPosition';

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
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();

  useFloatingPosition({
    open: isVisible,
    triggerRef,
    floatingRef: tooltipRef,
    align: 'center',
    placement,
    gap: 8,
    margin: 12,
    widthMode: 'auto',
    maxWidthPx: 320,
  });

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

  const tooltipNode = isVisible ? (
    <div
      ref={tooltipRef}
      id={tooltipId}
      role="tooltip"
      className={cn(
        'pointer-events-none fixed left-0 top-0 z-[60] w-max max-w-xs px-[var(--space-3)] py-1.5 rounded-xl border border-[color-mix(in_srgb,currentColor_12%,transparent)] type-caption font-medium tracking-[-0.005em] leading-snug bg-inverse-surface text-inverse-on-surface shadow-e2',
        className
      )}
    >
      {content}
    </div>
  ) : null;

  return (
    <div
      ref={triggerRef}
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
      {tooltipNode &&
        (typeof document !== 'undefined'
          ? createPortal(tooltipNode, document.body)
          : tooltipNode)}
    </div>
  );
};