import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon } from './Icon';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  isSuccess?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, isSuccess, id, disabled, style, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const hasError = Boolean(error);
    const errorId = hasError ? `${textareaId}-error` : undefined;
    const helperId = !hasError && helperText ? `${textareaId}-helper` : undefined;

    return (
      <div className="group w-full flex flex-col gap-[var(--space-1)] text-left">
        {label && (
          <label
            htmlFor={textareaId}
            className={cn(
              'type-label-medium select-none transition-standard',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : hasError
                ? 'text-error'
                : isSuccess
                ? 'text-success'
                : 'text-on-surface-variant group-focus-within:text-primary'
            )}
          >
            {label}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          disabled={disabled}
          aria-invalid={hasError ? 'true' : undefined}
          aria-describedby={errorId ?? helperId}
          style={style}
          className={cn(
            'flex min-h-[120px] w-full rounded-[var(--radius-input)] border bg-surface px-[var(--space-4)] py-[var(--space-3)] type-body-large text-on-surface placeholder:text-on-surface-variant',
            'transition-standard focus:outline-none focus:ring-1 resize-y custom-scrollbar',
            'disabled:cursor-not-allowed disabled:bg-transparent disabled:border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:placeholder:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
            hasError
              ? 'border-error focus:border-error focus:ring-error'
              : isSuccess
              ? 'border-success focus:border-success focus:ring-success'
              : 'border-outline hover:border-on-surface focus:border-primary focus:ring-primary',
            className
          )}
          {...props}
        />

        {hasError ? (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-[var(--space-1)] px-[var(--space-4)] type-caption text-error"
          >
            <Icon name="error" size="sm" className="shrink-0" />
            <span>{error}</span>
          </p>
        ) : helperText ? (
          <p
            id={helperId}
            className="px-[var(--space-4)] type-caption text-on-surface-variant"
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export { Textarea };
