import React from 'react';
import type { CustomSvgProps } from './iconTypes';

/**
 * Meta-inspired custom SVG primitives reserved strictly for shapes Lucide cannot
 * reproduce cleanly on its own (the scalloped verification seal and minimal
 * 270-degree circular progress spinner). All standard UI icons use clean
 * Lucide outline glyphs (`fill="none"`, `stroke="currentColor"`).
 */

/**
 * Meta-inspired verified seal badge (solid scalloped seal with crisp check cutout).
 */
export const VerifiedBadgeFilledIcon: React.FC<CustomSvgProps> = ({
  size,
  className,
  strokeWidth,
  absoluteStrokeWidth,
  ...rest
}) => {
  void strokeWidth;
  void absoluteStrokeWidth;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size ?? 18}
      height={size ?? 18}
      className={className}
      fill="currentColor"
      {...rest}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 1.85c.86 0 1.66.44 2.13 1.15a2.6 2.6 0 0 0 2.57 1.07c.84-.14 1.7.15 2.29.78.6.63.84 1.5.65 2.34-.2.84.12 1.71.8 2.24.67.53 1.04 1.36.98 2.21-.05.86-.53 1.63-1.26 2.06-.73.44-1.15 1.26-1.08 2.12.08.85-.31 1.68-1.02 2.17-.71.5-1.61.6-2.41.29a2.6 2.6 0 0 0-2.66.72c-.61.61-1.48.9-2.32.77a2.6 2.6 0 0 1-1.91-1.41 2.6 2.6 0 0 0-2.55-1.17c-.84.12-1.69-.2-2.26-.84-.57-.65-.78-1.53-.56-2.36a2.6 2.6 0 0 0-.77-2.64c-.64-.58-.95-1.43-.84-2.28.11-.85.62-1.6 1.37-2.01.75-.4 1.2-1.2 1.16-2.06a2.6 2.6 0 0 1 1.1-2.14c.72-.47 1.63-.54 2.41-.2a2.6 2.6 0 0 0 2.69-.64c.47-.49 1.13-.77 1.83-.77Zm4.03 7.72a.85.85 0 0 0-1.2-1.2l-3.93 3.93-1.73-1.73a.85.85 0 1 0-1.2 1.2l2.33 2.33a.85.85 0 0 0 1.2 0l4.53-4.53Z"
      />
    </svg>
  );
};

/**
 * Minimal Meta-inspired circular progress spinner (clean 270deg arc).
 */
export const SpinnerIcon: React.FC<CustomSvgProps> = ({
  size,
  strokeWidth = 2,
  className,
  absoluteStrokeWidth,
  ...rest
}) => {
  void absoluteStrokeWidth;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size ?? 18}
      height={size ?? 18}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      {...rest}
    >
      <circle cx="12" cy="12" r="9" className="opacity-20" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
};
