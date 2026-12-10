'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Smartphone } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button, Field, FormError, OtpInput, TextInput } from '@/components/ui';

interface Props {
  /** Sends the OTP. Returns displayCode when codes are shown on screen (demo or local development). */
  send: (mobile: string) => Promise<{ expiresInSeconds: number; displayCode?: string }>;
  verify: (mobile: string, code: string) => Promise<void>;
  submitLabel?: string;
  mobileHint?: string;
}

/** Two-step phone verification used by login and by invitation acceptance. */
export function PhoneOtpForm({ send, verify, submitLabel = 'Verify', mobileHint }: Props) {
  const [step, setStep] = useState<'mobile' | 'code'>('mobile');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [displayCode, setDisplayCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const doSend = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await send(mobile);
      setDisplayCode(r.displayCode ?? null);
      setStep('code');
      setCode('');
      setCooldown(30);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (step === 'mobile') return doSend();
    if (code.length !== 6) return setError('Enter the 6-digit code we sent you.');
    setBusy(true);
    setError(null);
    try {
      await verify(mobile, code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {step === 'mobile' ? (
        <Field label="Mobile number" hint={mobileHint ?? "We'll text you a 6-digit code to verify it's you."}>
          {(id, d) => (
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-medium text-slate-500">+91</span>
              <TextInput id={id} aria-describedby={d} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value)} className="pl-14" autoFocus />
            </div>
          )}
        </Field>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            {displayCode ? 'Code for' : 'We sent a code to'} <span className="font-semibold text-slate-900">+91 {mobile.replace(/\D/g, '').slice(-10)}</span>.{' '}
            <button type="button" className="font-medium text-brand-700" onClick={() => { setStep('mobile'); setError(null); }}>
              Change
            </button>
          </p>
          <OtpInput value={code} onChange={setCode} invalid={!!error} autoFocus />
          {displayCode && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Demo: no SMS is sent. Your code is <span className="font-mono font-bold">{displayCode}</span>.
            </p>
          )}
          <button type="button" disabled={cooldown > 0 || busy} onClick={doSend} className="text-sm font-medium text-brand-700 disabled:text-slate-400">
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </>
      )}
      <FormError message={error} />
      <Button type="submit" block size="lg" disabled={busy} icon={step === 'mobile' ? <Smartphone className="size-5" /> : undefined}>
        {busy ? 'Please wait…' : step === 'mobile' ? 'Send code' : submitLabel}
      </Button>
    </form>
  );
}

export const loginApi = {
  send: (mobile: string) => api.post<{ expiresInSeconds: number; displayCode?: string }>('/auth/send-otp', { mobile }),
};
