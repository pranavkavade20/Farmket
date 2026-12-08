import { useLayoutEffect, type RefObject } from 'react';

export interface FloatingPositionOptions {
  open: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  floatingRef: RefObject<HTMLElement | null>;
  align?: 'start' | 'center' | 'end';
  placement?: 'top' | 'bottom';
  gap?: number;
  margin?: number;
  widthMode?: 'auto' | 'popover' | 'trigger';
  maxWidthPx?: number;
}

/**
 * Computes viewport-clamped fixed coordinates for portaled floating surfaces
 * (menus, popovers, tooltips) with automatic vertical flip when space is tight.
 */
export function useFloatingPosition({
  open,
  triggerRef,
  floatingRef,
  align = 'end',
  placement = 'bottom',
  gap = 8,
  margin = 16,
  widthMode = 'auto',
  maxWidthPx = 280,
}: FloatingPositionOptions) {
  useLayoutEffect(() => {
    const el = floatingRef.current;
    if (!open || !el) return;

    const updatePosition = () => {
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;

      if (widthMode === 'trigger') {
        const triggerRectNow = triggerRef.current?.getBoundingClientRect();
        const desiredWidth = triggerRectNow ? triggerRectNow.width : 240;
        const clampedWidth = Math.max(160, Math.min(desiredWidth, vw - margin * 2));
        el.style.width = `${clampedWidth}px`;
        el.style.maxHeight = `${Math.max(180, Math.min(320, vh - margin * 2))}px`;
      } else if (widthMode === 'popover') {
        const resolvedWidth =
          vw < 600
            ? Math.max(240, vw - margin * 2)
            : Math.max(240, Math.min(maxWidthPx, vw - margin * 2));
        el.style.width = `${resolvedWidth}px`;
        el.style.maxHeight = `${Math.max(240, vh - margin * 2)}px`;
      } else if (maxWidthPx > 0) {
        const resolvedMaxWidth = Math.max(160, Math.min(maxWidthPx, vw - margin * 2));
        el.style.maxWidth = `${resolvedMaxWidth}px`;
      }

      const panelRect = el.getBoundingClientRect();
      const triggerRect = triggerRef.current?.getBoundingClientRect();

      if (!triggerRect) {
        el.style.left = `${margin}px`;
        el.style.top = `${margin}px`;
        return;
      }

      let desiredLeft: number;
      if (widthMode === 'popover' && vw < 600) {
        desiredLeft = margin;
      } else if (align === 'center') {
        desiredLeft = triggerRect.left + triggerRect.width / 2 - panelRect.width / 2;
      } else if (align === 'end') {
        desiredLeft = triggerRect.right - panelRect.width;
      } else {
        desiredLeft = triggerRect.left;
      }

      const clampedLeft = Math.max(
        margin,
        Math.min(desiredLeft, vw - panelRect.width - margin)
      );

      const topBelow = triggerRect.bottom + gap;
      const topAbove = triggerRect.top - panelRect.height - gap;
      const fitsBelow = topBelow + panelRect.height <= vh - margin;
      const fitsAbove = topAbove >= margin;

      let resolvedTop: number;
      if (placement === 'top') {
        resolvedTop =
          fitsAbove || !fitsBelow
            ? Math.max(margin, Math.min(topAbove, vh - panelRect.height - margin))
            : topBelow;
      } else {
        resolvedTop =
          fitsBelow || !fitsAbove
            ? Math.max(margin, Math.min(topBelow, vh - panelRect.height - margin))
            : topAbove;
      }

      el.style.left = `${clampedLeft}px`;
      el.style.top = `${resolvedTop}px`;
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, align, placement, gap, margin, widthMode, maxWidthPx, triggerRef, floatingRef]);
}
