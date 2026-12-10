import { ArrowRight, Lock, Plus, Receipt } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { CategoryIcon } from '../components/features/CategoryIcon';
import { ExpenseRow } from '../components/features/ExpenseRow';
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, SectionHeader } from '../components/ui';
import { cn, firstName, formatDayLabel } from '../lib/format';
import { useStore } from '../store/AppStore';
import { useGroupSummary, useMoney } from '../store/selectors';
import { NotFoundPage } from './NotFoundPage';

export function GroupDetailPage() {
  const { groupId = '' } = useParams();
  const { groups, memberById, currentUserId } = useStore();
  const group = groups.find((g) => g.id === groupId);
  const summary = useGroupSummary(groupId);
  const money = useMoney();
  const navigate = useNavigate();

  if (!group) return <NotFoundPage />;

  const members = group.memberIds.map(memberById);
  const yourDebts = summary.debts.filter((d) => d.fromId === currentUserId || d.toId === currentUserId);
  const name = (id: string) => (id === currentUserId ? 'You' : firstName(memberById(id).name));

  // Feed: expenses and confirmed/pending payments, newest first.
  const feed = [
    ...summary.expenses.map((e) => ({ kind: 'expense' as const, at: e.createdAt, expense: e })),
    ...summary.settlements
      .filter((s) => s.fromId === currentUserId || s.toId === currentUserId)
      .map((s) => ({ kind: 'settlement' as const, at: s.createdAt, settlement: s })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="space-y-6">
      <PageHeader title={group.name} subtitle={`${group.category} · ${members.length} members`} back="/groups" />

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <CategoryIcon category={group.category} size="lg" />
          <div className="flex-1">
            <p className="text-xs text-slate-500">Total group spend</p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">{money(summary.total)}</p>
          </div>
          <Badge tone={summary.yourNet > 0 ? 'green' : summary.yourNet < 0 ? 'warm' : 'neutral'}>
            {summary.yourNet > 0 ? `You get ${money(summary.yourNet)}` : summary.yourNet < 0 ? `You owe ${money(summary.yourNet)}` : 'All settled'}
          </Badge>
        </div>
        <div className="no-scrollbar mt-5 -mx-1 flex gap-4 overflow-x-auto px-1">
          {members.map((m) => (
            <div key={m.id} className="flex w-14 shrink-0 flex-col items-center gap-1.5">
              <Avatar member={m} />
              <span className="w-full truncate text-center text-xs text-slate-600">{m.id === currentUserId ? 'You' : firstName(m.name)}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Who owes whom — only what concerns you */}
      <section>
        <SectionHeader title="Your balances here" />
        <Card className="p-4">
          {yourDebts.length === 0 ? (
            <p className="py-2 text-center text-sm text-slate-500">You're all square in this group ✨</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {yourDebts.map((d) => {
                const youOwe = d.fromId === currentUserId;
                return (
                  <li key={`${d.fromId}-${d.toId}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <Avatar member={memberById(d.fromId)} size="sm" />
                    <ArrowRight className="size-4 text-slate-300" />
                    <Avatar member={memberById(d.toId)} size="sm" />
                    <p className="flex-1 text-sm text-slate-700">
                      <span className="font-medium text-slate-900">{name(d.fromId)}</span> {youOwe ? 'owe' : 'owes'}{' '}
                      <span className="font-medium text-slate-900">{youOwe ? firstName(memberById(d.toId).name) : 'you'}</span>
                    </p>
                    <p className={cn('font-semibold tabular-nums', youOwe ? 'text-owe-700' : 'text-brand-700')}>{money(d.amount)}</p>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <Lock className="size-3.5" /> Balances between other members are only visible to them.
          </p>
        </Card>
      </section>

      <section>
        <SectionHeader
          title="Activity"
          action={
            <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => navigate(`/add?group=${group.id}`)}>
              Add expense
            </Button>
          }
        />
        <Card className="px-4">
          {feed.length === 0 ? (
            <EmptyState
              icon={<Receipt className="size-6" />}
              title="No expenses yet"
              description="Add the first shared cost and Evenly will work out everyone's share."
              action={<Button onClick={() => navigate(`/add?group=${group.id}`)}>Add first expense</Button>}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {feed.map((item) =>
                item.kind === 'expense' ? (
                  <ExpenseRow key={item.expense.id} expense={item.expense} detailed />
                ) : (
                  <div key={item.settlement.id} className="flex items-center gap-3 py-3.5">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                      <ArrowRight className="size-[18px]" />
                    </span>
                    <div className="flex-1">
                      <p className="text-sm text-slate-700">
                        <span className="font-medium text-slate-900">{name(item.settlement.fromId)}</span> paid{' '}
                        <span className="font-medium text-slate-900">{item.settlement.toId === currentUserId ? 'you' : name(item.settlement.toId)}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.settlement.status === 'pending' ? 'Awaiting confirmation' : 'Confirmed'} · {formatDayLabel(item.settlement.createdAt)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums">{money(item.settlement.amount)}</p>
                  </div>
                ),
              )}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
