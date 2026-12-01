import React from 'react';
import { cn } from '@/lib/utils/cn';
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
  const [currentDate, setCurrentDate] = React.useState(new Date());

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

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

  return (
    <div
      className={cn(
        'w-full min-w-0 bg-surface border border-outline-variant rounded-[var(--radius-card)]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] min-[600px]:px-[var(--space-6)] py-[var(--space-3)] border-b border-outline-variant rounded-t-[var(--radius-card)]">
        <h2 className="[font:var(--type-title)] text-on-surface m-0 truncate">{monthName}</h2>
        <div className="flex items-center gap-[var(--space-1)] shrink-0">
          <IconButton
            icon="chevron_left"
            label="Previous month"
            onClick={prevMonth}
          />
          <IconButton
            icon="chevron_right"
            label="Next month"
            onClick={nextMonth}
          />
        </div>
      </div>

      <div
        role="row"
        className="grid grid-cols-7 border-b border-outline-variant bg-surface-container"
      >
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div
            key={day}
            role="columnheader"
            className="min-w-0 px-[var(--space-1)] min-[600px]:px-[var(--space-2)] py-[var(--space-2)] text-center [font:var(--type-caption)] font-medium text-on-surface-variant"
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
            className="min-w-0 p-[var(--space-1)] min-[600px]:p-[var(--space-2)] border-r border-b border-outline-variant bg-surface-container"
          />
        ))}
        {days.map((day, idx) => {
          const dayEvents = getEventsForDay(day);
          const isToday =
            new Date().toDateString() ===
            new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toDateString();
          const colIdx = (idx + firstDayOfMonth) % 7;
          const isLastInRow = colIdx === 6;
          const tooltipEdgeClass =
            colIdx <= 1
              ? 'left-0 translate-x-0'
              : colIdx >= 5
              ? 'left-auto right-0 translate-x-0'
              : undefined;

          return (
            <div
              key={day}
              aria-current={isToday ? 'date' : undefined}
              className={cn(
                'min-w-0 p-[var(--space-1)] min-[600px]:p-[var(--space-2)] border-r border-b border-outline-variant transition-colors duration-[var(--motion-fast)] hover:bg-state-hover',
                isLastInRow && 'border-r-0'
              )}
            >
              <div
                className={cn(
                  'w-7 h-7 flex items-center justify-center rounded-full [font:var(--type-caption)] font-medium mb-[var(--space-1)]',
                  isToday ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                )}
              >
                {day}
              </div>
              <div className="flex flex-col gap-[var(--space-1)] min-w-0">
                {dayEvents.map((event) => (
                  <Tooltip
                    key={event.id}
                    className={tooltipEdgeClass}
                    content={
                      <div className="text-left">
                        <div className="font-medium text-inverse-on-surface">{event.title}</div>
                        {event.description && (
                          <div className="mt-[var(--space-1)] text-inverse-on-surface opacity-90">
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
                        'state focus-ring w-full min-w-0 px-[var(--space-1)] min-[600px]:px-[var(--space-2)] py-[var(--space-1)] [font:var(--type-caption)] font-medium truncate rounded-[var(--radius-xs)] cursor-pointer text-left',
                        event.color
                          ? cn('text-on-primary', event.color)
                          : 'bg-primary-container text-on-primary-container'
                      )}
                    >
                      {event.title}
                    </button>
                  </Tooltip>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
