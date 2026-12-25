'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { AppShell } from '@/components/app/app-shell'
import { LoadingBlock } from '@/components/driver/state-blocks'
import { BookingFlow } from '@/components/passenger/booking-flow'

function BookScreen() {
  const id = Number(useSearchParams().get('id'))
  return <BookingFlow tripId={Number.isInteger(id) && id > 0 ? id : null} />
}

export default function BookPage() {
  return (
    <AppShell roles={['passager', 'administrateur']}>
      <Suspense fallback={<LoadingBlock />}>
        <BookScreen />
      </Suspense>
    </AppShell>
  )
}
