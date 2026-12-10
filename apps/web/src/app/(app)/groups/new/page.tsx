'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { normalizeIndianMobile } from '@evenly/core';
import { Button, Card, Field, FormError, PageHeader, TextInput } from '@/components/ui';
import { ProfileForm } from '@/components/features/ProfileForm';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Row { key: number; name: string; mobile: string }
type RowErrors = Record<number, { name?: string; mobile?: string }>;

export default function NewGroupPage() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [name, setName] = useState('');
  const [rows, setRows] = useState<Row[]>([{ key: 1, name: '', mobile: '' }]);
  const [nameError, setNameError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<RowErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user && !user.profileComplete) {
    return (
      <div>
        <PageHeader title="New group" back="/groups" />
        <Card className="p-5">
          <p className="mb-4 text-sm text-slate-600">First, add your name so your friends know who's inviting them.</p>
          <ProfileForm user={user} submitLabel="Continue" onSaved={setUser} />
        </Card>
      </div>
    );
  }

  const update = (key: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: RowErrors = {};
    const filled = rows.filter((r) => r.name.trim() || r.mobile.trim());
    const seen = new Set<string>();
    for (const r of filled) {
      const n = normalizeIndianMobile(r.mobile);
      if (!r.name.trim()) errs[r.key] = { ...errs[r.key], name: 'Enter a name' };
      if (!n) errs[r.key] = { ...errs[r.key], mobile: 'Enter a valid 10-digit mobile number' };
      else if (n === user?.mobile) errs[r.key] = { ...errs[r.key], mobile: "That's your number. You're added automatically." };
      else if (seen.has(n)) errs[r.key] = { ...errs[r.key], mobile: 'This number is already in the list' };
      if (n) seen.add(n);
    }
    setNameError(name.trim() ? null : 'Give your group a name');
    setRowErrors(errs);
    if (!name.trim() || Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      const g = await api.post<{ id: string }>('/groups', { name: name.trim(), members: filled.map((r) => ({ name: r.name.trim(), mobile: r.mobile })) });
      router.replace(`/groups/${g.id}/invite?new=1`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader title="New group" back="/groups" />
      <div className="space-y-5">
        <Card className="p-5">
          <Field label="Group name" error={nameError ?? undefined}>
            {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!nameError} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Friday Dinners" maxLength={60} />}
          </Field>
        </Card>
        <Card className="space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Friends</h2>
            <p className="text-sm text-slate-500">Each friend gets their own private invitation link. You can add more people later.</p>
          </div>
          {rows.map((r, i) => (
            <fieldset key={r.key} className="space-y-3 rounded-2xl border border-slate-100 p-3">
              <legend className="sr-only">Friend {i + 1}</legend>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Friend {i + 1}</span>
                {rows.length > 1 && (
                  <button type="button" aria-label={`Remove friend ${i + 1}`} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <Field label="Name" error={rowErrors[r.key]?.name}>
                {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!rowErrors[r.key]?.name} value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} placeholder="Neha Gupta" />}
              </Field>
              <Field label="Mobile number" error={rowErrors[r.key]?.mobile}>
                {(id, d) => <TextInput id={id} aria-describedby={d} type="tel" inputMode="tel" invalid={!!rowErrors[r.key]?.mobile} value={r.mobile} onChange={(e) => update(r.key, { mobile: e.target.value })} placeholder="98765 43210" />}
              </Field>
            </fieldset>
          ))}
          <Button variant="secondary" block icon={<Plus className="size-4" />} onClick={() => setRows((x) => [...x, { key: Date.now(), name: '', mobile: '' }])}>
            Add another friend
          </Button>
        </Card>
        <FormError message={error} />
        <Button type="submit" block size="lg" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</Button>
      </div>
    </form>
  );
}
