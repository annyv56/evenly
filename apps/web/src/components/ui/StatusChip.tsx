import { CircleCheck, CircleDashed, Hourglass, Ban } from 'lucide-react';
import type { ShareStatus } from '@/lib/types';
import { cn } from '@/lib/format';

const config: Record<ShareStatus, { label: string; icon: typeof Hourglass; className: string }> = {
  PENDING: { label: 'Pending', icon: CircleDashed, className: 'bg-owe-50 text-owe-700' },
  REPORTED: { label: 'Awaiting confirmation', icon: Hourglass, className: 'bg-sky-50 text-sky-700' },
  SETTLED: { label: 'Settled', icon: CircleCheck, className: 'bg-brand-50 text-brand-700' },
  CANCELLED: { label: 'Cancelled', icon: Ban, className: 'bg-slate-100 text-slate-600' },
};

/** Payment status as icon + words (never colour alone). */
export function StatusChip({ status, label }: { status: ShareStatus; label?: string }) {
  const c = config[status];
  const Icon = c.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', c.className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label ?? c.label}
    </span>
  );
}
