'use client';
import { ChevronRight, Lock, Plus, Receipt, Share2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ExpenseRow } from '@/components/features/ExpenseRow';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, ListSkeleton, PageHeader, SectionHeader, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { firstName, inr } from '@/lib/format';
import type { ExpenseListItem, GroupDetail } from '@/lib/types';
import { useApi } from '@/lib/use-api';

export default function GroupPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const group = useApi<GroupDetail>(`/groups/${groupId}`);
  const [expenses, setExpenses] = useState<ExpenseListItem[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadPage = useCallback(async (after: string | null) => {
    setLoadingMore(true);
    try {
      const r = await api.get<{ items: ExpenseListItem[]; nextCursor: string | null }>(`/groups/${groupId}/expenses?limit=20${after ? `&cursor=${after}` : ''}`);
      setExpenses((prev) => (after ? [...(prev ?? []), ...r.items] : r.items));
      setCursor(r.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }, [groupId]);
  useEffect(() => {
    void loadPage(null).catch(() => setExpenses([]));
  }, [loadPage]);

  if (group.error) return <><PageHeader title="Group" back="/groups" /><Card><ErrorState error={group.error} onRetry={group.reload} /></Card></>;
  const g = group.data;
  const invited = g?.members.filter((m) => m.status === 'INVITED') ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={g?.name ?? ' '} subtitle={g ? `${g.members.length} members` : undefined} back="/groups" />
      {!g ? (
        <Skeleton className="h-40 rounded-3xl" />
      ) : (
        <>
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Total recorded</p>
                <p className="text-2xl font-bold tracking-tight tabular-nums">{inr(g.totalRecorded)}</p>
                <p className="text-xs text-slate-500">{g.expenseCount} expense{g.expenseCount === 1 ? '' : 's'}</p>
              </div>
              {g.isCreator && (
                <Link href={`/groups/${g.id}/invite`} className="flex h-9 items-center gap-1.5 rounded-full bg-brand-50 px-3.5 text-sm font-semibold text-brand-700">
                  <Share2 className="size-4" /> Invite
                </Link>
              )}
            </div>
            <ul className="no-scrollbar -mx-1 mt-5 flex gap-4 overflow-x-auto px-1" aria-label="Members">
              {g.members.map((m) => (
                <li key={m.id} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
                  <Avatar id={m.id} name={m.name} />
                  <span className="w-full truncate text-center text-xs text-slate-700">{m.isMe ? 'You' : firstName(m.name)}</span>
                  {m.status === 'INVITED' && <span className="text-[10px] text-slate-500">invited</span>}
                </li>
              ))}
            </ul>
            {invited.length > 0 && g.isCreator && (
              <p className="mt-3 text-xs text-slate-500">{invited.length} friend{invited.length > 1 ? 's haven\'t' : " hasn't"} joined yet. They'll see their share once they verify their number.</p>
            )}
          </Card>

          <Link href={`/groups/${g.id}/balance`} className="block">
            <Card className="flex items-center gap-3 p-4 hover:shadow-md">
              <div className="flex-1">
                <p className="text-sm font-semibold text-slate-900">My balance in this group</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {g.myBalance.youOwe.paise > 0 && <Badge tone="warm">You owe {inr(g.myBalance.youOwe)}</Badge>}
                  {g.myBalance.owedToYou.paise > 0 && <Badge tone="green">Owed to you {inr(g.myBalance.owedToYou)}</Badge>}
                  {g.myBalance.youOwe.paise === 0 && g.myBalance.owedToYou.paise === 0 && <Badge>All settled</Badge>}
                </div>
              </div>
              <ChevronRight className="size-4 text-slate-300" />
            </Card>
          </Link>
          <p className="-mt-3 flex items-center gap-1.5 px-1 text-xs text-slate-500"><Lock className="size-3.5" /> Only you can see your balance with each person.</p>
        </>
      )}

      <section>
        <SectionHeader
          title="Shared expenses"
          action={<Link href={`/groups/${groupId}/expenses/new`} className="flex h-9 items-center gap-1.5 rounded-full bg-brand-50 px-3.5 text-sm font-semibold text-brand-700"><Plus className="size-4" /> Add</Link>}
        />
        <Card className="px-4">
          {expenses === null ? (
            <div className="py-3"><ListSkeleton rows={3} /></div>
          ) : expenses.length === 0 ? (
            <EmptyState icon={<Receipt className="size-6" />} title="No expenses yet" description="Add the first shared cost and Evenly will work out everyone's share." action={<Link href={`/groups/${groupId}/expenses/new`} className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">Add first expense</Link>} />
          ) : (
            <>
              <div className="divide-y divide-slate-100">{expenses.map((e) => <ExpenseRow key={e.id} e={e} />)}</div>
              {cursor && (
                <div className="py-3"><Button variant="ghost" block disabled={loadingMore} onClick={() => loadPage(cursor)}>{loadingMore ? 'Loading…' : 'Load older expenses'}</Button></div>
              )}
            </>
          )}
        </Card>
      </section>
    </div>
  );
}
