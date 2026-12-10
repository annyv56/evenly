'use client';
import { Ban, Pencil, StickyNote } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Avatar, Button, Card, ErrorState, FormError, PageHeader, SectionHeader, Sheet, Skeleton, StatusChip, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { dayLabel, inr } from '@/lib/format';
import type { ExpenseDetail } from '@/lib/types';
import { useApi } from '@/lib/use-api';

export default function ExpensePage() {
  const { expenseId } = useParams<{ expenseId: string }>();
  const exp = useApi<ExpenseDetail>(`/expenses/${expenseId}`);
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (exp.error) return <><PageHeader title="Expense" back="/home" /><Card><ErrorState error={exp.error} onRetry={exp.reload} /></Card></>;
  const e = exp.data;

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/expenses/${expenseId}/cancel`);
      toast('Expense cancelled');
      setConfirmCancel(false);
      void exp.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={e?.title ?? ' '}
        subtitle={e ? <Link href={`/groups/${e.group.id}`} className="hover:underline">{e.group.name}</Link> : undefined}
        back="/home"
        action={e?.canEdit ? <Link href={`/expenses/${expenseId}/edit`} aria-label="Edit expense" className="rounded-full p-2 text-slate-600 hover:bg-slate-200/60"><Pencil className="size-5" /></Link> : undefined}
      />
      {!e ? <Skeleton className="h-60 rounded-3xl" /> : (
        <>
          <Card className="p-5">
            {e.status === 'CANCELLED' && <p className="mb-3"><StatusChip status="CANCELLED" label="This expense was cancelled" /></p>}
            <p className="text-3xl font-bold tracking-tight tabular-nums">{inr(e.total)}</p>
            <p className="mt-1 text-sm text-slate-500">
              {dayLabel(e.expenseDate)} · {e.splitType === 'EQUAL' ? 'split equally' : 'custom split'} · added by {e.createdBy ?? 'a member'}
            </p>
            {e.description && <p className="mt-3 flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-sm text-slate-600"><StickyNote className="mt-0.5 size-4 shrink-0 text-slate-400" /><span className="whitespace-pre-line">{e.description}</span></p>}
          </Card>

          {e.relations.length > 0 && (
            <section>
              <SectionHeader title="Between you and others" />
              <Card className="divide-y divide-slate-100 px-4">
                {e.relations.map((r) => (
                  <div key={r.shareId} className="py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar id={r.counterparty.memberId} name={r.counterparty.name} size="sm" />
                      <p className="flex-1 text-sm">
                        {r.direction === 'I_OWE' ? <>You owe <strong>{r.counterparty.name}</strong></> : <><strong>{r.counterparty.name}</strong> owes you</>}
                      </p>
                      <p className="font-semibold tabular-nums">{inr(r.amount)}</p>
                    </div>
                    <div className="mt-2 flex items-center justify-between pl-11">
                      <StatusChip status={r.status} />
                      {r.status === 'PENDING' && r.direction === 'I_OWE' && <Link href={`/groups/${e.group.id}/balance`} className="text-sm font-semibold text-brand-700">Pay</Link>}
                      {r.status === 'REPORTED' && r.direction === 'OWED_TO_ME' && <Link href="/confirmations" className="text-sm font-semibold text-brand-700">Review</Link>}
                    </div>
                  </div>
                ))}
              </Card>
            </section>
          )}

          <section>
            <SectionHeader title="Paid by" />
            <Card className="divide-y divide-slate-100 px-4">
              {e.payers.map((p) => (
                <div key={p.memberId} className="flex items-center gap-3 py-3">
                  <Avatar id={p.memberId} name={p.name} size="sm" />
                  <span className="flex-1 text-sm">{p.isMe ? 'You' : p.name}</span>
                  <span className="font-medium tabular-nums">{inr(p.amount)}</span>
                </div>
              ))}
            </Card>
          </section>

          <section>
            <SectionHeader title={`Shared by ${e.participants.length}`} />
            <Card className="divide-y divide-slate-100 px-4">
              {e.participants.map((p) => (
                <div key={p.memberId} className="flex items-center gap-3 py-3">
                  <Avatar id={p.memberId} name={p.name} size="sm" />
                  <span className="flex-1 text-sm">{p.isMe ? 'You' : p.name}</span>
                  {p.share && <span className="font-medium tabular-nums">{inr(p.share)}</span>}
                </div>
              ))}
            </Card>
            {!e.me.involved && <p className="mt-2 px-1 text-xs text-slate-500">You weren&apos;t part of this expense, so individual amounts are hidden.</p>}
          </section>

          {e.canEdit && (
            <Button variant="ghost" block icon={<Ban className="size-4" />} onClick={() => setConfirmCancel(true)}>Cancel this expense</Button>
          )}
          <p className="text-center text-xs text-slate-400">Recorded {new Date(e.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}{e.version > 1 ? ` · edited ${e.version - 1}×` : ''}</p>
        </>
      )}
      <Sheet
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Cancel this expense?"
        footer={<div className="grid grid-cols-2 gap-2"><Button variant="outline" size="lg" onClick={() => setConfirmCancel(false)}>Keep it</Button><Button size="lg" onClick={cancel} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel expense'}</Button></div>}
      >
        <p className="text-sm text-slate-600">Nobody will owe anything for it anymore, and everyone involved will be told privately. The record stays in the history.</p>
        <div className="mt-3"><FormError message={error} /></div>
      </Sheet>
    </div>
  );
}
