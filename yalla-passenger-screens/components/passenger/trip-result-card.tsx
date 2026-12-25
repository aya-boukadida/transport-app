'use client'

import Link from 'next/link'
import { SeatsLight } from '@/components/brand/seats-light'
import { TransportIcon } from '@/components/brand/transport-icon'
import { TripRoute } from '@/components/driver/trip-card'
import { buttonVariants } from '@/components/ui/button'
import type { Horaire } from '@/lib/api'
import { formatDay, formatTime } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function TripResultCard({ trip }: { trip: Horaire }) {
  const t = useT()
  const full = trip.places_libres <= 0

  return (
    <div className={cn('flex flex-col gap-3 rounded-[1.75rem] border-2 border-asphalt bg-white p-4', full && 'opacity-70')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-bold text-muted-foreground">{formatDay(trip.date_depart)}</span>
          <span className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-ink tabular-nums">{formatTime(trip.date_depart)}</span>
            <span className="text-base font-semibold text-muted-foreground tabular-nums">{formatTime(trip.date_arrivee)}</span>
          </span>
        </div>
        <span className="flex h-10 items-center gap-2 rounded-full bg-yalla px-3 text-sm font-bold text-ink">
          <TransportIcon type={trip.type} className="size-5" />
          {t.transport[trip.type]}
        </span>
      </div>

      <TripRoute from={trip.depart} to={trip.arrivee} className="text-xl font-bold text-road" />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-asphalt/70 pt-3">
        <div className="flex flex-col gap-1">
          <SeatsLight seatsLeft={trip.places_libres} />
          <span className="text-lg font-extrabold text-ink">{t.passenger.price(trip.tarif)}</span>
        </div>
        {full ? (
          <span className="font-bold text-muted-foreground">{t.passenger.fullTrip}</span>
        ) : (
          <Link href={`/book?id=${trip.id}`} className={buttonVariants({ size: 'default' })}>
            {t.passenger.book}
          </Link>
        )}
      </div>
    </div>
  )
}
