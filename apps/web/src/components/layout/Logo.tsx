import { cn } from '@/lib/format';

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="flex size-8 items-center justify-center rounded-xl bg-brand-600 text-white">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M6 9h12M6 15h12" />
        </svg>
      </span>
      {!compact && <span className="text-lg font-bold tracking-tight text-slate-900">Evenly</span>}
    </div>
  );
}
