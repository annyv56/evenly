'use client';
import { useState } from 'react';
import { api, ApiError, type Money } from '@/lib/api';
import { dayLabel, firstName, inr } from '@/lib/format';
import { Button, Card, FormError, useToast } from '@/components/ui';

export interface AwaitingReport {
  reportId: string;
  from: string;
  amount: Money;
  reportedAt: string;
  expense: { id: string; title: string; date: string };
  group: { id: string; name: string };
}

/** Payer's view of a reported payment. Only the payer can confirm; nothing settles until they do. */
export function ConfirmPaymentCard({ r, onDone }: { r: AwaitingReport; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<'confirm' | 'reject' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (kind: 'confirm' | 'reject') => {
    setBusy(kind);
    setError(null);
    try {
      await api.post(`/payment-reports/${r.reportId}/${kind}`);
      toast(kind === 'confirm' ? 'Payment confirmed' : `We'll let ${firstName(r.from)} know privately`);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
      setBusy(null);
    }
  };

  return (
    <Card className="p-4">
      <p className="text-sm text-slate-700">
        <span className="font-semibold text-slate-900">{r.from}</span> says they paid you{' '}
        <span className="font-semibold tabular-nums text-slate-900">{inr(r.amount)}</span>
      </p>
      <p className="mt-0.5 text-xs text-slate-500">
        “{r.expense.title}” · {r.group.name} · reported {dayLabel(r.reportedAt).toLowerCase()}
      </p>
      <p className="mt-2 text-xs text-slate-500">Check your bank or UPI app first. Confirming marks this amount as settled.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" disabled={!!busy} onClick={() => act('reject')}>
          {busy === 'reject' ? 'Saving…' : 'Not received'}
        </Button>
        <Button size="sm" disabled={!!busy} onClick={() => act('confirm')}>
          {busy === 'confirm' ? 'Confirming…' : 'Confirm received'}
        </Button>
      </div>
      <div className="mt-2"><FormError message={error} /></div>
    </Card>
  );
}
