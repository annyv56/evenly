'use client';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, CircleCheckBig, Plus, Receipt, UserPen, Users } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';
import { ExpenseRow } from '@/components/features/ExpenseRow';
import { GroupCard } from '@/components/features/GroupCard';
import { Card, EmptyState, ErrorState, ListSkeleton, SectionHeader, Skeleton } from '@/components/ui';
import type { Money } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { firstName, inr } from '@/lib/format';
import type { ExpenseListItem, GroupSummary } from '@/lib/types';
import { useApi } from '@/lib/use-api';

interface Summary {
  youOwe: Money;
  owedToYou: Money;
  net: Money;
  awaitingMyConfirmation: number;
  awaitingOthers: number;
}

export default function HomePage() {
  const { user } = useAuth();
  const summary = useApi<Summary>('/users/me/summary');
  const groups = useApi<{ items: GroupSummary[] }>('/groups');
  const recent = useApi<{ items: ExpenseListItem[] }>('/users/me/recent-expenses');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const s = summary.data;

  return (
    <div className="space-y-7">
      <header className="flex items-center justify-between pt-5 md:pt-8">
        <div>
          <p className="text-sm text-slate-500">{greeting},</p>
          <h1 className="text-xl font-bold tracking-tight">{user?.name ? firstName(user.name) : 'there'}</h1>
        </div>
        <Logo compact className="md:hidden" />
      </header>

      {!user?.profileComplete && (
        <Link href="/profile" className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm shadow-card">
          <UserPen className="size-5 text-brand-600" />
          <span className="flex-1 text-slate-700">Add your name and UPI ID so friends can recognise and pay you.</span>
          <ChevronRight className="size-4 text-slate-300" />
        </Link>
      )}

      <section aria-label="Your balance overview">
        {summary.loading && !s ? (
          <Skeleton className="h-44 rounded-3xl" />
        ) : summary.error ? (
          <Card><ErrorState error={summary.error} onRetry={summary.reload} /></Card>
        ) : s ? (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white shadow-float">
            <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/10" />
            <p className="text-sm text-brand-100">Across all your groups</p>
            <p className="mt-0.5 text-3xl font-bold tracking-tight tabular-nums">
              {s.net.paise === 0 ? "You're all settled" : s.net.paise > 0 ? `You're owed ${inr(s.net)}` : `You owe ${inr(s.net)}`}
            </p>
            <div className="relative mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="flex items-center gap-1 text-xs text-brand-100"><ArrowDownLeft className="size-3.5" /> Owed to you</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{inr(s.owedToYou)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="flex items-center gap-1 text-xs text-brand-100"><ArrowUpRight className="size-3.5" /> You owe</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{inr(s.youOwe)}</p>
              </div>
            </div>
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Link href="/add" className="flex h-13 items-center justify-center gap-2 rounded-full bg-brand-600 font-semibold text-white"><Plus className="size-5" /> Add expense</Link>
          <Link href="/groups/new" className="flex h-13 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white font-semibold text-slate-700"><Users className="size-5" /> New group</Link>
        </div>
      </section>

      {s && s.awaitingMyConfirmation > 0 && (
        <Link href="/confirmations" className="block">
          <Card className="flex items-center gap-3 p-4 hover:shadow-md">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-sky-50 text-sky-700"><CircleCheckBig className="size-5" /></span>
            <p className="flex-1 text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{s.awaitingMyConfirmation} payment{s.awaitingMyConfirmation > 1 ? 's' : ''}</span> waiting for you to confirm
            </p>
            <ChevronRight className="size-4 text-slate-300" />
          </Card>
        </Link>
      )}

      <section>
        <SectionHeader title="My groups" action={<Link href="/groups" className="flex items-center text-sm font-medium text-brand-700">See all <ChevronRight className="size-4" /></Link>} />
        {groups.loading && !groups.data ? (
          <ListSkeleton rows={2} />
        ) : groups.error ? (
          <Card><ErrorState error={groups.error} onRetry={groups.reload} /></Card>
        ) : groups.data!.items.length === 0 ? (
          <Card>
            <EmptyState icon={<Users className="size-6" />} title="No groups yet" description="Create a group for your next dinner, trip or movie night." action={<Link href="/groups/new" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">Create a group</Link>} />
          </Card>
        ) : (
          <div className="space-y-3">{groups.data!.items.slice(0, 3).map((g) => <GroupCard key={g.id} group={g} />)}</div>
        )}
      </section>

      <section>
        <SectionHeader title="Recent expenses" />
        <Card className="px-4">
          {recent.loading && !recent.data ? (
            <div className="py-3"><ListSkeleton rows={2} /></div>
          ) : recent.error ? (
            <ErrorState error={recent.error} onRetry={recent.reload} />
          ) : recent.data!.items.length === 0 ? (
            <EmptyState icon={<Receipt className="size-6" />} title="No expenses yet" description="Shared costs in your groups will show up here." />
          ) : (
            <div className="divide-y divide-slate-100">{recent.data!.items.map((e) => <ExpenseRow key={e.id} e={e} showGroup />)}</div>
          )}
        </Card>
      </section>
    </div>
  );
}
