import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon, type AppIconName } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { useFloatingPosition } from './floatingPosition';

export interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
  description?: string;
  icon?: AppIconName | React.ReactNode;
}

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  error?: string;
  helperText?: string;
  isSuccess?: boolean;
  selectSize?: 'sm' | 'md' | 'lg';
  options: ReadonlyArray<SelectOption>;
  placeholder?: string;
}

const VALUE_DESCRIPTOR =
  typeof HTMLSelectElement !== 'undefined'
    ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
    : undefined;

function writeNativeSelectValue(el: HTMLSelectElement | null, val: string) {
  if (!el) return;
  if (VALUE_DESCRIPTOR?.set) {
    VALUE_DESCRIPTOR.set.call(el, val);
  } else {
    el.value = val;
  }
}

function readNativeSelectValue(el: HTMLSelectElement | null): string {
  if (!el) return '';
  if (VALUE_DESCRIPTOR?.get) {
    return VALUE_DESCRIPTOR.get.call(el) ?? '';
  }
  return el.value ?? '';
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      isSuccess,
      selectSize = 'md',
      options,
      placeholder,
      id,
      name,
      disabled,
      style,
      value: controlledValue,
      defaultValue,
      onChange,
      onBlur,
      'aria-label': ariaLabel,
      ...restProps
    },
    forwardedRef
  ) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const listboxId = `${selectId}-listbox`;
    const hasError = Boolean(error);
    const errorId = hasError ? `${selectId}-error` : undefined;
    const helperId = !hasError && helperText ? `${selectId}-helper` : undefined;
    const describedBy = errorId ?? helperId;
    const showStatusIcon = hasError || isSuccess;

    const isControlled = controlledValue !== undefined;
    const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => {
      if (defaultValue !== undefined) return String(defaultValue);
      return options[0] ? String(options[0].value) : '';
    });

    const selectedValue = isControlled ? String(controlledValue ?? '') : uncontrolledValue;

    const [open, setOpen] = useState(false);
    const [entered, setEntered] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

    const hiddenSelectRef = useRef<HTMLSelectElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const listboxRef = useRef<HTMLDivElement | null>(null);
    const typeaheadBufferRef = useRef('');
    const typeaheadTimerRef = useRef<number | null>(null);

    const setMergedSelectRef = useCallback(
      (node: HTMLSelectElement | null) => {
        hiddenSelectRef.current = node;

        if (node) {
          // Intercept direct DOM `.value = ...` writes (e.g. react-hook-form reset/values)
          Object.defineProperty(node, 'value', {
            configurable: true,
            get() {
              return readNativeSelectValue(this);
            },
            set(nextVal: string) {
              const normalized = String(nextVal ?? '');
              writeNativeSelectValue(this, normalized);
              if (!isControlled) {
                setUncontrolledValue(normalized);
              }
            },
          });

          // Route validation focus calls to the visible trigger button
          node.focus = (focusOptions?: FocusOptions) => {
            triggerRef.current?.focus(focusOptions);
          };
        }

        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef, isControlled]
    );

    // Keep hidden <select> DOM value synced when async options finish loading
    useEffect(() => {
      const el = hiddenSelectRef.current;
      if (!el) return;
      if (readNativeSelectValue(el) !== selectedValue) {
        writeNativeSelectValue(el, selectedValue);
      }
    }, [options, selectedValue]);

    const selectedOption = useMemo(
      () => options.find((opt) => String(opt.value) === selectedValue),
      [options, selectedValue]
    );

    const displayLabel = selectedOption?.label ?? placeholder ?? options[0]?.label ?? '';
    const isPlaceholderActive =
      (!selectedOption && Boolean(placeholder)) ||
      (selectedOption !== undefined && String(selectedOption.value) === '');

    const emitBlur = useCallback(() => {
      const el = hiddenSelectRef.current;
      if (!el || !onBlur) return;
      const syntheticBlur = {
        target: el,
        currentTarget: el,
        type: 'blur',
      } as React.FocusEvent<HTMLSelectElement>;
      onBlur(syntheticBlur);
    }, [onBlur]);

    const closeDropdown = useCallback(
      (restoreFocus = false, shouldBlur = false) => {
        setOpen(false);
        setEntered(false);
        setHighlightedIndex(-1);
        if (restoreFocus) {
          triggerRef.current?.focus();
        }
        if (shouldBlur) {
          emitBlur();
        }
      },
      [emitBlur]
    );

    const openDropdown = useCallback(() => {
      if (disabled || options.length === 0) return;
      const currentIdx = options.findIndex(
        (opt) => String(opt.value) === selectedValue && !opt.disabled
      );
      const fallbackIdx = options.findIndex((opt) => !opt.disabled);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : fallbackIdx);
      setOpen(true);
    }, [disabled, options, selectedValue]);

    const commitSelection = useCallback(
      (option: SelectOption) => {
        if (option.disabled) return;
        const nextVal = String(option.value);
        if (!isControlled) {
          setUncontrolledValue(nextVal);
        }

        const el = hiddenSelectRef.current;
        if (el) {
          writeNativeSelectValue(el, nextVal);
          if (onChange) {
            const syntheticEvent = {
              target: el,
              currentTarget: el,
              type: 'change',
              bubbles: true,
            } as React.ChangeEvent<HTMLSelectElement>;
            onChange(syntheticEvent);
          }
        }

        closeDropdown(true, false);
      },
      [closeDropdown, isControlled, onChange]
    );

    useFloatingPosition({
      open,
      triggerRef,
      floatingRef: listboxRef,
      align: 'start',
      placement: 'bottom',
      gap: 6,
      margin: 12,
      widthMode: 'trigger',
    });

    // Smooth mount transition frame
    useEffect(() => {
      if (!open) return;
      const frame = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(frame);
    }, [open]);

    // Scroll active/selected option into view on open
    useEffect(() => {
      if (!open || !listboxRef.current) return;
      const activeEl =
        listboxRef.current.querySelector<HTMLElement>('[data-selected="true"]') ??
        listboxRef.current.querySelector<HTMLElement>('[data-highlighted="true"]');
      activeEl?.scrollIntoView({ block: 'nearest' });
    }, [open]);

    // Outside click & capture-phase Escape handling (safe inside Modals)
    useEffect(() => {
      if (!open) return;

      const handleMouseDown = (e: MouseEvent) => {
        const target = e.target as Node;
        const inTrigger = triggerRef.current?.contains(target);
        const inMenu = listboxRef.current?.contains(target);
        if (!inTrigger && !inMenu) {
          closeDropdown(false, true);
        }
      };

      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          closeDropdown(true, false);
        }
      };

      document.addEventListener('mousedown', handleMouseDown);
      document.addEventListener('keydown', handleEscape, true);
      return () => {
        document.removeEventListener('mousedown', handleMouseDown);
        document.removeEventListener('keydown', handleEscape, true);
      };
    }, [open, closeDropdown]);

    useEffect(() => {
      return () => {
        if (typeaheadTimerRef.current) {
          window.clearTimeout(typeaheadTimerRef.current);
        }
      };
    }, []);

    const moveHighlight = (step: 1 | -1) => {
      if (!options.length) return;
      let next = highlightedIndex;
      for (let i = 0; i < options.length; i += 1) {
        next = (next + step + options.length) % options.length;
        if (!options[next]?.disabled) {
          setHighlightedIndex(next);
          const itemEl = listboxRef.current?.querySelector<HTMLElement>(
            `[data-option-index="${next}"]`
          );
          itemEl?.scrollIntoView({ block: 'nearest' });
          break;
        }
      }
    };

    const jumpToBoundary = (fromEnd: boolean) => {
      const indices = options.map((_, i) => i);
      const ordered = fromEnd ? indices.reverse() : indices;
      const targetIdx = ordered.find((i) => !options[i]?.disabled);
      if (targetIdx !== undefined) {
        setHighlightedIndex(targetIdx);
        const itemEl = listboxRef.current?.querySelector<HTMLElement>(
          `[data-option-index="${targetIdx}"]`
        );
        itemEl?.scrollIntoView({ block: 'nearest' });
      }
    };

    const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!open) {
          openDropdown();
        } else {
          moveHighlight(1);
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!open) {
          openDropdown();
        } else {
          moveHighlight(-1);
        }
        return;
      }

      if (e.key === 'Home' && open) {
        e.preventDefault();
        jumpToBoundary(false);
        return;
      }

      if (e.key === 'End' && open) {
        e.preventDefault();
        jumpToBoundary(true);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!open) {
          openDropdown();
        } else if (highlightedIndex >= 0 && options[highlightedIndex]) {
          commitSelection(options[highlightedIndex]);
        }
        return;
      }

      if (e.key === 'Tab' && open) {
        closeDropdown(false, true);
        return;
      }

      // Single-character / prefix type-ahead search
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        typeaheadBufferRef.current += e.key.toLowerCase();
        if (typeaheadTimerRef.current) {
          window.clearTimeout(typeaheadTimerRef.current);
        }
        typeaheadTimerRef.current = window.setTimeout(() => {
          typeaheadBufferRef.current = '';
        }, 500);

        const query = typeaheadBufferRef.current;
        const matchIdx = options.findIndex(
          (opt) => !opt.disabled && opt.label.toLowerCase().startsWith(query)
        );
        if (matchIdx >= 0) {
          if (open) {
            setHighlightedIndex(matchIdx);
            const itemEl = listboxRef.current?.querySelector<HTMLElement>(
              `[data-option-index="${matchIdx}"]`
            );
            itemEl?.scrollIntoView({ block: 'nearest' });
          } else {
            commitSelection(options[matchIdx]);
          }
        }
      }
    };

    const sizeClasses: Record<NonNullable<SelectProps['selectSize']>, string> = {
      sm: 'h-[var(--size-control-h)] pl-[var(--space-3)] type-body',
      md: 'h-[var(--size-field-h)] pl-[var(--space-4)] type-body-large',
      lg: 'h-[calc(var(--size-field-h)+var(--space-2))] pl-[var(--space-4)] type-body-large',
    };

    const renderOptionIcon = (icon: SelectOption['icon'], isSelected: boolean) => {
      if (!icon) return null;
      if (typeof icon === 'string') {
        return (
          <AppIcon
            name={icon as AppIconName}
            size="sm"
            className={cn(
              'shrink-0',
              isSelected ? 'text-on-secondary-container' : 'text-on-surface-variant'
            )}
          />
        );
      }
      return <span className="shrink-0 inline-flex items-center">{icon}</span>;
    };

    const activeOptionId =
      open && highlightedIndex >= 0 ? `${listboxId}-opt-${highlightedIndex}` : undefined;

    const dropdownNode = open ? (
      <div
        ref={listboxRef}
        id={listboxId}
        role="listbox"
        aria-label={label ?? ariaLabel ?? 'Options'}
        data-floating-open="true"
        className={cn(
          'fixed left-3 top-0 z-[60] p-1.5 flex flex-col gap-1 overflow-y-auto custom-scrollbar',
          'bg-surface-elevated text-on-surface rounded-2xl border border-outline-variant shadow-e3',
          'origin-top transition-all duration-150 ease-[var(--ease-decelerate)] focus:outline-none',
          entered
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-[0.97] -translate-y-1'
        )}
      >
        {options.map((option, index) => {
          const isSelected = String(option.value) === selectedValue;
          const isHighlighted = index === highlightedIndex;
          const isEmptyOption = String(option.value) === '';

          return (
            <button
              key={`${String(option.value)}-${index}`}
              id={`${listboxId}-opt-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              disabled={option.disabled}
              aria-selected={isSelected}
              data-option-index={index}
              data-selected={isSelected ? 'true' : undefined}
              data-highlighted={isHighlighted ? 'true' : undefined}
              onMouseEnter={() => {
                if (!option.disabled) setHighlightedIndex(index);
              }}
              onMouseDown={(e) => {
                // Keep trigger focus & avoid triggering blur before click commits
                e.preventDefault();
              }}
              onClick={() => commitSelection(option)}
              className={cn(
                'w-full flex items-center justify-between gap-2.5 min-h-[var(--size-control-h)] px-3 py-2 rounded-xl text-left transition-all duration-150 ease-out select-none cursor-pointer',
                'active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none',
                isSelected
                  ? 'bg-secondary-container text-on-secondary-container font-semibold shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-primary)_28%,transparent)]'
                  : isHighlighted
                    ? 'bg-surface-container-high text-on-primary-container font-medium'
                    : isEmptyOption
                      ? 'text-on-surface-variant font-normal hover:bg-surface-container hover:text-on-surface'
                      : 'text-on-surface font-medium hover:bg-surface-container-high hover:text-on-primary-container'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                {renderOptionIcon(option.icon, isSelected)}
                <span className="min-w-0 flex-1">
                  <span className="block truncate type-body leading-snug">{option.label}</span>
                  {option.description && (
                    <span
                      className={cn(
                        'block truncate type-caption mt-0.5',
                        isSelected ? 'text-on-secondary-container/80' : 'text-on-surface-variant'
                      )}
                    >
                      {option.description}
                    </span>
                  )}
                </span>
              </span>

              {isSelected && (
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-primary/15 text-primary inline-flex items-center justify-center shrink-0"
                >
                  <AppIcon name="check" size="xs" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    ) : null;

    return (
      <div className="group w-full flex flex-col gap-[var(--space-1)] text-left">
        {/* Synced hidden native <select> for full react-hook-form register() & ChangeEvent compatibility */}
        <select
          ref={setMergedSelectRef}
          name={name}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          value={isControlled ? selectedValue : undefined}
          defaultValue={!isControlled ? selectedValue : undefined}
          onChange={onChange}
          className="hidden"
          {...restProps}
        >
          {options.map((option, index) => (
            <option
              key={`${String(option.value)}-${index}`}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>

        {label && (
          <label
            htmlFor={selectId}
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
          <button
            ref={triggerRef}
            id={selectId}
            type="button"
            role="combobox"
            disabled={disabled}
            style={style}
            aria-label={ariaLabel}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listboxId : undefined}
            aria-activedescendant={activeOptionId}
            aria-invalid={hasError ? 'true' : undefined}
            aria-describedby={describedBy}
            onClick={() => (open ? closeDropdown(false, false) : openDropdown())}
            onKeyDown={handleTriggerKeyDown}
            onBlur={() => {
              if (!open) emitBlur();
            }}
            className={cn(
              'w-full flex items-center justify-between text-left rounded-[var(--radius-input)] border bg-surface-container text-on-surface',
              'transition-all duration-150 ease-out focus:bg-surface focus:outline-none focus-visible:outline-none focus:ring-1 cursor-pointer',
              'disabled:cursor-not-allowed disabled:bg-surface-container disabled:border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
              sizeClasses[selectSize],
              showStatusIcon ? 'pr-16' : 'pr-11',
              hasError
                ? 'bg-surface border-error focus:border-error focus:ring-error'
                : isSuccess
                  ? 'border-success focus:border-success focus:ring-success'
                  : open
                    ? 'bg-surface border-primary ring-1 ring-primary'
                    : 'border-outline-variant hover:border-outline focus:border-primary focus:ring-primary',
              className
            )}
          >
            <span className="flex items-center gap-2 min-w-0 flex-1">
              {selectedOption?.icon && renderOptionIcon(selectedOption.icon, false)}
              <span
                className={cn(
                  'truncate',
                  isPlaceholderActive && !disabled ? 'text-on-surface-variant' : 'text-current'
                )}
              >
                {displayLabel}
              </span>
            </span>
          </button>

          <div
            className={cn(
              'pointer-events-none absolute inset-y-0 right-0 flex items-center pr-[var(--space-3)] gap-[var(--space-2)]',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : open
                  ? 'text-primary'
                  : 'text-on-surface-variant'
            )}
            aria-hidden="true"
          >
            {hasError && <AppIcon name="alert-circle" size="sm" className="text-error" />}
            {isSuccess && !hasError && <AppIcon name="check-circle" size="sm" className="text-success" />}
            <AppIcon
              name="chevron-down"
              size="sm"
              className={cn(
                'transition-transform duration-150 group-focus-within:text-primary',
                open && 'rotate-180 text-primary'
              )}
            />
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

        {typeof document !== 'undefined' ? createPortal(dropdownNode, document.body) : dropdownNode}
      </div>
    );
  }
);
Select.displayName = 'Select';

export { Select };
