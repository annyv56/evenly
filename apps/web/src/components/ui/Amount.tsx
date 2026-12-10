import type { Money } from '@/lib/api';
import { cn, inr } from '@/lib/format';

/** Signed balance from the viewer's perspective. Direction is always spelled out in words, not only colour. */
export function NetLabel({ net, align = 'right', settledText = 'Settled up' }: { net: Money; align?: 'left' | 'right'; settledText?: string }) {
  const textAlign = align === 'right' ? 'text-right' : 'text-left';
  if (net.paise === 0) return <p className={cn('text-sm font-medium text-slate-500', textAlign)}>{settledText}</p>;
  const owed = net.paise > 0;
  return (
    <div className={textAlign}>
      <p className={cn('text-xs', owed ? 'text-brand-700' : 'text-owe-700')}>{owed ? 'you get back' : 'you owe'}</p>
      <p className={cn('text-[15px] font-semibold tabular-nums', owed ? 'text-brand-700' : 'text-owe-700')}>{inr(net)}</p>
    </div>
  );
}
