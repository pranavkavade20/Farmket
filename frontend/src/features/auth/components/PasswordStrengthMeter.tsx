import React from 'react';
import { AppIcon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

export interface PasswordStrengthMeterProps {
  password: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
}) => {
  if (!password) return null;

  const strength = evaluatePasswordStrength(password);

  return (
    <div className="mt-[var(--space-2)] space-y-[var(--space-2)]" aria-live="polite">
      <div
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={strength.score}
        className="flex h-1.5 w-full bg-surface-variant rounded-full overflow-hidden"
      >
        <div
          className={cn(
            'h-full transition-all duration-[var(--motion-base)] ease-[var(--ease-standard)]',
            strength.widthClass,
            strength.barClass
          )}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
        <p className="type-caption font-medium text-on-surface-variant flex items-center gap-[var(--space-1)] m-0">
          <AppIcon
            name="shield-check"
            size="sm"
            className={strength.score >= 3 ? 'text-success' : 'text-on-surface-variant'}
          />
          <span>{strength.label}</span>
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-x-[var(--space-3)] gap-y-[var(--space-1)] m-0 p-0 list-none">
        {strength.checks.map((check) => (
          <li
            key={check.id}
            className={cn(
              'type-caption flex items-center gap-[var(--space-1)] transition-standard',
              check.met ? 'text-success' : 'text-on-surface-variant'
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
