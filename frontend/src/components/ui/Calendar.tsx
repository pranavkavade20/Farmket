import React from 'react';
import { getIntlLocale, useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { Tooltip } from './Tooltip';

export interface CalendarEvent {
  id: string | number;
  title: string;
  description?: React.ReactNode;
  startDate: Date;
  endDate: Date;
  color?: string;
}

export interface CalendarProps {
  events?: CalendarEvent[];
  className?: string;
  onEventClick?: (event: CalendarEvent) => void;
}

export function Calendar({ events = [], className, onEventClick }: CalendarProps) {
  const { t, locale } = useI18n();
  const intlLocale = getIntlLocale(locale);
  const [currentDate, setCurrentDate] = React.useState(new Date());

  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === currentDate.getFullYear() &&
    today.getMonth() === currentDate.getMonth();

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  const totalCells = firstDayOfMonth + daysInMonth;
  const totalRows = Math.ceil(totalCells / 7);

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  const monthName = new Intl.DateTimeFormat(intlLocale, {
    month: 'long',
    year: 'numeric',
    numberingSystem: 'latn',
  }).format(currentDate);

  const weekdayFormatter = new Intl.DateTimeFormat(intlLocale, { weekday: 'short' });
  // 2024-01-07 is a Sunday
  const weekdayLabels = Array.from({ length: 7 }, (_, i) =>
    weekdayFormatter.format(new Date(2024, 0, 7 + i))
  );

  const getEventsForDay = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    date.setHours(0, 0, 0, 0);
    return events.filter((e) => {
      const start = new Date(e.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(e.endDate);
      end.setHours(23, 59, 59, 999);
      return date >= start && date <= end;
    });
  };

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i);
  const gridHairline = 'border-[color-mix(in_srgb,var(--color-on-surface)_8%,transparent)]';

  return (
    <div
      className={cn(
        'w-full min-w-0 bg-surface border border-outline-variant rounded-2xl overflow-hidden',
        className
      )}
    >
      <div className="flex items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] min-[600px]:px-[var(--space-5)] py-[var(--space-3)] border-b border-outline-variant">
        <h2 className="type-title font-semibold tracking-[-0.015em] text-on-surface m-0 truncate">
          {monthName}
        </h2>
        <div className="flex items-center gap-[var(--space-1)] shrink-0">
          {!isCurrentMonth && (
            <Button variant="tonal" size="sm" onClick={goToToday}>
              {t('calendar.today', 'Today')}
            </Button>
          )}
          <IconButton
            icon="chevron-left"
            label={t('calendar.prevMonthAria', 'Previous month')}
            onClick={prevMonth}
            className="rounded-full hover:bg-surface-container active:scale-95 transition-standard"
          />
          <IconButton
            icon="chevron-right"
            label={t('calendar.nextMonthAria', 'Next month')}
            onClick={nextMonth}
            className="rounded-full hover:bg-surface-container active:scale-95 transition-standard"
          />
        </div>
      </div>

      <div
        role="row"
        className="grid grid-cols-7 border-b border-outline-variant bg-surface-container"
      >
        {weekdayLabels.map((day, idx) => (
          <div
            key={idx}
            role="columnheader"
            className="min-w-0 px-[var(--space-1)] min-[600px]:px-[var(--space-2)] py-[var(--space-2)] text-center type-caption font-semibold text-on-surface-variant"
          >
            {day}
          </div>
        ))}
      </div>

      <div
        role="grid"
        aria-label={monthName}
        className="grid grid-cols-7 auto-rows-[minmax(68px,auto)] min-[600px]:auto-rows-[minmax(96px,auto)]"
      >
        {blanks.map((blank) => (
          <div
            key={`blank-${blank}`}
            aria-hidden="true"
            className={cn(
              'min-w-0 p-[var(--space-1)] min-[600px]:p-[var(--space-2)] border-r border-b bg-surface-container/50',
              gridHairline
            )}
          />
        ))}
        {days.map((day, idx) => {
          const dayEvents = getEventsForDay(day);
          const isToday =
            today.toDateString() ===
            new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toDateString();
          const cellIndex = idx + firstDayOfMonth;
          const colIdx = cellIndex % 7;
          const rowIdx = Math.floor(cellIndex / 7);
          const isLastInRow = colIdx === 6;
          const isLastRow = rowIdx === totalRows - 1;

          return (
            <div
              key={day}
              aria-current={isToday ? 'date' : undefined}
              className={cn(
                'min-w-0 p-1.5 min-[600px]:p-[var(--space-2)] border-r border-b transition-colors duration-150 hover:bg-surface-container/40',
                gridHairline,
                isLastInRow && 'border-r-0',
                isLastRow && 'border-b-0'
              )}
            >
              <div
                className={cn(
                  'w-7 h-7 flex items-center justify-center rounded-full type-caption mb-1.5 tabular-nums transition-standard',
                  isToday
                    ? 'bg-primary text-on-primary font-semibold'
                    : 'text-on-surface-variant font-medium'
                )}
              >
                {day}
              </div>
              <div className="flex flex-col gap-[var(--space-1)] min-w-0">
                {dayEvents.map((event) => {
                  const hasCustomText = Boolean(event.color?.includes('text-'));
                  return (
                    <Tooltip
                      key={event.id}
                      fullWidth
                      content={
                        <div className="text-left">
                          <div className="font-semibold text-inverse-on-surface">{event.title}</div>
                          {event.description && (
                            <div className="mt-[var(--space-1)] text-inverse-on-surface opacity-85">
                              {event.description}
                            </div>
                          )}
                        </div>
                      }
                    >
                      <button
                        type="button"
                        onClick={() => onEventClick?.(event)}
                        className={cn(
                          'state focus-ring w-full min-w-0 px-1.5 min-[600px]:px-[var(--space-2)] py-1 type-caption font-semibold truncate rounded-lg border border-[color-mix(in_srgb,currentColor_10%,transparent)] transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer text-left',
                          event.color
                            ? cn(!hasCustomText && 'text-on-primary', event.color)
                            : 'bg-primary-container text-on-primary-container'
                        )}
                      >
                        {event.title}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}