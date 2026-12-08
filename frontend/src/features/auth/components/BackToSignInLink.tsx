import React from 'react';
import { Link } from 'react-router-dom';
import { AppIcon } from '@/components/ui';

export const BackToSignInLink: React.FC = () => (
  <div className="pt-[var(--space-2)] text-center">
    <Link
      to="/login"
      className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target"
    >
      <AppIcon name="arrow-left" size="sm" />
      <span>Back to Sign In</span>
    </Link>
  </div>
);
