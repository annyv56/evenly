import { Check, Lock, PartyPopper } from 'lucide-react';
import { useState } from 'react';
import { ConfirmPaymentCard, AwaitingConfirmationRow } from '../components/features/PendingSettlementCard';
import { SettleSheet } from '../components/features/SettleSheet';
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, SectionHeader } from '../components/ui';
import type { PersonBalance } from '../lib/balances';
import { cn, firstName } from '../lib/format';
import { useStore } from '../store/AppStore';
import { useBalances, useMoney, usePendingSettlements } from '../store/selectors';

export function BalancesPage() {
  const { memberById, groups } = useStore();
  const { people, youOwe, owedToYou } = useBalances();
  const { toConfirm, awaiting } = usePendingSettlements();
  const money = useMoney();
  const [settling, setSettling] = useState<PersonBalance | null>(null);
  const [tab, setTab] = useState<'owe' | 'owed'>(youOwe > 0 ? 'owe' : 'owed');

  const list = people.filter((p) => (tab === 'owe' ? p.net < 0 : p.net > 0));
  const awaitingFor = (personId: string) => awaiting.filter((s) => s.toId === personId).reduce((sum, s) => sum + s.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Balances" subtitle="Only you can see your balances with each person" back />

      <div className="grid grid-cols-2 gap-3">
        {([
          ['owe', 'You owe', youOwe, 'text-owe-700'],
          ['owed', "You'll get back", owedToYou, 'text-brand-700'],
        ] as const).map(([key, label, value, color]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={cn(
              'rounded-3xl bg-white p-4 text-left shadow-card ring-2 transition',
              tab === key ? (key === 'owe' ? 'ring-owe-600/40' : 'ring-brand-500/50') : 'ring-transparent',
            )}
          >
            <p className="text-xs text-slate-500">{label}</p>
            <p className={cn('mt-1 text-xl font-bold tabular-nums', color)}>{money(value)}</p>
          </button>
        ))}
      </div>

      {toConfirm.length > 0 && (
        <section>
          <SectionHeader title="Needs your confirmation" />
          <div className="space-y-3">
            {toConfirm.map((s) => <ConfirmPaymentCard key={s.id} settlement={s} />)}
          </div>
        </section>
      )}

      <section>
        <SectionHeader title={tab === 'owe' ? 'People you owe' : 'People who owe you'} />
        <Card className="px-4">
          {list.length === 0 ? (
            <EmptyState
              icon={tab === 'owe' ? <PartyPopper className="size-6" /> : <Check className="size-6" />}
              title={tab === 'owe' ? "You don't owe anyone" : 'Nobody owes you right now'}
              description={tab === 'owe' ? 'Nice — you’re all caught up.' : 'When you pay for something shared, it’ll show up here.'}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {list.map((p) => {
                const person = memberById(p.personId);
                const pending = awaitingFor(p.personId);
                const fullyPending = p.net < 0 && pending >= -p.net;
                return (
                  <li key={p.personId} className="py-4">
                    <div className="flex items-center gap-3">
                      <Avatar member={person} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900">{person.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {p.byGroup.map((g) => groups.find((x) => x.id === g.groupId)?.name).join(', ')}
                        </p>
                      </div>
                      <p className={cn('font-semibold tabular-nums', p.net < 0 ? 'text-owe-700' : 'text-brand-700')}>{money(p.net)}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-2 pl-13">
                      {fullyPending ? (
                        <Badge tone="info">Waiting for {firstName(person.name)} to confirm</Badge>
                      ) : (
                        <Button size="sm" variant={p.net < 0 ? 'primary' : 'secondary'} onClick={() => setSettling(p)}>
                          {p.net < 0 ? 'Mark as paid' : 'Mark as received'}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>

      {awaiting.length > 0 && (
        <section>
          <SectionHeader title="Awaiting confirmation" />
          <Card className="divide-y divide-slate-100 px-4">
            {awaiting.map((s) => <AwaitingConfirmationRow key={s.id} settlement={s} />)}
          </Card>
        </section>
      )}

      <p className="flex items-start justify-center gap-1.5 px-6 text-center text-xs text-slate-400">
        <Lock className="mt-px size-3.5 shrink-0" /> Evenly never moves money. Payments are confirmed by the person receiving them.
      </p>

      <SettleSheet balance={settling} onClose={() => setSettling(null)} />
    </div>
  );
}
