'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, CreditCard } from 'lucide-react'
import useSWR, { useSWRConfig } from 'swr'
import { TripRoute } from '@/components/driver/trip-card'
import { ErrorBlock, LoadingBlock } from '@/components/driver/state-blocks'
import { SeatPicker } from '@/components/passenger/seat-picker'
import { TicketCard } from '@/components/passenger/ticket-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { formatDay, formatTime } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { passengerApi, simulatePayment, type PaymentMethod, type Reservation } from '@/lib/passenger-api'
import { cn } from '@/lib/utils'

const METHODS: PaymentMethod[] = ['clictopay', 'edinar', 'flouci']

export function BookingFlow({ tripId }: { tripId: number | null }) {
  const t = useT()
  const { mutate: globalMutate } = useSWRConfig()
  const trip = useSWR(tripId ? ['passenger/trip', tripId] : null, ([, id]) => passengerApi.trip(id))
  const seats = useSWR(tripId ? ['passenger/seats', tripId] : null, ([, id]) => passengerApi.seats(id), {
    refreshInterval: 15_000,
  })
  const [seat, setSeat] = useState<number | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('clictopay')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [booked, setBooked] = useState<Reservation | null>(null)

  const back = (
    <Link href="/where" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'self-start')}>
      <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
      {t.passenger.back}
    </Link>
  )

  if (!tripId || (trip.error instanceof ApiError && trip.error.status === 404)) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        {back}
        <ErrorBlock message={t.passenger.tripNotFound} onRetry={() => void trip.mutate()} />
      </div>
    )
  }
  if (trip.error && !trip.data) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        {back}
        <ErrorBlock message={errorMessage(trip.error, t)} onRetry={() => void trip.mutate()} />
      </div>
    )
  }
  if (!trip.data || !seats.data) return <LoadingBlock />

  const data = trip.data
  const { capacite, occupees } = seats.data

  async function confirm() {
    if (!seat) return setMessage(t.passenger.pickSeatFirst)
    setBusy(true)
    setMessage('')
    try {
      await simulatePayment(method)
      const reservation = await passengerApi.book(data.id, seat)
      setBooked(reservation)
      void globalMutate((key) => Array.isArray(key) && String(key[0]).startsWith('passenger/'))
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setSeat(null)
        void seats.mutate()
        setMessage(t.passenger.seatTakenNow)
      } else {
        setMessage(errorMessage(error, t))
      }
    } finally {
      setBusy(false)
    }
  }

  if (booked) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-5">
        <header className="flex flex-col items-center gap-2 text-center">
          <CheckCircle2 className="size-12 text-valid" aria-hidden="true" />
          <h1 className="text-3xl font-extrabold text-road">{t.passenger.bookedTitle}</h1>
          <p className="text-muted-foreground">{t.passenger.bookedText}</p>
        </header>
        <TicketCard reservation={booked} />
        <Link href="/tickets" className={buttonVariants({ size: 'lg' })}>
          {t.app.myTickets}
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      {back}
      <header className="flex flex-col gap-1">
        <h1 className="text-4xl font-extrabold text-road">{t.passenger.bookTitle}</h1>
        <TripRoute from={data.depart} to={data.arrivee} className="text-xl font-bold text-ink" />
        <p className="font-semibold text-muted-foreground">
          {formatDay(data.date_depart)} · {formatTime(data.date_depart)} → {formatTime(data.date_arrivee)} ·{' '}
          {t.transport[data.type]}
        </p>
      </header>

      <section aria-labelledby="seat-title" className="flex flex-col gap-3">
        <h2 id="seat-title" className="text-2xl font-extrabold text-ink">
          {t.passenger.chooseSeat}
        </h2>
        <SeatPicker capacity={capacite} taken={occupees} selected={seat} onSelect={setSeat} />
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-2xl font-extrabold text-ink">{t.passenger.payWith}</legend>
        {METHODS.map((value) => (
          <label
            key={value}
            className={cn(
              'flex h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 font-bold',
              method === value ? 'border-road bg-road-tint text-road' : 'border-asphalt text-ink',
            )}
          >
            <input
              type="radio"
              name="method"
              value={value}
              checked={method === value}
              onChange={() => setMethod(value)}
              className="size-5 accent-[var(--yalla-road)]"
            />
            <CreditCard className="size-5" aria-hidden="true" />
            {t.passenger.methods[value]}
          </label>
        ))}
        <p className="text-sm text-muted-foreground">{t.passenger.paymentDemo}</p>
      </fieldset>

      {message && (
        <p role="alert" className="rounded-2xl bg-yalla-tint px-4 py-3 font-semibold text-ink">
          {message}
        </p>
      )}

      <Button size="lg" onClick={() => void confirm()} disabled={busy}>
        {busy ? t.passenger.paying : t.passenger.pay(data.tarif)}
      </Button>
    </div>
  )
}
