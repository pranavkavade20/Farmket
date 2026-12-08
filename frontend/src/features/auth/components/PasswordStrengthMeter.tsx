import React from 'react';
import { AppIcon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

export interface PasswordStrengthMeterProps {
  password: string;
}

const SEGMENT_TONES = [
  'bg-error',
  'bg-warning',
  'bg-primary',
  'bg-success',
] as const;

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
}) => {
  if (!password) return null;

  const strength = evaluatePasswordStrength(password);
  const activeTone = SEGMENT_TONES[Math.max(0, Math.min(3, strength.score - 1))];

  return (
    <div className="mt-2.5 space-y-2.5" aria-live="polite">
      {/* 4-segment Meta-style strength meter */}
      <div className="flex items-center gap-2">
        <div
          role="progressbar"
          aria-label="Password strength"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={strength.score}
          className="grid grid-cols-4 gap-1.5 flex-1"
        >
          {[1, 2, 3, 4].map((segment) => {
            const filled = strength.score >= segment;
            return (
              <span
                key={segment}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-[var(--motion-base)] ease-[var(--ease-standard)]',
                  filled ? activeTone : 'bg-surface-container-high dark:bg-surface-variant'
                )}
              />
            );
          })}
        </div>

        <span
          className={cn(
            'type-caption font-semibold shrink-0 flex items-center gap-1',
            strength.score >= 3
              ? 'text-success-text'
              : strength.score === 2
                ? 'text-warning-text'
                : 'text-error-text'
          )}
        >
          <AppIcon name="shield-check" size="xs" />
          <span>{strength.label}</span>
        </span>
      </div>

      {/* Compact Meta-style requirement chips */}
      <ul className="flex flex-wrap gap-1.5 m-0 p-0 list-none">
        {strength.checks.map((check) => (
          <li
            key={check.id}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full type-label-small border transition-standard',
              check.met
                ? 'bg-success-container text-on-success-container border-primary/25'
                : 'bg-surface-container text-on-surface-variant border-outline-variant'
            )}
          >
            <AppIcon
              name={check.met ? 'check-circle' : 'circle'}
              size="xs"
              className="shrink-0"
            />
            <span>{check.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
