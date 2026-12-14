import React from 'react';
import { AppIcon } from '@/components/icons';
import { SUPPORTED_LOCALES, useI18n, type SupportedLocale } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';

export interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = true,
  className,
}) => {
  const { locale, setLocale, t } = useI18n();

  return (
    <label
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border border-outline-variant bg-surface px-2.5 h-[var(--size-control-h)] text-on-surface-variant hover:text-on-surface transition-standard',
        className
      )}
    >
      <AppIcon name="globe" size="sm" className="text-primary shrink-0" />
      <select
        aria-label={t('common.language')}
        value={locale}
        onChange={(e) => {
          void setLocale(e.target.value as SupportedLocale);
        }}
        className="min-w-0 flex-1 bg-transparent type-label-small text-on-surface focus:outline-none cursor-pointer pr-1"
      >
        {SUPPORTED_LOCALES.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {compact ? opt.nativeLabel : `${opt.nativeLabel} (${opt.label})`}
          </option>
        ))}
      </select>
    </label>
  );
};
