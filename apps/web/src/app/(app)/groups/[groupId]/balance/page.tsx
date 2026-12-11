'use client';
import { MoneyError, parseAmount, toDecimalString, type Paise } from '@evenly/core';
import { CircleCheck, Copy, ExternalLink, Info, Lock, PartyPopper } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Avatar, Button, Card, EmptyState, ErrorState, FormError, PageHeader, SectionHeader, Sheet, Skeleton, StatusChip, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { cn, dayLabel, firstName, inr } from '@/lib/format';
import type { GroupDetail, MyBalance } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type OweGroup = MyBalance['iOwe'][number];

/** Pay externally, then report. Reporting never changes the balance; only the payer's confirmation does. */
function PaySheet({ groupId, g, onClose, onReported }: { groupId: string; g: OweGroup; onClose: () => void; onReported: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<'pay' | 'confirm'>('pay');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = firstName(g.counterparty.name);
  const pending = g.items.filter((i) => i.status === 'PENDING');
  const full = g.pendingTotal.paise;
  // Part payments: null means "pay everything pending".
  const [custom, setCustom] = useState<string | null>(null);
  let amount: Paise = full;
  let amountError: string | null = null;
  if (custom !== null) {
    try {
      amount = parseAmount(custom);
      if (amount === 0) amountError = 'Enter an amount greater than zero.';
      else if (amount > full) amountError = `You only owe ${inr(g.pendingTotal)}. Enter that or less.`;
    } catch (e) {
      amountError = custom.trim() === '' ? 'Enter the amount you paid.' : e instanceof MoneyError ? e.message : 'Enter a valid amount.';
    }
  }
  const valid = amountError === null;
  const isPart = valid && amount < full;
  const shown = valid ? amount : 0;
  // The UPI link carries the amount; keep it in step with what they're paying.
  const upiLink = g.upiLink && valid ? g.upiLink.replace(/([?&]am=)[^&]*/, `$1${toDecimalString(amount)}`) : null;

  const report = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/groups/${groupId}/payment-reports`, { creditorMemberId: g.counterparty.memberId, ...(isPart ? { amount: toDecimalString(amount) } : {}) });
      toast(`${name} will be asked to confirm`);
      onReported();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={step === 'pay' ? `Pay ${name}` : 'Did the payment go through?'}
      footer={
        step === 'pay' ? (
          <Button block size="lg" onClick={() => setStep('confirm')} disabled={!valid}>I have paid {valid ? inr(shown) : ''}</Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" onClick={() => setStep('pay')} disabled={busy}>Not yet</Button>
            <Button size="lg" onClick={report} disabled={busy}>{busy ? 'Sending…' : 'Yes, I paid'}</Button>
          </div>
        )
      }
    >
      <div className="flex flex-col items-center py-3 text-center">
        <Avatar id={g.counterparty.memberId} name={g.counterparty.name} size="lg" />
        <p className="mt-3 text-sm text-slate-500">You&apos;re paying {g.counterparty.name}</p>
        {step === 'pay' && custom !== null ? (
          <div className="mt-2 w-full max-w-56">
            <label htmlFor="pay-amount" className="sr-only">Amount you&apos;re paying</label>
            <div className="flex items-center rounded-2xl border border-slate-300 px-3 focus-within:border-brand-500">
              <span className="text-2xl font-bold text-slate-400">₹</span>
              <input
                id="pay-amount"
                inputMode="decimal"
                autoFocus
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                aria-invalid={!valid}
                aria-describedby="pay-amount-help"
                className="h-12 w-full bg-transparent pl-1 text-2xl font-bold tabular-nums outline-none"
              />
            </div>
            <p id="pay-amount-help" className={cn('mt-1.5 text-xs', valid ? 'text-slate-500' : 'text-owe-700')}>
              {valid ? `of ${inr(g.pendingTotal)} you owe` : amountError}
            </p>
            <button type="button" onClick={() => setCustom(null)} className="mt-1 text-sm font-medium text-brand-700">Pay the full {inr(g.pendingTotal)}</button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{inr(shown)}</p>
            {isPart && <p className="mt-1 text-xs text-slate-500">of {inr(g.pendingTotal)} you owe</p>}
            {step === 'pay' && (
              <button type="button" onClick={() => setCustom(toDecimalString(full))} className="mt-2 text-sm font-medium text-brand-700">Pay a different amount</button>
            )}
          </>
        )}
      </div>
      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">{isPart ? 'Goes towards your oldest expenses first' : 'For'}</p>
        <ul className="space-y-1.5">
          {pending.map((i) => (
            <li key={i.shareId} className="flex justify-between gap-3 text-sm">
              <span className="truncate text-slate-700">{i.title}</span>
              <span className="font-medium tabular-nums">{inr(i.outstanding)}</span>
            </li>
          ))}
        </ul>
      </div>
      {step === 'pay' ? (
        <div className="mt-4 space-y-3">
          {g.upiLink ? (
            <>
              <a
                href={upiLink ?? undefined}
                aria-disabled={!upiLink}
                onClick={(e) => { if (!upiLink) e.preventDefault(); }} className={cn('flex h-12 items-center justify-center gap-2 rounded-full border border-brand-500 bg-brand-50 font-semibold text-brand-800', !upiLink && 'pointer-events-none opacity-50')}
              >
                <ExternalLink className="size-4" /> Open UPI app
              </a>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(g.counterparty.upiId!).then(() => toast('UPI ID copied')).catch(() => undefined)}
                className="flex w-full items-center justify-center gap-1.5 text-sm text-slate-600"
              >
                <Copy className="size-4" /> {g.counterparty.upiId}
              </button>
            </>
          ) : (
            <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
              {name} hasn&apos;t added a UPI ID yet. Pay them the usual way (UPI, cash or bank transfer), then come back and tap &ldquo;I have paid&rdquo;.
            </p>
          )}
          <p className="flex gap-2 text-xs leading-relaxed text-slate-500">
            <Info className="mt-px size-4 shrink-0" />
            Evenly doesn&apos;t move money and can&apos;t see your payment app. After paying, tell us here so {name} can confirm it.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-600">
          We&apos;ll ask {name} to confirm they received {inr(shown)}. It stays in your balance as <strong>awaiting confirmation</strong> until they do, and reminders pause meanwhile.
          {isPart && <> The remaining {inr(full - amount)} stays owed, and you can pay it later.</>}
        </p>
      )}
      <div className="mt-3"><FormError message={error} /></div>
    </Sheet>
  );
}

function BalancePage() {
  const { groupId } = useParams<{ groupId: string }>();
  const welcome = useSearchParams().get('welcome') === '1';
  const bal = useApi<MyBalance>(`/groups/${groupId}/my-balance`);
  const group = useApi<GroupDetail>(`/groups/${groupId}`);
  const [paying, setPaying] = useState<OweGroup | null>(null);

  if (bal.error) return <><PageHeader title="My balance" back={`/groups/${groupId}`} /><Card><ErrorState error={bal.error} onRetry={bal.reload} /></Card></>;
  const b = bal.data;

  return (
    <div className="space-y-6">
      <PageHeader title="My balance" subtitle={group.data?.name} back={`/groups/${groupId}`} />
      {welcome && (
        <Card className="flex items-start gap-3 bg-brand-50 p-4 ring-0">
          <CircleCheck className="mt-0.5 size-5 text-brand-600" />
          <p className="text-sm text-brand-900">You&apos;ve joined <strong>{group.data?.name ?? 'the group'}</strong>. Here&apos;s your own balance. Nobody else can see it.</p>
        </Card>
      )}
      {!b ? <Skeleton className="h-28 rounded-3xl" /> : (
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <p className="text-xs text-slate-500">You owe</p>
            <p className={cn('mt-1 text-xl font-bold tabular-nums', b.totals.youOwe.paise ? 'text-owe-700' : 'text-slate-400')}>{inr(b.totals.youOwe)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Owed to you</p>
            <p className={cn('mt-1 text-xl font-bold tabular-nums', b.totals.owedToYou.paise ? 'text-brand-700' : 'text-slate-400')}>{inr(b.totals.owedToYou)}</p>
          </Card>
        </div>
      )}

      {b && (
        <>
          <section>
            <SectionHeader title="You owe" />
            {b.iOwe.length === 0 ? (
              <Card><EmptyState icon={<PartyPopper className="size-6" />} title="You don't owe anyone here" description="Nice, you're all caught up." /></Card>
            ) : (
              <div className="space-y-3">
                {b.iOwe.map((g) => (
                  <Card key={g.counterparty.memberId} className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar id={g.counterparty.memberId} name={g.counterparty.name} />
                      <div className="flex-1">
                        <p className="font-semibold">{g.counterparty.name}</p>
                        <p className="text-xs text-slate-500">{g.items.length} expense{g.items.length > 1 ? 's' : ''}</p>
                      </div>
                      <p className="text-lg font-bold tabular-nums text-owe-700">{inr(g.total)}</p>
                    </div>
                    <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      {g.items.map((i) => (
                        <li key={i.shareId} className="flex items-center justify-between gap-2 text-sm">
                          <Link href={`/expenses/${i.expenseId}`} className="min-w-0 flex-1 truncate text-slate-700 underline-offset-2 hover:underline">{i.title} <span className="text-xs text-slate-400">· {dayLabel(i.expenseDate)}</span></Link>
                          <StatusChip status={i.status} />
                          <span className="w-20 text-right font-medium tabular-nums">{inr(i.outstanding)}</span>
                        </li>
                      ))}
                    </ul>
                    {g.pendingTotal.paise > 0 ? (
                      <Button block className="mt-4" onClick={() => setPaying(g)}>Pay {firstName(g.counterparty.name)} {inr(g.pendingTotal)}</Button>
                    ) : (
                      <p className="mt-4 rounded-2xl bg-sky-50 px-3 py-2 text-center text-sm text-sky-800">Waiting for {firstName(g.counterparty.name)} to confirm your payment</p>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionHeader title="Owed to you" action={<Link href="/confirmations" className="text-sm font-medium text-brand-700">Confirmations</Link>} />
            {b.owedToMe.length === 0 ? (
              <Card><p className="p-5 text-center text-sm text-slate-500">Nobody owes you anything in this group.</p></Card>
            ) : (
              <Card className="divide-y divide-slate-100 px-4">
                {b.owedToMe.map((g) => (
                  <div key={g.counterparty.memberId} className="py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar id={g.counterparty.memberId} name={g.counterparty.name} size="sm" />
                      <p className="flex-1 font-medium">{g.counterparty.name}{!g.counterparty.joined && <span className="ml-1 text-xs font-normal text-slate-500">(not joined yet)</span>}</p>
                      <p className="font-semibold tabular-nums text-brand-700">{inr(g.total)}</p>
                    </div>
                    {g.reportedTotal.paise > 0 && (
                      <Link href="/confirmations" className="mt-2 flex items-center gap-2 pl-11 text-sm text-sky-800">
                        <StatusChip status="REPORTED" label={`${inr(g.reportedTotal)} reported paid`} /> Review
                      </Link>
                    )}
                  </div>
                ))}
              </Card>
            )}
            <p className="mt-2 flex items-center gap-1.5 px-1 text-xs text-slate-500"><Lock className="size-3.5" /> Evenly reminds people privately on day 3, 5 and 7. You never have to chase.</p>
          </section>
        </>
      )}
      {paying && <PaySheet groupId={groupId} g={paying} onClose={() => setPaying(null)} onReported={() => { setPaying(null); void bal.reload(); }} />}
    </div>
  );
}

export default function Page() {
  return <Suspense><BalancePage /></Suspense>;
}
