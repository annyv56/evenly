import { cn } from '../../lib/format';
import { useMoney } from '../../store/selectors';

/** Shows a signed balance from your perspective: positive = you get back, negative = you owe. */
export function BalanceLabel({ net, align = 'right', settledText = 'Settled up' }: { net: number; align?: 'left' | 'right'; settledText?: string }) {
  const money = useMoney();
  const textAlign = align === 'right' ? 'text-right' : 'text-left';
  if (net === 0) return <p className={cn('text-sm font-medium text-slate-400', textAlign)}>{settledText}</p>;
  const owed = net > 0;
  return (
    <div className={textAlign}>
      <p className={cn('text-xs', owed ? 'text-brand-700' : 'text-owe-700')}>{owed ? 'you get back' : 'you owe'}</p>
      <p className={cn('text-[15px] font-semibold tabular-nums', owed ? 'text-brand-700' : 'text-owe-700')}>{money(net)}</p>
    </div>
  );
}
