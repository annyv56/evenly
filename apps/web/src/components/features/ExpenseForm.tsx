'use client';
import { useMemo, useState, type FormEvent } from 'react';
import { allocate, customSplit, equalSplit, formatINR, MoneyError, parseAmount, sum, type Paise } from '@evenly/core';
import { Avatar, Button, Card, Chip, Field, FormError, TextArea, TextInput } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { cn, firstName, todayISO } from '@/lib/format';
import type { ExpenseDetail, GroupMember, ReceiptDraft } from '@/lib/types';
import { ReceiptScanner } from './ReceiptScanner';

type SplitType = 'EQUAL' | 'CUSTOM';
type Errors = Partial<Record<'title' | 'amount' | 'date' | 'payers' | 'participants' | 'shares', string>>;

const tryParse = (s: string): Paise | null => {
  if (!s.trim()) return null;
  try {
    return parseAmount(s);
  } catch {
    return null;
  }
};
const toInput = (p: Paise) => (p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2));

interface Props {
  groupId: string;
  members: GroupMember[];
  myMemberId: string;
  existing?: ExpenseDetail;
  onSaved: (expenseId: string) => void;
}

export function ExpenseForm({ groupId, members, myMemberId, existing, onSaved }: Props) {
  const label = (id: string) => (id === myMemberId ? 'You' : firstName(members.find((m) => m.id === id)?.name ?? ''));
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState(existing?.title ?? '');
  const [amountText, setAmountText] = useState(existing ? existing.total.amount.replace(/\.00$/, '') : '');
  const [date, setDate] = useState(existing ? existing.expenseDate.slice(0, 10) : todayISO());
  const [description, setDescription] = useState(existing?.description ?? '');
  const [multiPayer, setMultiPayer] = useState((existing?.payers.length ?? 1) > 1);
  const [payer, setPayer] = useState(existing?.payers[0]?.memberId ?? myMemberId);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(existing?.payers.map((p) => [p.memberId, p.amount.amount.replace(/\.00$/, '')]) ?? []),
  );
  const [splitType, setSplitType] = useState<SplitType>(existing?.splitType ?? 'EQUAL');
  const [participants, setParticipants] = useState<string[]>(existing ? existing.participants.map((p) => p.memberId) : members.map((m) => m.id));
  const [shareAmounts, setShareAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(existing?.participants.filter((p) => p.share).map((p) => [p.memberId, p.share!.amount.replace(/\.00$/, '')]) ?? []),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Fields last filled from a receipt scan, so they can be marked for checking. */
  const [fromReceipt, setFromReceipt] = useState<Set<'title' | 'amount' | 'date' | 'note'>>(new Set());
  const aiHint = (f: 'title' | 'amount' | 'date' | 'note') => (fromReceipt.has(f) ? 'From your receipt. Please check.' : undefined);
  const touched = (f: 'title' | 'amount' | 'date' | 'note') => setFromReceipt((x) => (x.has(f) ? new Set([...x].filter((y) => y !== f)) : x));

  /** Only prefills the form. Nothing is saved until the person taps Save. */
  const applyDraft = (d: ReceiptDraft) => {
    const filled = new Set<'title' | 'amount' | 'date' | 'note'>();
    if (d.title) { setTitle(d.title); filled.add('title'); }
    if (d.amount) { setAmountText(d.amount.replace(/\.00$/, '')); filled.add('amount'); }
    if (d.expenseDate) { setDate(d.expenseDate); filled.add('date'); }
    if (d.note) { setDescription(d.note); filled.add('note'); }
    setFromReceipt(filled);
    setErrors({});
  };

  const total = tryParse(amountText);
  const order = members.map((m) => m.id);

  const payers = useMemo(() => {
    if (!multiPayer) return total ? [{ memberId: payer, amount: total }] : [];
    return order.map((id) => ({ memberId: id, amount: tryParse(payerAmounts[id] ?? '') ?? 0 })).filter((p) => p.amount > 0);
  }, [multiPayer, payer, payerAmounts, total, order.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const paidSum = sum(payers.map((p) => p.amount));

  /** Same functions as the server, so the preview is exactly what gets saved. */
  const preview = useMemo((): { shares: { memberId: string; amount: Paise }[]; owes: string[]; error?: string } | null => {
    if (!total) return null;
    try {
      const shares =
        splitType === 'EQUAL'
          ? equalSplit(total, order.filter((id) => participants.includes(id)))
          : customSplit(total, order.map((id) => ({ memberId: id, amount: tryParse(shareAmounts[id] ?? '') ?? 0 })));
      let owes: string[] = [];
      if (paidSum === total) {
        owes = allocate(payers, shares)
          .filter((r) => r.debtorId !== r.creditorId)
          .map((r) => `${label(r.debtorId)} ${r.debtorId === myMemberId ? 'owe' : 'owes'} ${label(r.creditorId) === 'You' ? 'you' : label(r.creditorId)} ${formatINR(r.amount)}`);
      }
      return { shares, owes };
    } catch (e) {
      return { shares: [], owes: [], error: e instanceof MoneyError ? e.message : 'Check the amounts' };
    }
  }, [total, splitType, participants, shareAmounts, payers, paidSum]); // eslint-disable-line react-hooks/exhaustive-deps

  const customAllocated = sum(order.map((id) => tryParse(shareAmounts[id] ?? '') ?? 0));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    if (!title.trim()) errs.title = 'What was this expense for?';
    if (!amountText.trim()) errs.amount = 'Enter an amount';
    else if (total === null) errs.amount = 'Use numbers only, with up to 2 decimal places';
    else if (total <= 0) errs.amount = 'Amount must be more than zero';
    if (!date) errs.date = 'Choose a date';
    if (payers.length === 0) errs.payers = 'Select who paid';
    else if (total && paidSum !== total) errs.payers = `Amounts paid add up to ${formatINR(paidSum)}, but the total is ${formatINR(total)}`;
    if (splitType === 'EQUAL' && participants.length === 0) errs.participants = 'Select at least one person';
    if (splitType === 'CUSTOM' && total && customAllocated !== total) errs.shares = `Shares add up to ${formatINR(customAllocated)}, but the total is ${formatINR(total)}`;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = {
      title: title.trim(),
      description: description.trim() || undefined,
      amount: toInput(total!),
      expenseDate: date,
      splitType,
      payers: payers.map((p) => ({ memberId: p.memberId, amount: toInput(p.amount) })),
      ...(splitType === 'EQUAL'
        ? { participants: order.filter((id) => participants.includes(id)) }
        : { shares: order.map((id) => ({ memberId: id, amount: toInput(tryParse(shareAmounts[id] ?? '') ?? 0) })) }),
    };
    setBusy(true);
    setError(null);
    try {
      const r = existing
        ? await api.patch<{ id: string }>(`/expenses/${existing.id}`, body)
        : await api.post<{ id: string }>(`/groups/${groupId}/expenses`, body, { 'Idempotency-Key': idempotencyKey });
      onSaved(r.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Your expense was not saved.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5 pb-24 md:pb-0">
      {!existing && <ReceiptScanner groupId={groupId} onDraft={applyDraft} />}
      <Card className="space-y-5 p-5">
        <Field label="What was it for?" error={errors.title} hint={aiHint('title')}>
          {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!errors.title} placeholder="e.g. Dinner at Toit" value={title} onChange={(e) => { setTitle(e.target.value); touched('title'); }} maxLength={80} />}
        </Field>
        <div className="grid grid-cols-[1.4fr_1fr] gap-3">
          <Field label="Amount" error={errors.amount} hint={aiHint('amount')}>
            {(id, d) => (
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-400">₹</span>
                <TextInput id={id} aria-describedby={d} invalid={!!errors.amount} inputMode="decimal" placeholder="0" value={amountText} onChange={(e) => { setAmountText(e.target.value); touched('amount'); }} className="h-14 pl-9 text-2xl font-semibold tabular-nums" />
              </div>
            )}
          </Field>
          <Field label="Date" error={errors.date} hint={aiHint('date')}>
            {(id, d) => <TextInput id={id} aria-describedby={d} type="date" max={todayISO()} value={date} onChange={(e) => { setDate(e.target.value); touched('date'); }} className="h-14 px-3" />}
          </Field>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-700">Paid by</h2>
          <button type="button" className="text-sm font-medium text-brand-700" onClick={() => setMultiPayer((v) => !v)}>
            {multiPayer ? 'One person paid' : 'Multiple people paid'}
          </button>
        </div>
        {!multiPayer ? (
          <div role="radiogroup" aria-label="Paid by" className="flex flex-wrap gap-2">
            {members.map((m) => (
              <Chip key={m.id} role="radio" selected={payer === m.id} onClick={() => setPayer(m.id)} leading={<Avatar id={m.id} name={m.name} size="sm" />}>{label(m.id)}</Chip>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <label key={m.id} className="flex items-center gap-3">
                <Avatar id={m.id} name={m.name} size="sm" />
                <span className="flex-1 text-sm">{label(m.id)}</span>
                <span className="relative w-32">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
                  <TextInput inputMode="decimal" aria-label={`Amount paid by ${label(m.id)}`} className="h-11 pl-7 text-right tabular-nums" placeholder="0" value={payerAmounts[m.id] ?? ''} onChange={(e) => setPayerAmounts((p) => ({ ...p, [m.id]: e.target.value }))} />
                </span>
              </label>
            ))}
            {total !== null && <p className={cn('text-right text-xs', paidSum === total ? 'text-brand-700' : 'text-slate-500')}>{formatINR(paidSum)} of {formatINR(total)} entered</p>}
          </div>
        )}
        {errors.payers && <p role="alert" className="text-xs font-medium text-owe-700">{errors.payers}</p>}
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-700">Split</h2>
          <div role="radiogroup" aria-label="Split type" className="flex rounded-full bg-slate-100 p-1 text-sm">
            {(['EQUAL', 'CUSTOM'] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={splitType === t} onClick={() => setSplitType(t)} className={cn('rounded-full px-3.5 py-1.5 font-medium', splitType === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}>
                {t === 'EQUAL' ? 'Equally' : 'Custom amounts'}
              </button>
            ))}
          </div>
        </div>
        {splitType === 'EQUAL' ? (
          <div role="group" aria-label="Split between" className="flex flex-wrap gap-2">
            {members.map((m) => (
              <Chip key={m.id} selected={participants.includes(m.id)} onClick={() => setParticipants((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))} leading={<Avatar id={m.id} name={m.name} size="sm" />}>{label(m.id)}</Chip>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <label key={m.id} className="flex items-center gap-3">
                <Avatar id={m.id} name={m.name} size="sm" />
                <span className="flex-1 text-sm">{label(m.id)}</span>
                <span className="relative w-32">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
                  <TextInput inputMode="decimal" aria-label={`Share for ${label(m.id)}`} className="h-11 pl-7 text-right tabular-nums" placeholder="0" value={shareAmounts[m.id] ?? ''} onChange={(e) => setShareAmounts((p) => ({ ...p, [m.id]: e.target.value }))} />
                </span>
              </label>
            ))}
            {total !== null && (
              <p className={cn('text-right text-xs', customAllocated === total ? 'text-brand-700' : 'text-slate-500')}>
                {customAllocated === total ? 'Adds up exactly ✓' : `${formatINR(Math.abs(total - customAllocated))} ${customAllocated < total ? 'left to assign' : 'too much'}`}
              </p>
            )}
          </div>
        )}
        {(errors.participants || errors.shares) && <p role="alert" className="text-xs font-medium text-owe-700">{errors.participants ?? errors.shares}</p>}

        <div className="rounded-2xl bg-brand-50/70 p-4" aria-live="polite">
          <p className="mb-2 text-sm font-semibold text-brand-900">Preview</p>
          {!preview ? (
            <p className="text-sm text-slate-600">Enter an amount to see each person&apos;s share.</p>
          ) : preview.error ? (
            <p className="text-sm text-slate-600">{preview.error}</p>
          ) : (
            <>
              <ul className="space-y-1.5">
                {preview.shares.map((s) => (
                  <li key={s.memberId} className="flex justify-between text-sm"><span>{label(s.memberId)}</span><span className="font-semibold tabular-nums">{formatINR(s.amount)}</span></li>
                ))}
              </ul>
              {preview.owes.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-brand-100 pt-3 text-xs text-brand-900">
                  {preview.owes.map((o) => <li key={o}>{o}</li>)}
                </ul>
              )}
            </>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <Field label="Note" optional hint={aiHint('note')}>
          {(id, d) => <TextArea id={id} aria-describedby={d} value={description} onChange={(e) => { setDescription(e.target.value); touched('note'); }} maxLength={500} placeholder="Anything worth remembering?" />}
        </Field>
      </Card>

      <FormError message={error} />
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/95 px-4 pb-4 pt-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto max-w-2xl">
          <Button type="submit" block size="lg" disabled={busy}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Save expense'}</Button>
        </div>
      </div>
    </form>
  );
}
