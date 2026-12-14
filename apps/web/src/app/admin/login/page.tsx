'use client';
import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Card, Field, FormError, TextInput } from '@/components/ui';
import { api, ApiError } from '@/lib/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/admin/login', { password });
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 404 ? 'The admin dashboard is turned off on this server.' : err.message) : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-16 max-w-sm">
      <Card className="p-6">
        <div className="mb-5 flex items-center gap-2">
          <Lock className="size-5 text-brand-700" />
          <h1 className="text-lg font-semibold">Evenly admin</h1>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Admin password">
            {(id, describedBy) => (
              <TextInput id={id} aria-describedby={describedBy} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
            )}
          </Field>
          <FormError message={error} />
          <Button type="submit" block disabled={busy || !password}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </form>
      </Card>
    </div>
  );
}
