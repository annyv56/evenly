'use client';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/format';

/** A selectable pill. Use role="radio" for single choice, "checkbox" for multi-select. */
export function Chip({
  selected,
  onClick,
  children,
  leading,
  role = 'checkbox',
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  leading?: ReactNode;
  role?: 'checkbox' | 'radio';
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'inline-flex h-10 items-center gap-2 rounded-full border pr-3.5 text-sm font-medium transition-colors',
        leading ? 'pl-1' : 'pl-3.5',
        selected ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
      )}
    >
      {leading}
      {children}
      {selected && role === 'checkbox' && <Check className="size-4 text-brand-600" strokeWidth={2.5} />}
    </button>
  );
}
