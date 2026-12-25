'use client'

import { useState } from 'react'
import { SearchX } from 'lucide-react'
import useSWR from 'swr'
import { AppShell } from '@/components/app/app-shell'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/driver/state-blocks'
import { SearchForm } from '@/components/passenger/search-form'
import { TripResultCard } from '@/components/passenger/trip-result-card'
import { errorMessage } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { passengerApi, type SearchParams } from '@/lib/passenger-api'

export default function WherePage() {
  const t = useT()
  const [params, setParams] = useState<SearchParams | null>(null)
  const { data, error, isLoading, mutate } = useSWR(
    params ? (['passenger/search', params] as const) : null,
    ([, p]) => passengerApi.search(p),
  )

  return (
    <AppShell roles={['passager', 'administrateur']}>
      <div className="mx-auto flex max-w-xl flex-col gap-6">
        <h1 className="text-4xl font-extrabold text-road">{t.app.whereTitle}</h1>
        <SearchForm busy={isLoading} onSearch={setParams} />

        {!params ? (
          <p className="text-center text-muted-foreground">{t.passenger.searchHint}</p>
        ) : isLoading && !data ? (
          <LoadingBlock />
        ) : error && !data ? (
          <ErrorBlock message={errorMessage(error, t)} onRetry={() => void mutate()} />
        ) : data && data.length === 0 ? (
          <EmptyBlock
            icon={<SearchX className="size-7" aria-hidden="true" />}
            title={t.passenger.noResults}
            text={t.passenger.noResultsHint}
          />
        ) : (
          data && (
            <section aria-live="polite" className="flex flex-col gap-4">
              <h2 className="text-2xl font-extrabold text-ink">{t.passenger.results(data.length)}</h2>
              <ul className="flex flex-col gap-4">
                {data.map((trip) => (
                  <li key={trip.id}>
                    <TripResultCard trip={trip} />
                  </li>
                ))}
              </ul>
            </section>
          )
        )}
      </div>
    </AppShell>
  )
}
