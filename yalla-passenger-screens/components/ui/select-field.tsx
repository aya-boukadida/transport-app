'use client'

import { useId, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string
  options: readonly string[]
}

export function SelectField({ label, options, className, ...props }: SelectFieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          className={cn(
            'h-13 w-full appearance-none rounded-2xl border-2 border-asphalt bg-white ps-4 pe-12 text-base text-ink outline-none transition-colors hover:border-ink/40 focus-visible:border-road focus-visible:ring-4 focus-visible:ring-road/15',
            className,
          )}
          {...props}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute inset-y-0 end-4 my-auto size-5 text-road"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
