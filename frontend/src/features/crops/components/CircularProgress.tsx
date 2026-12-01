import React, { useEffect } from 'react';
import { motion, useMotionValue, useTransform, animate, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';

interface CircularProgressProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  colorClass?: string;
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  progress,
  size = 48,
  strokeWidth = 4,
  className,
  colorClass,
}) => {
  const safeProgress = Math.max(0, Math.min(100, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const prefersReducedMotion = useReducedMotion();

  const count = useMotionValue(prefersReducedMotion ? safeProgress : 0);
  const rounded = useTransform(count, Math.round);

  useEffect(() => {
    if (prefersReducedMotion) {
      count.set(safeProgress);
      return;
    }
    const controls = animate(count, safeProgress, { duration: 1.2, ease: [0.16, 1, 0.3, 1] });
    return controls.stop;
  }, [safeProgress, count, prefersReducedMotion]);

  // Determine dynamic color if none is explicitly provided
  let dynamicColorClass = 'text-primary';
  if (safeProgress >= 100) dynamicColorClass = 'text-success';
  else if (safeProgress > 75) dynamicColorClass = 'text-primary';
  else if (safeProgress > 40) dynamicColorClass = 'text-warning';

  const strokeColor = colorClass || dynamicColorClass;

  return (
    <div
      className={cn('relative flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(safeProgress)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {/* Background Track */}
      <svg className="absolute inset-0 transform -rotate-90" width={size} height={size} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-outline-variant"
        />
        {/* Animated Progress Ring */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className={strokeColor}
          strokeDasharray={circumference}
          initial={prefersReducedMotion ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - (safeProgress / 100) * circumference }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 1.2, ease: [0.16, 1, 0.3, 1] }
          }
        />
      </svg>

      {/* Centered Percentage Label */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="[font:var(--type-caption)] font-medium text-on-surface tabular-nums">
          <motion.span>{rounded}</motion.span>%
        </span>
      </div>
    </div>
  );
};
