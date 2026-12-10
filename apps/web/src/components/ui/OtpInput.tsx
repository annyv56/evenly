'use client';
import { useId } from 'react';
import { cn } from '@/lib/format';

/** One field with numeric keyboard + SMS autofill (more reliable than 6 separate boxes on Android). */
export function OtpInput({ value, onChange, invalid, autoFocus }: { value: string; onChange: (v: string) => void; invalid?: boolean; autoFocus?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">6-digit code</label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        aria-invalid={invalid || undefined}
        className={cn(
          'h-14 w-full rounded-2xl border bg-white text-center text-2xl font-semibold tracking-[0.5em] focus:outline-none focus:ring-4',
          invalid ? 'border-owe-600/50 focus:ring-owe-100' : 'border-slate-200 focus:border-brand-500 focus:ring-brand-100',
        )}
      />
    </div>
  );
}
