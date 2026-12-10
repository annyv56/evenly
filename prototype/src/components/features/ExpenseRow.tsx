import { Receipt, StickyNote } from 'lucide-react';
import type { Expense } from '../../types';
import { cn, firstName, formatDayLabel } from '../../lib/format';
import { splitEqually } from '../../lib/split';
import { useStore } from '../../store/AppStore';
import { useMoney } from '../../store/selectors';

/** One expense in a feed. Shows who paid, who was involved, and what it means for you. */
export function ExpenseRow({ expense, showGroup, detailed }: { expense: Expense; showGroup?: boolean; detailed?: boolean }) {
  const { currentUserId, memberById, groups } = useStore();
  const money = useMoney();
  const payer = expense.paidBy === currentUserId ? 'You' : firstName(memberById(expense.paidBy).name);
  const share = splitEqually(expense.amount, expense.participantIds)[currentUserId] ?? 0;
  const youPaid = expense.paidBy === currentUserId;
  const involved = expense.participantIds.includes(currentUserId);
  const impact = youPaid ? expense.amount - share : -share;
  const group = groups.find((g) => g.id === expense.groupId);

  const participants = expense.participantIds.map((id) => (id === currentUserId ? 'you' : firstName(memberById(id).name)));

  return (
    <div className="flex gap-3 py-3.5">
      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <Receipt className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="truncate font-medium text-slate-900">{expense.title}</p>
          <p className="shrink-0 font-semibold tabular-nums text-slate-900">{money(expense.amount)}</p>
        </div>
        <div className="mt-0.5 flex items-start justify-between gap-3 text-xs">
          <p className="text-slate-500">
            {payer} paid · {formatDayLabel(expense.createdAt)}
            {showGroup && group && <> · {group.name}</>}
          </p>
          {involved || youPaid ? (
            <p className={cn('shrink-0 font-medium tabular-nums', impact > 0 ? 'text-brand-700' : impact < 0 ? 'text-owe-700' : 'text-slate-400')}>
              {impact > 0 ? `you lent ${money(impact)}` : impact < 0 ? `you owe ${money(impact)}` : 'no balance'}
            </p>
          ) : (
            <p className="shrink-0 text-slate-400">not involved</p>
          )}
        </div>
        {detailed && (
          <>
            <p className="mt-1.5 text-xs text-slate-500">
              Split equally between {participants.join(', ')} · {money(Math.round(expense.amount / expense.participantIds.length))} each
            </p>
            {expense.note && (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                <StickyNote className="mt-px size-3.5 shrink-0 text-slate-400" /> {expense.note}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
