'use client'

import { useEffect, useState, type ReactNode } from 'react'
import QRCode from 'qrcode'
import { TransportIcon } from '@/components/brand/transport-icon'
import { TripRoute } from '@/components/driver/trip-card'
import { formatDay, formatTime } from '@/lib/format'
import { useT } from '@/lib/i18n'
import type { Reservation } from '@/lib/passenger-api'
import { cn } from '@/lib/utils'

function QrImage({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(value, { margin: 1, width: 288, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setSrc(url)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [value])

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={label} width={144} height={144} className="size-36 rounded-xl border-2 border-asphalt" />
  ) : (
    <div className="size-36 animate-pulse rounded-xl bg-asphalt/40 motion-reduce:animate-none" aria-hidden="true" />
  )
}

export function TicketCard({
  reservation,
  departed,
  actions,
}: {
  reservation: Reservation
  departed?: boolean
  actions?: ReactNode
}) {
  const t = useT()
  const { horaire: trip } = reservation
  const cancelled = reservation.statut === 'annulee'

  return (
    <article className={cn('flex flex-col gap-4 rounded-[1.75rem] border-2 bg-white p-4', cancelled || departed ? 'border-asphalt' : 'border-road')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-bold text-muted-foreground">{formatDay(trip.date_depart)}</span>
          <span className="text-3xl font-extrabold text-ink tabular-nums">{formatTime(trip.date_depart)}</span>
        </div>
        <span className="flex h-10 items-center gap-2 rounded-full bg-yalla px-3 text-sm font-bold text-ink">
          <TransportIcon type={trip.type} className="size-5" />
          {t.transport[trip.type]}
        </span>
      </div>

      <TripRoute from={trip.depart} to={trip.arrivee} className="text-xl font-bold text-road" />

      <div className="flex flex-wrap items-center gap-4 border-t-2 border-dashed border-asphalt/70 pt-4">
        {cancelled ? (
          <span className="rounded-full bg-destructive px-3 py-1 text-sm font-bold text-white">{t.passenger.cancelled}</span>
        ) : (
          <QrImage value={reservation.code} label={t.passenger.qrLabel} />
        )}
        <dl className="flex min-w-0 flex-col gap-2">
          <div>
            <dt className="sr-only">{t.driver.seat}</dt>
            <dd className="text-2xl font-extrabold text-ink">{t.passenger.seat(reservation.numero_place)}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-muted-foreground">{t.passenger.ticketCode}</dt>
            <dd className="font-mono text-sm break-all text-ink">{reservation.code}</dd>
          </div>
          {departed && !cancelled && <dd className="text-sm font-bold text-muted-foreground">{t.passenger.departed}</dd>}
        </dl>
      </div>

      {actions}
    </article>
  )
}
