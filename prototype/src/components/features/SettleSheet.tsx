import { Info } from 'lucide-react';
import { firstName } from '../../lib/format';
import type { PersonBalance } from '../../lib/balances';
import { useStore } from '../../store/AppStore';
import { useMoney } from '../../store/selectors';
import { Avatar, Button, Sheet, useToast } from '../ui';

/**
 * Settle up with one person. If you owe, you mark it paid and they confirm.
 * If they owe you, you can record that you've received it.
 */
export function SettleSheet({ balance, onClose }: { balance: PersonBalance | null; onClose: () => void }) {
  const { memberById, groups, markAsPaid, markAsReceived } = useStore();
  const money = useMoney();
  const toast = useToast();
  if (!balance) return null;

  const person = memberById(balance.personId);
  const name = firstName(person.name);
  const youOwe = balance.net < 0;
  const parts = balance.byGroup
    .filter((g) => (youOwe ? g.net < 0 : g.net > 0))
    .map((g) => ({ groupId: g.groupId, amount: Math.abs(g.net) }));
  const total = parts.reduce((s, p) => s + p.amount, 0);

  const submit = () => {
    if (youOwe) {
      markAsPaid(balance.personId, parts);
      toast(`Sent to ${name} for confirmation`);
    } else {
      markAsReceived(balance.personId, parts);
      toast(`Marked as received from ${name}`);
    }
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Settle up"
      footer={
        <Button block size="lg" onClick={submit}>
          {youOwe ? `I've paid ${money(total)}` : `I've received ${money(total)}`}
        </Button>
      }
    >
      <div className="flex flex-col items-center py-3 text-center">
        <Avatar member={person} size="lg" />
        <p className="mt-3 text-sm text-slate-500">{youOwe ? `You're paying ${name}` : `${name} is paying you`}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{money(total)}</p>
      </div>

      <div className="mt-2 rounded-2xl bg-slate-50 p-4">
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Breakdown</p>
        <ul className="space-y-2">
          {parts.map((p) => (
            <li key={p.groupId} className="flex justify-between text-sm">
              <span className="text-slate-700">{groups.find((g) => g.id === p.groupId)?.name}</span>
              <span className="font-medium tabular-nums">{money(p.amount)}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 flex gap-2 text-xs leading-relaxed text-slate-500">
        <Info className="mt-px size-4 shrink-0 text-slate-400" />
        {youOwe
          ? `Pay ${name} however you usually do (UPI, cash, bank transfer). Evenly doesn't move money — ${name} will just confirm they've received it.`
          : `Only record this once the money has reached you. ${name} will see it marked as settled.`}
      </p>
    </Sheet>
  );
}
