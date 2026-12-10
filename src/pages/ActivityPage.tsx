import { ArrowRight, ChevronRight, Inbox, Scale } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExpenseRow } from '../components/features/ExpenseRow';
import { Card, Chip, EmptyState, ListSkeleton, PageHeader } from '../components/ui';
import { firstName, formatDayLabel } from '../lib/format';
import { useSimulatedLoading } from '../lib/useSimulatedLoading';
import { useStore } from '../store/AppStore';
import { useMoney } from '../store/selectors';
import type { Expense, Settlement } from '../types';

type Item = { kind: 'expense'; at: string; expense: Expense } | { kind: 'settlement'; at: string; settlement: Settlement };
type Filter = 'all' | 'expenses' | 'payments';

export function ActivityPage() {
  const { expenses, settlements, currentUserId, memberById, groups } = useStore();
  const money = useMoney();
  const loading = useSimulatedLoading();
  const [filter, setFilter] = useState<Filter>('all');

  const items: Item[] = [
    ...(filter !== 'payments' ? expenses.map((e) => ({ kind: 'expense' as const, at: e.createdAt, expense: e })) : []),
    // Only payments you were part of — never other people's settlements.
    ...(filter !== 'expenses'
      ? settlements
          .filter((s) => s.fromId === currentUserId || s.toId === currentUserId)
          .map((s) => ({ kind: 'settlement' as const, at: s.createdAt, settlement: s }))
      : []),
  ].sort((a, b) => b.at.localeCompare(a.at));

  // Group by day label for a readable timeline.
  const byDay = new Map<string, Item[]>();
  for (const item of items) {
    const label = formatDayLabel(item.at);
    byDay.set(label, [...(byDay.get(label) ?? []), item]);
  }

  const name = (id: string) => (id === currentUserId ? 'You' : firstName(memberById(id).name));

  return (
    <div>
      <PageHeader title="Activity" subtitle="Everything across your groups" />

      <Link to="/balances" className="mb-4 block md:hidden">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Scale className="size-5" /></span>
          <div className="flex-1">
            <p className="font-medium">Balances & settlements</p>
            <p className="text-xs text-slate-500">See who you owe and settle up</p>
          </div>
          <ChevronRight className="size-4 text-slate-300" />
        </Card>
      </Link>

      <div role="radiogroup" aria-label="Filter activity" className="mb-4 flex gap-2">
        {(['all', 'expenses', 'payments'] as const).map((f) => (
          <Chip key={f} role="radio" selected={filter === f} onClick={() => setFilter(f)}>
            {f[0]!.toUpperCase() + f.slice(1)}
          </Chip>
        ))}
      </div>

      {loading ? (
        <ListSkeleton rows={5} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState icon={<Inbox className="size-6" />} title="Nothing here yet" description={filter === 'payments' ? 'Payments you make or receive will appear here.' : 'New expenses in your groups will appear here.'} />
        </Card>
      ) : (
        <div className="space-y-5">
          {[...byDay.entries()].map(([day, dayItems]) => (
            <section key={day}>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{day}</h2>
              <Card className="divide-y divide-slate-100 px-4">
                {dayItems.map((item) =>
                  item.kind === 'expense' ? (
                    <ExpenseRow key={item.expense.id} expense={item.expense} showGroup />
                  ) : (
                    <div key={item.settlement.id} className="flex items-center gap-3 py-3.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                        <ArrowRight className="size-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-700">
                          <span className="font-medium text-slate-900">{name(item.settlement.fromId)}</span> paid{' '}
                          <span className="font-medium text-slate-900">{item.settlement.toId === currentUserId ? 'you' : name(item.settlement.toId)}</span>
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {item.settlement.status === 'pending' ? 'Awaiting confirmation' : 'Confirmed'} · {groups.find((g) => g.id === item.settlement.groupId)?.name}
                        </p>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">{money(item.settlement.amount)}</p>
                    </div>
                  ),
                )}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
