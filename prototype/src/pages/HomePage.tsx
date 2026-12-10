import { ArrowDownLeft, ArrowUpRight, ChevronRight, Plus, Receipt, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExpenseRow } from '../components/features/ExpenseRow';
import { GroupCard } from '../components/features/GroupCard';
import { NewGroupSheet } from '../components/features/NewGroupSheet';
import { ConfirmPaymentCard } from '../components/features/PendingSettlementCard';
import { Logo } from '../components/layout/Logo';
import { Avatar, Button, Card, EmptyState, ListSkeleton, SectionHeader, Skeleton } from '../components/ui';
import { firstName } from '../lib/format';
import { useSimulatedLoading } from '../lib/useSimulatedLoading';
import { useStore } from '../store/AppStore';
import { useBalances, useMoney, usePendingSettlements } from '../store/selectors';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function HomePage() {
  const { profile, groups, expenses, currentUserId, memberById } = useStore();
  const { youOwe, owedToYou, people } = useBalances();
  const { toConfirm, awaiting } = usePendingSettlements();
  const money = useMoney();
  const navigate = useNavigate();
  const loading = useSimulatedLoading();
  const [newGroupOpen, setNewGroupOpen] = useState(false);

  // Most recently active groups first.
  const lastActivity = (gid: string) => expenses.find((e) => e.groupId === gid)?.createdAt ?? groups.find((g) => g.id === gid)!.createdAt;
  const recentGroups = [...groups].sort((a, b) => lastActivity(b.id).localeCompare(lastActivity(a.id))).slice(0, 3);
  const recentExpenses = [...expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
  const me = memberById(currentUserId);

  return (
    <div className="space-y-7">
      <header className="flex items-center justify-between pt-5 md:pt-8">
        <div className="flex items-center gap-3">
          <Link to="/profile" aria-label="Profile">
            <Avatar member={me} />
          </Link>
          <div>
            <p className="text-sm text-slate-500">{greeting()},</p>
            <h1 className="text-xl font-bold tracking-tight">{firstName(profile.name)} 👋</h1>
          </div>
        </div>
        <Logo className="md:hidden [&>span:last-child]:hidden" />
      </header>

      {/* Overview */}
      <section aria-label="Your balance overview">
        {loading ? (
          <Skeleton className="h-44 rounded-3xl" />
        ) : (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white shadow-float">
            <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-16 -left-6 size-40 rounded-full bg-white/5" />
            <p className="text-sm text-brand-100">Overall, you're</p>
            <p className="mt-0.5 text-3xl font-bold tracking-tight tabular-nums">
              {owedToYou - youOwe === 0 ? 'all settled' : `${owedToYou - youOwe > 0 ? 'owed' : 'owing'} ${money(owedToYou - youOwe)}`}
            </p>
            <div className="relative mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <p className="flex items-center gap-1 text-xs text-brand-100">
                  <ArrowDownLeft className="size-3.5" /> You'll get back
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{money(owedToYou)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <p className="flex items-center gap-1 text-xs text-brand-100">
                  <ArrowUpRight className="size-3.5" /> You owe
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{money(youOwe)}</p>
              </div>
            </div>
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Button size="lg" icon={<Plus className="size-5" />} onClick={() => navigate('/add')}>
            Add expense
          </Button>
          <Button size="lg" variant="outline" icon={<Users className="size-5" />} onClick={() => setNewGroupOpen(true)}>
            New group
          </Button>
        </div>
      </section>

      {/* Pending settlements */}
      {!loading && (toConfirm.length > 0 || awaiting.length > 0 || people.length > 0) && (
        <section>
          <SectionHeader title="Pending settlements" action={<SeeAll to="/balances" label="Balances" />} />
          <div className="space-y-3">
            {toConfirm.map((s) => (
              <ConfirmPaymentCard key={s.id} settlement={s} />
            ))}
            <Link to="/balances" className="block">
              <Card className="flex items-center gap-3 p-4 hover:shadow-md">
                <div className="flex -space-x-2">
                  {people.slice(0, 3).map((p) => (
                    <Avatar key={p.personId} member={memberById(p.personId)} size="sm" className="ring-2 ring-white" />
                  ))}
                </div>
                <p className="flex-1 text-sm text-slate-600">
                  {people.length === 0 ? (
                    'Everyone is settled up 🎉'
                  ) : (
                    <>
                      Open balances with <span className="font-semibold text-slate-900">{people.length} {people.length === 1 ? 'person' : 'people'}</span>
                      {awaiting.length > 0 && <> · {awaiting.length} awaiting confirmation</>}
                    </>
                  )}
                </p>
                <ChevronRight className="size-4 text-slate-300" />
              </Card>
            </Link>
          </div>
        </section>
      )}

      {/* Recent groups */}
      <section>
        <SectionHeader title="Recently active groups" action={<SeeAll to="/groups" />} />
        {loading ? (
          <ListSkeleton rows={3} />
        ) : recentGroups.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Users className="size-6" />}
              title="No groups yet"
              description="Create a group for a trip, your flat or Friday dinners."
              action={<Button onClick={() => setNewGroupOpen(true)}>Create a group</Button>}
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {recentGroups.map((g) => (
              <GroupCard key={g.id} group={g} compact />
            ))}
          </div>
        )}
      </section>

      {/* Recent expenses */}
      <section>
        <SectionHeader title="Recent expenses" action={<SeeAll to="/activity" />} />
        <Card className="px-4">
          {loading ? (
            <div className="py-2">
              <ListSkeleton rows={2} />
            </div>
          ) : recentExpenses.length === 0 ? (
            <EmptyState icon={<Receipt className="size-6" />} title="No expenses yet" description="Shared costs you add will show up here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {recentExpenses.map((e) => (
                <ExpenseRow key={e.id} expense={e} showGroup />
              ))}
            </div>
          )}
        </Card>
      </section>

      <NewGroupSheet open={newGroupOpen} onClose={() => setNewGroupOpen(false)} />
    </div>
  );
}

function SeeAll({ to, label = 'See all' }: { to: string; label?: string }) {
  return (
    <Link to={to} className="flex items-center gap-0.5 text-sm font-medium text-brand-700 hover:text-brand-800">
      {label} <ChevronRight className="size-4" />
    </Link>
  );
}
