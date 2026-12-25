'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Ticket } from 'lucide-react'
import { toast } from 'sonner'
import useSWR from 'swr'
import { AppShell } from '@/components/app/app-shell'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/driver/state-blocks'
import { TicketCard } from '@/components/passenger/ticket-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { errorMessage } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { passengerApi, type Reservation } from '@/lib/passenger-api'

export default function TicketsPage() {
  const t = useT()
  const { data, error, isLoading, mutate } = useSWR('passenger/reservations', () => passengerApi.mine())
  const [asking, setAsking] = useState<number | null>(null)
  const [cancelling, setCancelling] = useState<number | null>(null)

  async function cancel(id: number) {
    setCancelling(id)
    try {
      await passengerApi.cancel(id)
      toast.success(t.passenger.cancelDone)
      setAsking(null)
      await mutate()
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setCancelling(null)
    }
  }

  const now = Date.now()
  const isUpcoming = (r: Reservation) => r.statut === 'confirmee' && new Date(r.horaire.date_depart).getTime() > now
  const upcoming = (data ?? []).filter(isUpcoming)
  const history = (data ?? []).filter((r) => !isUpcoming(r)).reverse()

  function actionsFor(r: Reservation) {
    if (asking === r.id) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-ink">{t.passenger.cancelAsk}</span>
          <Button variant="destructive" size="sm" disabled={cancelling === r.id} onClick={() => void cancel(r.id)}>
            {cancelling === r.id ? t.passenger.cancelling : t.passenger.cancelYes}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAsking(null)}>
            {t.passenger.cancelKeep}
          </Button>
        </div>
      )
    }
    return (
      <Button variant="outline" size="sm" className="self-start" onClick={() => setAsking(r.id)}>
        {t.passenger.cancel}
      </Button>
    )
  }

  return (
    <AppShell roles={['passager', 'administrateur']}>
      <div className="mx-auto flex max-w-xl flex-col gap-6">
        <h1 className="text-4xl font-extrabold text-road">{t.passenger.myTicketsTitle}</h1>

        {isLoading && !data ? (
          <LoadingBlock />
        ) : error && !data ? (
          <ErrorBlock message={errorMessage(error, t)} onRetry={() => void mutate()} />
        ) : (data ?? []).length === 0 ? (
          <div className="flex flex-col gap-4">
            <EmptyBlock
              icon={<Ticket className="size-7" aria-hidden="true" />}
              title={t.passenger.noTickets}
              text={t.passenger.noTicketsHint}
            />
            <Link href="/where" className={buttonVariants({ size: 'lg' })}>
              {t.passenger.findTrip}
            </Link>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && (
              <section className="flex flex-col gap-4" aria-labelledby="upcoming">
                <h2 id="upcoming" className="text-2xl font-extrabold text-ink">
                  {t.passenger.upcoming}
                </h2>
                {upcoming.map((r) => (
                  <TicketCard key={r.id} reservation={r} actions={actionsFor(r)} />
                ))}
              </section>
            )}
            {history.length > 0 && (
              <section className="flex flex-col gap-4" aria-labelledby="history">
                <h2 id="history" className="text-2xl font-extrabold text-ink">
                  {t.passenger.history}
                </h2>
                {history.map((r) => (
                  <TicketCard key={r.id} reservation={r} departed={r.statut === 'confirmee'} />
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}
