import { Users } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Avatar, Button, Card, Chip, EmptyState, Field, PageHeader, Select, TextArea, TextInput, useToast } from '../components/ui';
import { currencySymbol, firstName, parseAmount } from '../lib/format';
import { splitEqually } from '../lib/split';
import { useStore } from '../store/AppStore';
import { useMoney } from '../store/selectors';

const MAX_AMOUNT = 10_00_000_00; // 10 lakh in minor units — a sensible upper bound for a prototype

interface Errors {
  group?: string;
  title?: string;
  amount?: string;
  participants?: string;
}

export function AddExpensePage() {
  const { groups, memberById, currentUserId, addExpense, preferences } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const money = useMoney();

  const [groupId, setGroupId] = useState(params.get('group') ?? '');
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidBy, setPaidBy] = useState(currentUserId);
  const [participants, setParticipants] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);

  const group = groups.find((g) => g.id === groupId);

  // Picking a group selects everyone in it by default.
  useEffect(() => {
    setParticipants(group ? group.memberIds : []);
    setPaidBy(currentUserId);
  }, [group, currentUserId]);

  const amount = parseAmount(amountText);
  const shares = useMemo(() => (Number.isFinite(amount) ? splitEqually(amount, participants) : {}), [amount, participants]);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!group) e.group = 'Choose a group';
    if (!title.trim()) e.title = 'What was this for?';
    else if (title.trim().length > 60) e.title = 'Keep it under 60 characters';
    if (!amountText.trim()) e.amount = 'Enter an amount';
    else if (!Number.isFinite(amount)) e.amount = 'Use numbers only, up to 2 decimal places';
    else if (amount <= 0) e.amount = 'Amount must be more than zero';
    else if (amount > MAX_AMOUNT) e.amount = 'That seems too large — double-check the amount';
    if (participants.length === 0) e.participants = 'Select at least one person';
    return e;
  };

  // Re-validate live once the user has tried to save, so errors clear as they fix them.
  useEffect(() => {
    if (submitted) setErrors(validate());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted, groupId, title, amountText, participants]);

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    setSubmitted(true);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length || !group) return;
    addExpense({ groupId: group.id, title: title.trim(), amount, paidBy, participantIds: participants, note: note.trim() || undefined });
    toast('Expense added');
    navigate(`/groups/${group.id}`, { replace: true });
  };

  const toggle = (id: string) => setParticipants((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const label = (id: string) => (id === currentUserId ? 'You' : firstName(memberById(id).name));

  if (groups.length === 0) {
    return (
      <div>
        <PageHeader title="Add expense" back />
        <EmptyState icon={<Users className="size-6" />} title="Create a group first" description="Expenses are shared within a group." action={<Button onClick={() => navigate('/groups')}>Go to groups</Button>} />
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="pb-24 md:pb-0">
      <PageHeader title="Add expense" back />

      <div className="space-y-5">
        <Card className="space-y-5 p-5">
          <Field label="Group" error={errors.group}>
            {(id, d) => (
              <Select id={id} aria-describedby={d} invalid={!!errors.group} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="" disabled>Select a group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="What was it for?" error={errors.title}>
            {(id, d) => (
              <TextInput id={id} aria-describedby={d} invalid={!!errors.title} placeholder="e.g. Dinner at Toit" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
            )}
          </Field>

          <Field label="Amount" error={errors.amount}>
            {(id, d) => (
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg font-semibold text-slate-400">
                  {currencySymbol(preferences.currency)}
                </span>
                <TextInput
                  id={id}
                  aria-describedby={d}
                  invalid={!!errors.amount}
                  inputMode="decimal"
                  placeholder="0"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  className="h-14 pl-12 text-2xl font-semibold tabular-nums"
                />
              </div>
            )}
          </Field>
        </Card>

        {group && (
          <Card className="space-y-5 p-5">
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Paid by</p>
              <div role="radiogroup" aria-label="Paid by" className="flex flex-wrap gap-2">
                {group.memberIds.map((id) => (
                  <Chip key={id} role="radio" selected={paidBy === id} onClick={() => setPaidBy(id)} leading={<Avatar member={memberById(id)} size="sm" />}>
                    {label(id)}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium text-slate-700">Split between</p>
                <button
                  type="button"
                  className="text-sm font-medium text-brand-700"
                  onClick={() => setParticipants(participants.length === group.memberIds.length ? [] : group.memberIds)}
                >
                  {participants.length === group.memberIds.length ? 'Clear' : 'Select all'}
                </button>
              </div>
              <div role="group" aria-label="Split between" className="flex flex-wrap gap-2">
                {group.memberIds.map((id) => (
                  <Chip key={id} selected={participants.includes(id)} onClick={() => toggle(id)} leading={<Avatar member={memberById(id)} size="sm" />}>
                    {label(id)}
                  </Chip>
                ))}
              </div>
              {errors.participants && <p role="alert" className="mt-1.5 text-xs font-medium text-owe-700">{errors.participants}</p>}
            </div>

            {/* Share preview */}
            <div className="rounded-2xl bg-brand-50/60 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold text-brand-900">Split equally</p>
                {participants.length > 0 && Number.isFinite(amount) && amount > 0 && (
                  <p className="text-xs text-brand-700">{participants.length} people</p>
                )}
              </div>
              {participants.length === 0 || !Number.isFinite(amount) || amount <= 0 ? (
                <p className="text-sm text-slate-500">Enter an amount and choose people to see each share.</p>
              ) : (
                <ul className="space-y-2">
                  {participants.map((id) => (
                    <li key={id} className="flex items-center gap-2.5 text-sm">
                      <Avatar member={memberById(id)} size="xs" />
                      <span className="flex-1 text-slate-700">{label(id)}</span>
                      <span className="font-semibold tabular-nums text-slate-900">{money(shares[id] ?? 0)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        )}

        <Card className="p-5">
          <Field label="Note" optional>
            {(id) => <TextArea id={id} placeholder="Anything worth remembering?" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />}
          </Field>
        </Card>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/95 px-4 pt-3 pb-4 backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto max-w-2xl">
          <Button type="submit" block size="lg">Save expense</Button>
        </div>
      </div>
    </form>
  );
}
