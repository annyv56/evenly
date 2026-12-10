import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

type Tone = 'neutral' | 'green' | 'warm' | 'info';
const tones: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-600',
  green: 'bg-brand-50 text-brand-700',
  warm: 'bg-owe-50 text-owe-700',
  info: 'bg-sky-50 text-sky-700',
};

export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
