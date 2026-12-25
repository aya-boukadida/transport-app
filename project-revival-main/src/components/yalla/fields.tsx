import { useId } from 'react';
import type { JSX, InputHTMLAttributes, SelectHTMLAttributes } from 'react';
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-13 w-full rounded-2xl border-2 border-asphalt bg-white px-4 text-base text-ink outline-hidden transition-colors hover:border-ink/40 focus-visible:border-road focus-visible:ring-4 focus-visible:ring-road/15";

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: string;
  options: ReadonlyArray<string>;
}

export function SelectField({ label, options, className, ...props }: SelectFieldProps): JSX.Element {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-ink">
        {label}
      </label>
      <div className="relative">
        <select id={id} className={cn(fieldClass, "appearance-none pe-12", className)} {...props}>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute inset-y-0 end-4 my-auto size-5 text-road" aria-hidden="true" />
      </div>
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
}

export function TextField({ label, error, hint, className, ...props }: TextFieldProps): JSX.Element {
  const id = useId();
  const hasError = error !== undefined && error !== "";
  const message = hasError ? error : hint;
  const hasMessage = message !== undefined && message !== "";
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={hasError ? true : undefined}
        aria-describedby={hasMessage ? `${id}-msg` : undefined}
        className={cn(fieldClass, hasError && "border-destructive", className)}
        {...props}
      />
      {hasMessage && (
        <p id={`${id}-msg`} className={cn("text-sm", hasError ? "font-bold text-destructive" : "text-muted-foreground")}>
          {message}
        </p>
      )}
    </div>
  );
}

interface ChoiceFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: string;
  choices: ReadonlyArray<{ value: string; label: string }>;
  error?: string | undefined;
}

// A select whose stored value differs from the text shown (ids, codes).
export function ChoiceField({ label, choices, error, className, ...props }: ChoiceFieldProps): JSX.Element {
  const id = useId();
  const hasError = error !== undefined && error !== "";
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? `${id}-msg` : undefined}
          className={cn(fieldClass, "appearance-none pe-12", hasError && "border-destructive", className)}
          {...props}
        >
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute inset-y-0 end-4 my-auto size-5 text-road" aria-hidden="true" />
      </div>
      {hasError && <p id={`${id}-msg`} className="text-sm font-bold text-destructive">{error}</p>}
    </div>
  );
}
