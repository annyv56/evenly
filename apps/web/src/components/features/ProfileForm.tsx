'use client';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import type { User } from '@/lib/types';
import { Button, Field, FormError, TextInput } from '@/components/ui';

type Errors = Partial<Record<'name' | 'upiId' | 'email', string>>;

export function ProfileForm({ user, onSaved, submitLabel = 'Save', showEmail }: { user: User; onSaved: (u: User) => void; submitLabel?: string; showEmail?: boolean }) {
  const [name, setName] = useState(user.name ?? '');
  const [upiId, setUpiId] = useState(user.upiId ?? '');
  const [email, setEmail] = useState(user.email ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    if (name.trim().length < 2) errs.name = 'Please enter your name';
    if (upiId.trim() && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(upiId.trim())) errs.upiId = 'Enter a valid UPI ID, like name@okaxis';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.patch<{ user: User }>('/users/me', { name: name.trim(), upiId: upiId.trim(), ...(showEmail ? { email: email.trim() } : {}) });
      onSaved(r.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Your name" error={errors.name} hint="Friends will see this in shared groups.">
        {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!errors.name} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahul Sharma" />}
      </Field>
      <Field label="UPI ID" optional error={errors.upiId} hint="So friends can pay you back with one tap. Evenly never handles the money.">
        {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!errors.upiId} autoCapitalize="none" autoCorrect="off" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@okaxis" />}
      </Field>
      {showEmail && (
        <Field label="Email" optional>
          {(id) => <TextInput id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
      )}
      <FormError message={error} />
      <Button type="submit" block size="lg" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
    </form>
  );
}
