'use client'

import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface SeatPickerProps {
  capacity: number
  taken: number[]
  selected: number | null
  onSelect: (seat: number) => void
}

export function SeatPicker({ capacity, taken, selected, onSelect }: SeatPickerProps) {
  const t = useT()
  const seats = Array.from({ length: capacity }, (_, i) => i + 1)

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5" aria-label={t.passenger.chooseSeat}>
        {seats.map((seat) => {
          const isTaken = taken.includes(seat)
          const isSelected = selected === seat
          return (
            <li key={seat}>
              <button
                type="button"
                disabled={isTaken}
                aria-pressed={isSelected}
                aria-label={isTaken ? t.passenger.seatTaken(seat) : t.passenger.seatFree(seat)}
                onClick={() => onSelect(seat)}
                className={cn(
                  'h-12 w-full rounded-xl border-2 text-base font-bold tabular-nums transition-colors',
                  isTaken && 'cursor-not-allowed border-asphalt bg-asphalt/50 text-ink/50',
                  !isTaken && !isSelected && 'border-road bg-white text-road hover:bg-road-tint',
                  isSelected && 'border-road bg-road text-white',
                )}
              >
                {seat}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-muted-foreground" aria-hidden="true">
        <Legend className="border-road bg-white">{t.passenger.legendFree}</Legend>
        <Legend className="border-asphalt bg-asphalt/50">{t.passenger.legendTaken}</Legend>
        <Legend className="border-road bg-road">{t.passenger.legendYours}</Legend>
      </p>
    </div>
  )
}

function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('size-4 rounded border-2', className)} />
      {children}
    </span>
  )
}
