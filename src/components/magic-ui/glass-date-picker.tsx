import { useEffect, useMemo, useState } from 'react'
import {
  addMonths,
  addYears,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subYears,
} from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn, formatPickerDate } from '@/lib/utils'

const WEEKDAY_LABELS = ['SN', 'SL', 'RA', 'KA', 'JU', 'SA', 'MI'] as const

interface GlassDatePickerProps {
  value: Date
  onChange: (date: Date) => void
  id?: string
  disabled?: boolean
  className?: string
}

function toNoonDate(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0)
}

function getCalendarDays(viewDate: Date) {
  const monthStart = startOfMonth(viewDate)
  const monthEnd = endOfMonth(viewDate)

  return eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn: 1 }),
    end: endOfWeek(monthEnd, { weekStartsOn: 1 }),
  })
}

function NavButton({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
    >
      {label === 'Sebelumnya' ? (
        <ChevronLeft className="h-4 w-4" />
      ) : (
        <ChevronRight className="h-4 w-4" />
      )}
    </button>
  )
}

export function GlassDatePicker({
  value,
  onChange,
  id,
  disabled = false,
  className,
}: GlassDatePickerProps) {
  const [open, setOpen] = useState(false)
  const [viewDate, setViewDate] = useState(() => toNoonDate(value))

  useEffect(() => {
    setViewDate(toNoonDate(value))
  }, [value, open])

  const days = useMemo(() => getCalendarDays(viewDate), [viewDate])

  const monthLabel = viewDate.toLocaleString('id-ID', { month: 'long' })
  const yearLabel = String(viewDate.getFullYear())

  function handleSelect(day: Date) {
    onChange(toNoonDate(day))
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className={cn(
            'flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background/50 px-3 py-2 text-sm transition-all',
            'hover:bg-background/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            open && 'border-primary/60 ring-2 ring-primary/30',
            disabled && 'cursor-not-allowed opacity-50',
            className,
          )}
        >
          <span>{formatPickerDate(value)}</span>
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className={cn(
          'w-[min(100vw-2rem,18.5rem)] overflow-hidden rounded-2xl p-0',
          'border border-white/10 bg-card/75 shadow-[0_16px_48px_rgba(0,0,0,0.35)] backdrop-blur-2xl',
          'dark:border-white/10 dark:bg-card/60 dark:shadow-[0_16px_48px_rgba(0,0,0,0.55)]',
        )}
      >
        <div className="border-b border-white/10 px-3 py-3 dark:border-white/5">
          <div className="flex items-center justify-between gap-2">
            <NavButton
              label="Sebelumnya"
              onClick={() => setViewDate((current) => subMonths(current, 1))}
            />
            <span className="min-w-18 text-center text-sm font-semibold capitalize">
              {monthLabel}
            </span>
            <NavButton
              label="Berikutnya"
              onClick={() => setViewDate((current) => addMonths(current, 1))}
            />
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <NavButton
              label="Sebelumnya"
              onClick={() => setViewDate((current) => subYears(current, 1))}
            />
            <span className="min-w-18 text-center text-sm font-semibold">{yearLabel}</span>
            <NavButton
              label="Berikutnya"
              onClick={() => setViewDate((current) => addYears(current, 1))}
            />
          </div>
        </div>

        <div className="p-3">
          <div className="mb-2 grid grid-cols-7 gap-1">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="text-center text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const inMonth = isSameMonth(day, viewDate)
              const selected = isSameDay(day, value)
              const isToday = isSameDay(day, new Date())

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => handleSelect(day)}
                  className={cn(
                    'relative flex h-9 w-9 items-center justify-center rounded-full text-sm transition-all',
                    !inMonth && 'text-muted-foreground/40',
                    inMonth && !selected && 'text-foreground hover:bg-white/10',
                    isToday && !selected && 'font-semibold text-primary',
                    selected &&
                      'bg-primary font-semibold text-primary-foreground shadow-[0_0_20px_hsl(var(--primary)/0.45)]',
                  )}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
