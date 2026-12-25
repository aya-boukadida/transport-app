'use client'

import { useState, type FormEvent } from 'react'
import { ArrowDownUp, Search } from 'lucide-react'
import { TransportIcon } from '@/components/brand/transport-icon'
import { Button } from '@/components/ui/button'
import { SelectField } from '@/components/ui/select-field'
import { TextField } from '@/components/ui/text-field'
import type { TransportType } from '@/lib/api'
import { tunisDayKey } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { STATIONS, type SearchParams } from '@/lib/passenger-api'
import { cn } from '@/lib/utils'

const TYPES: (TransportType | undefined)[] = [undefined, 'train', 'bus', 'louage']

export function SearchForm({ busy, onSearch }: { busy: boolean; onSearch: (params: SearchParams) => void }) {
  const t = useT()
  const today = tunisDayKey(new Date())
  const lastDay = tunisDayKey(Date.now() + 30 * 86_400_000)
  const [depart, setDepart] = useState<string>('Tunis')
  const [arrivee, setArrivee] = useState<string>('Sousse')
  const [date, setDate] = useState(today)
  const [type, setType] = useState<TransportType | undefined>(undefined)
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (depart === arrivee) return setError(t.passenger.sameStation)
    if (!date || date < today) return setError(t.passenger.pastDate)
    setError('')
    onSearch({ depart, arrivee, date, type })
  }

  function swap() {
    setDepart(arrivee)
    setArrivee(depart)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-[2rem] bg-yalla-tint p-5 sm:p-6" noValidate>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <SelectField label={t.passenger.from} options={STATIONS} value={depart} onChange={(e) => setDepart(e.target.value)} />
        <Button
          type="button"
          variant="white"
          size="icon"
          onClick={swap}
          aria-label={t.passenger.swap}
          className="justify-self-center"
        >
          <ArrowDownUp aria-hidden="true" />
        </Button>
        <SelectField label={t.passenger.to} options={STATIONS} value={arrivee} onChange={(e) => setArrivee(e.target.value)} />
      </div>

      <TextField
        type="date"
        label={t.passenger.date}
        value={date}
        min={today}
        max={lastDay}
        onChange={(e) => setDate(e.target.value)}
        error={error || undefined}
      />

      <div role="group" aria-label={t.transport.train + ', ' + t.transport.bus + ', ' + t.transport.louage} className="flex flex-wrap gap-2">
        {TYPES.map((value) => {
          const active = type === value
          return (
            <button
              key={value ?? 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => setType(value)}
              className={cn(
                'inline-flex h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold transition-colors',
                active ? 'border-road bg-road text-white' : 'border-road bg-white text-road hover:bg-road-tint',
              )}
            >
              {value && <TransportIcon type={value} className="size-4" />}
              {value ? t.transport[value] : t.passenger.allTypes}
            </button>
          )
        })}
      </div>

      <Button type="submit" size="lg" disabled={busy}>
        <Search aria-hidden="true" />
        {busy ? t.passenger.searching : t.passenger.search}
      </Button>
    </form>
  )
}
