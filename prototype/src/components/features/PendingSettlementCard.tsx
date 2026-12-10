import { Hourglass } from 'lucide-react';
import type { Settlement } from '../../types';
import { firstName, formatDayLabel } from '../../lib/format';
import { useStore } from '../../store/AppStore';
import { useMoney } from '../../store/selectors';
import { Avatar, Button, Card, useToast } from '../ui';

/** A payment someone says they made to you, waiting for you to confirm. */
export function ConfirmPaymentCard({ settlement }: { settlement: Settlement }) {
  const { memberById, groups, confirmSettlement, declineSettlement } = useStore();
  const money = useMoney();
  const toast = useToast();
  const from = memberById(settlement.fromId);
  const group = groups.find((g) => g.id === settlement.groupId);

  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <Avatar member={from} />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-700">
            <span className="font-semibold text-slate-900">{firstName(from.name)}</span> says they paid you{' '}
            <span className="font-semibold text-slate-900 tabular-nums">{money(settlement.amount)}</span>
          </p>
          <p className="text-xs text-slate-500">
            {group?.name} · {formatDayLabel(settlement.createdAt)}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            declineSettlement(settlement.id);
            toast(`We'll let ${firstName(from.name)} know it hasn't arrived yet`);
          }}
        >
          Not received yet
        </Button>
        <Button
          size="sm"
          onClick={() => {
            confirmSettlement(settlement.id);
            toast('Payment confirmed');
          }}
        >
          Confirm received
        </Button>
      </div>
    </Card>
  );
}

/** A payment you marked as made, waiting for the other person. */
export function AwaitingConfirmationRow({ settlement }: { settlement: Settlement }) {
  const { memberById, groups } = useStore();
  const money = useMoney();
  const to = memberById(settlement.toId);
  const group = groups.find((g) => g.id === settlement.groupId);
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600">
        <Hourglass className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-700">
          You paid <span className="font-semibold text-slate-900">{firstName(to.name)}</span>
        </p>
        <p className="text-xs text-slate-500">Waiting for them to confirm · {group?.name}</p>
      </div>
      <p className="text-sm font-semibold tabular-nums">{money(settlement.amount)}</p>
    </div>
  );
}
