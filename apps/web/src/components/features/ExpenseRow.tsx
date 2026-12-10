import { Receipt } from 'lucide-react';
import Link from 'next/link';
import type { ExpenseListItem } from '@/lib/types';
import { cn, dayLabel, firstName, inr } from '@/lib/format';

function payerText(payers: ExpenseListItem['payers']) {
  if (payers.length === 0) return '';
  const names = payers.map((p) => (p.isMe ? 'You' : firstName(p.name)));
  return names.length > 2 ? `${names[0]} +${names.length - 1} paid` : `${names.join(' & ')} paid`;
}

/** One shared expense: what it was, who paid, and what it means for you (in words, not only colour). */
export function ExpenseRow({ e, showGroup }: { e: ExpenseListItem; showGroup?: boolean }) {
  const net = e.me.net.paise;
  const cancelled = e.status === 'CANCELLED';
  return (
    <Link href={`/expenses/${e.id}`} className="flex gap-3 py-3.5">
      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <Receipt className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className={cn('truncate font-medium text-slate-900', cancelled && 'text-slate-400 line-through')}>{e.title}</p>
          <p className="shrink-0 font-semibold tabular-nums text-slate-900">{inr(e.total)}</p>
        </div>
        <div className="mt-0.5 flex items-start justify-between gap-3 text-xs">
          <p className="truncate text-slate-500">
            {payerText(e.payers)} · {dayLabel(e.expenseDate)}
            {showGroup && e.group && <> · {e.group.name}</>}
          </p>
          {cancelled ? (
            <p className="shrink-0 text-slate-500">cancelled</p>
          ) : !e.me.involved ? (
            <p className="shrink-0 text-slate-500">not involved</p>
          ) : net > 0 ? (
            <p className="shrink-0 font-medium tabular-nums text-brand-700">you lent {inr(net)}</p>
          ) : net < 0 ? (
            <p className="shrink-0 font-medium tabular-nums text-owe-700">
              {e.me.outstanding.paise === 0 ? `your share ${inr(e.me.share)} · settled` : `you owe ${inr(e.me.outstanding)}`}
            </p>
          ) : (
            <p className="shrink-0 text-slate-500">no balance</p>
          )}
        </div>
      </div>
    </Link>
  );
}
