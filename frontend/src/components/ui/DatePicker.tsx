import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { Button } from './Button';
import { useFloatingPosition } from './floatingPosition';
import { IconButton } from './IconButton';

export interface DatePickerProps {
  label?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  helperText?: string;
  isSuccess?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  min?: string;
  max?: string;
  inputSize?: 'sm' | 'md' | 'lg';
  id?: string;
  name?: string;
  className?: string;
  ariaLabel?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function parseIsoDate(iso?: string): Date | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isSameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface CalendarCell {
  date: Date;
  iso: string;
  isCurrentMonth: boolean;
}

function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dayOffset = i - firstDayOfWeek + 1;
    const cellDate = new Date(year, month, dayOffset);
    cells.push({
      date: cellDate,
      iso: toIsoDate(cellDate),
      isCurrentMonth: cellDate.getMonth() === month && cellDate.getFullYear() === year,
    });
  }
  return cells;
}

/**
 * Farmket-themed interactive DatePicker input with a floating calendar popover,
 * quick month/year selector, keyboard navigation, and YYYY-MM-DD string values.
 */
export const DatePicker = React.forwardRef<HTMLButtonElement, DatePickerProps>(
  (
    {
      label,
      value: controlledValue,
      defaultValue = '',
      onChange,
      onBlur,
      placeholder = 'Select date',
      error,
      helperText,
      isSuccess,
      disabled = false,
      clearable = true,
      min,
      max,
      inputSize = 'md',
      id,
      name,
      className,
      ariaLabel,
    },
    ref
  ) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const popoverId = `${fieldId}-calendar`;
    const hasError = Boolean(error);
    const errorId = hasError ? `${fieldId}-error` : undefined;
    const helperId = !hasError && helperText ? `${fieldId}-helper` : undefined;
    const describedBy = errorId ?? helperId;
    const isCompact = inputSize === 'sm';

    const isControlled = controlledValue !== undefined;
    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
    const currentValue = isControlled ? controlledValue : uncontrolledValue;

    const selectedDate = useMemo(() => parseIsoDate(currentValue), [currentValue]);
    const todayDate = useMemo(() => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }, []);
    const todayIso = useMemo(() => toIsoDate(todayDate), [todayDate]);

    const [open, setOpen] = useState(false);
    const [pickerMode, setPickerMode] = useState<'days' | 'months'>('days');
    const [viewDate, setViewDate] = useState<Date>(() => {
      const base = selectedDate ?? todayDate;
      return new Date(base.getFullYear(), base.getMonth(), 1);
    });

    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);

    const setTriggerRefs = useCallback(
      (node: HTMLButtonElement | null) => {
        triggerRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    const commitValue = useCallback(
      (nextIso: string) => {
        if (!isControlled) {
          setUncontrolledValue(nextIso);
        }
        onChange?.(nextIso);
      },
      [isControlled, onChange]
    );

    const closePopover = useCallback(
      (restoreFocus = false) => {
        setOpen(false);
        setPickerMode('days');
        onBlur?.();
        if (restoreFocus) {
          triggerRef.current?.focus();
        }
      },
      [onBlur]
    );

    const openPopover = useCallback(() => {
      if (disabled) return;
      const anchor = selectedDate ?? parseIsoDate(min) ?? todayDate;
      setViewDate(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
      setPickerMode('days');
      setOpen(true);
    }, [disabled, min, selectedDate, todayDate]);

    useFloatingPosition({
      open,
      triggerRef,
      floatingRef: popoverRef,
      align: 'start',
      placement: 'bottom',
      gap: 8,
      margin: 12,
      widthMode: 'popover',
      maxWidthPx: 328,
    });

    useEffect(() => {
      if (!open) return;

      const handleMouseDown = (e: MouseEvent) => {
        const target = e.target as Node;
        const inTrigger = triggerRef.current?.contains(target);
        const inPopover = popoverRef.current?.contains(target);
        if (!inTrigger && !inPopover) {
          closePopover(false);
        }
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          closePopover(true);
        }
      };

      document.addEventListener('mousedown', handleMouseDown);
      document.addEventListener('keydown', handleKeyDown, true);
      return () => {
        document.removeEventListener('mousedown', handleMouseDown);
        document.removeEventListener('keydown', handleKeyDown, true);
      };
    }, [open, closePopover]);

    useEffect(() => {
      if (!open || !popoverRef.current) return;
      const focusTarget =
        popoverRef.current.querySelector<HTMLElement>('[data-selected="true"]') ??
        popoverRef.current.querySelector<HTMLElement>('[data-today="true"]:not(:disabled)') ??
        popoverRef.current.querySelector<HTMLElement>('[data-day-cell="true"]:not(:disabled)');
      focusTarget?.focus();
    }, [open, pickerMode]);

    const isDateDisabled = useCallback(
      (iso: string) => {
        if (min && iso < min) return true;
        if (max && iso > max) return true;
        return false;
      },
      [min, max]
    );

    const cells = useMemo(
      () => buildMonthGrid(viewDate.getFullYear(), viewDate.getMonth()),
      [viewDate]
    );

    const handleSelectDate = (cell: CalendarCell) => {
      if (isDateDisabled(cell.iso)) return;
      commitValue(cell.iso);
      closePopover(true);
    };

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (disabled) return;
      commitValue('');
      if (open) {
        closePopover(true);
      } else {
        onBlur?.();
        triggerRef.current?.focus();
      }
    };

    const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, cellDate: Date) => {
      let dayDelta = 0;
      if (e.key === 'ArrowLeft') dayDelta = -1;
      else if (e.key === 'ArrowRight') dayDelta = 1;
      else if (e.key === 'ArrowUp') dayDelta = -7;
      else if (e.key === 'ArrowDown') dayDelta = 7;
      else if (e.key === 'PageUp') {
        e.preventDefault();
        setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
        return;
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
        return;
      }

      if (dayDelta === 0) return;
      e.preventDefault();
      const targetDate = new Date(
        cellDate.getFullYear(),
        cellDate.getMonth(),
        cellDate.getDate() + dayDelta
      );
      const targetIso = toIsoDate(targetDate);
      if (
        targetDate.getMonth() !== viewDate.getMonth() ||
        targetDate.getFullYear() !== viewDate.getFullYear()
      ) {
        setViewDate(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1));
      }
      requestAnimationFrame(() => {
        const nextBtn = popoverRef.current?.querySelector<HTMLButtonElement>(
          `[data-iso="${targetIso}"]:not(:disabled)`
        );
        nextBtn?.focus();
      });
    };

    const sizeClasses: Record<NonNullable<DatePickerProps['inputSize']>, string> = {
      sm: 'h-[var(--size-control-h)] pl-10 pr-10 type-body',
      md: 'h-[var(--size-field-h)] pl-11 pr-11 type-body-large',
      lg: 'h-[calc(var(--size-field-h)+var(--space-2))] pl-11 pr-12 type-body-large',
    };

    const showClearButton = Boolean(clearable && selectedDate && !disabled);
    const isTodayDisabled = isDateDisabled(todayIso);

    const popoverNode = open ? (
      <div
        ref={popoverRef}
        id={popoverId}
        role="dialog"
        aria-modal="false"
        aria-label={label ? `${label} calendar` : 'Choose date'}
        data-floating-open="true"
        className="fixed left-3 top-0 z-[60] bg-surface-elevated text-on-surface rounded-2xl border border-outline-variant shadow-e3 overflow-hidden flex flex-col focus:outline-none"
      >
        {/* Calendar Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-surface-container/70 border-b border-outline-variant">
          <IconButton
            type="button"
            icon="chevron-left"
            size="sm"
            label={pickerMode === 'months' ? 'Previous year' : 'Previous month'}
            onClick={() =>
              setViewDate((prev) =>
                pickerMode === 'months'
                  ? new Date(prev.getFullYear() - 1, prev.getMonth(), 1)
                  : new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
              )
            }
            className="hover:bg-surface-container-high hover:text-on-primary-container"
          />

          <button
            type="button"
            onClick={() => setPickerMode((prev) => (prev === 'days' ? 'months' : 'days'))}
            aria-label={
              pickerMode === 'days'
                ? 'Switch to month and year selector'
                : 'Switch to calendar day grid'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full type-label font-semibold text-on-surface hover:bg-primary-container hover:text-on-primary-container transition-colors cursor-pointer state focus-ring"
          >
            <span>
              {pickerMode === 'months'
                ? viewDate.getFullYear()
                : `${MONTH_NAMES[viewDate.getMonth()]} ${viewDate.getFullYear()}`}
            </span>
            <AppIcon
              name="chevron-down"
              size="xs"
              className={cn(
                'text-on-surface-variant transition-transform duration-150',
                pickerMode === 'months' && 'rotate-180 text-primary'
              )}
            />
          </button>

          <IconButton
            type="button"
            icon="chevron-right"
            size="sm"
            label={pickerMode === 'months' ? 'Next year' : 'Next month'}
            onClick={() =>
              setViewDate((prev) =>
                pickerMode === 'months'
                  ? new Date(prev.getFullYear() + 1, prev.getMonth(), 1)
                  : new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
              )
            }
            className="hover:bg-surface-container-high hover:text-on-primary-container"
          />
        </div>

        {/* Body: Day Grid OR Month Grid */}
        {pickerMode === 'months' ? (
          <div className="p-3 grid grid-cols-3 gap-2">
            {MONTH_SHORT_NAMES.map((monthLabel, monthIndex) => {
              const isViewedMonth = viewDate.getMonth() === monthIndex;
              const isSelectedMonth =
                selectedDate?.getFullYear() === viewDate.getFullYear() &&
                selectedDate?.getMonth() === monthIndex;

              return (
                <button
                  key={monthLabel}
                  type="button"
                  onClick={() => {
                    setViewDate(new Date(viewDate.getFullYear(), monthIndex, 1));
                    setPickerMode('days');
                  }}
                  className={cn(
                    'h-10 rounded-xl type-label font-medium transition-all duration-150 cursor-pointer state focus-ring',
                    isSelectedMonth
                      ? 'bg-primary text-on-primary font-semibold shadow-e1'
                      : isViewedMonth
                        ? 'bg-primary-container text-on-primary-container font-semibold'
                        : 'text-on-surface hover:bg-surface-container-high hover:text-on-primary-container'
                  )}
                >
                  {monthLabel}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-3">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 mb-1" role="row">
              {WEEKDAYS.map((dayName) => (
                <div
                  key={dayName}
                  role="columnheader"
                  className="h-8 flex items-center justify-center type-caption font-semibold text-on-surface-variant select-none"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div
              role="grid"
              aria-label={`${MONTH_NAMES[viewDate.getMonth()]} ${viewDate.getFullYear()}`}
              className="grid grid-cols-7 gap-y-1"
              onKeyDown={(e) => {
                const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-iso]');
                const iso = target?.dataset.iso;
                const parsed = parseIsoDate(iso);
                if (parsed) {
                  handleGridKeyDown(e, parsed);
                }
              }}
            >
              {cells.map((cell) => {
                const isSelected = isSameDay(cell.date, selectedDate);
                const isToday = isSameDay(cell.date, todayDate);
                const cellDisabled = isDateDisabled(cell.iso);

                return (
                  <div key={cell.iso} className="flex items-center justify-center">
                    <button
                      type="button"
                      data-day-cell="true"
                      data-iso={cell.iso}
                      data-selected={isSelected ? 'true' : undefined}
                      data-today={isToday ? 'true' : undefined}
                      disabled={cellDisabled}
                      aria-label={formatDisplayDate(cell.date)}
                      aria-selected={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => handleSelectDate(cell)}
                      className={cn(
                        'w-9 h-9 rounded-full flex items-center justify-center type-body tabular-nums transition-all duration-150 ease-out cursor-pointer focus-ring',
                        isSelected
                          ? 'bg-primary text-on-primary font-semibold shadow-e1 hover:bg-primary-hover'
                          : isToday
                            ? 'bg-primary-container/80 text-on-primary-container font-semibold ring-1 ring-inset ring-primary/60 hover:bg-primary-container'
                            : cell.isCurrentMonth
                              ? 'text-on-surface font-medium hover:bg-surface-container-high hover:text-on-primary-container active:scale-95'
                              : 'text-on-surface-variant/45 hover:bg-surface-container hover:text-on-surface-variant active:scale-95',
                        cellDisabled &&
                          'opacity-30 cursor-not-allowed pointer-events-none hover:bg-transparent'
                      )}
                    >
                      {cell.date.getDate()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Footer Actions */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-surface-container/60 border-t border-outline-variant">
          <Button
            type="button"
            variant="tonal"
            size="sm"
            disabled={isTodayDisabled}
            onClick={() => {
              if (!isTodayDisabled) {
                commitValue(todayIso);
                closePopover(true);
              }
            }}
            className="h-8 px-3 rounded-full type-caption font-semibold"
          >
            Today
          </Button>

          <div className="flex items-center gap-1">
            {clearable && selectedDate && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-8 px-3 rounded-full type-caption font-semibold text-on-surface-variant hover:text-error"
              >
                Clear
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => closePopover(true)}
              className="h-8 px-3 rounded-full type-caption font-semibold"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    ) : null;

    return (
      <div className={cn('group w-full flex flex-col gap-[var(--space-1)] text-left', className)}>
        {name && <input type="hidden" name={name} value={currentValue} />}

        {label && (
          <label
            htmlFor={fieldId}
            className={cn(
              'type-label-medium font-semibold tracking-[-0.005em] select-none transition-standard px-0.5',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : hasError
                  ? 'text-error'
                  : isSuccess
                    ? 'text-success'
                    : open
                      ? 'text-on-surface'
                      : 'text-on-surface-variant group-focus-within:text-on-surface'
            )}
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {/* Leading Calendar Icon */}
          <div
            className={cn(
              'pointer-events-none absolute flex items-center justify-center transition-standard [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]',
              isCompact ? 'left-[var(--space-3)]' : 'left-[var(--space-4)]',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : hasError
                  ? 'text-error'
                  : open
                    ? 'text-primary'
                    : 'text-on-surface-variant group-focus-within:text-primary'
            )}
            aria-hidden="true"
          >
            <AppIcon name="calendar" size="sm" />
          </div>

          <button
            ref={setTriggerRefs}
            id={fieldId}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popoverId : undefined}
            aria-invalid={hasError ? 'true' : undefined}
            aria-describedby={describedBy}
            onClick={() => (open ? closePopover(false) : openPopover())}
            className={cn(
              'w-full flex items-center justify-between text-left rounded-xl border bg-surface-container cursor-pointer',
              'transition-all duration-150 ease-out focus:bg-surface focus:outline-none focus-visible:outline-none focus:ring-1',
              'disabled:cursor-not-allowed disabled:bg-surface-container disabled:border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
              sizeClasses[inputSize],
              showClearButton && (isCompact ? 'pr-16' : 'pr-18'),
              hasError
                ? 'bg-surface border-error focus:border-error focus:ring-error'
                : isSuccess
                  ? 'border-success focus:border-success focus:ring-success'
                  : open
                    ? 'bg-surface border-primary ring-1 ring-primary'
                    : 'border-outline-variant hover:border-outline focus:border-primary focus:ring-primary'
            )}
          >
            <span
              className={cn(
                'truncate tabular-nums',
                selectedDate ? 'text-on-surface' : 'text-on-surface-variant'
              )}
            >
              {selectedDate ? formatDisplayDate(selectedDate) : placeholder}
            </span>
          </button>

          {/* Trailing Clear + Chevron Indicators */}
          <div
            className={cn(
              'absolute inset-y-0 right-0 flex items-center gap-1',
              isCompact ? 'pr-[var(--space-2)]' : 'pr-[var(--space-3)]'
            )}
          >
            {showClearButton && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear selected date"
                className="w-7 h-7 rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high active:scale-95 transition-standard cursor-pointer focus-ring"
              >
                <AppIcon name="close" size="xs" />
              </button>
            )}

            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none inline-flex items-center justify-center transition-transform duration-150',
                disabled
                  ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                  : open
                    ? 'text-primary rotate-180'
                    : 'text-on-surface-variant'
              )}
            >
              <AppIcon name="chevron-down" size="sm" />
            </span>
          </div>
        </div>

        {hasError && (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-[var(--space-1)] type-caption font-medium text-error px-0.5 m-0"
          >
            <AppIcon name="alert-circle" size="sm" className="shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {!hasError && helperText && (
          <p id={helperId} className="type-caption text-on-surface-variant px-0.5 m-0">
            {helperText}
          </p>
        )}

        {typeof document !== 'undefined' ? createPortal(popoverNode, document.body) : popoverNode}
      </div>
    );
  }
);

DatePicker.displayName = 'DatePicker';
