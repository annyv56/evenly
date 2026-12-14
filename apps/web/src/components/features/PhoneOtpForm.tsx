'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import { Smartphone } from 'lucide-react';
import { normalizeIndianMobile } from '@evenly/core';
import { api } from '@/lib/api';
import { clearFirebaseCheck, confirmFirebaseCode, sendFirebaseCode, type FirebaseWebConfig } from '@/lib/firebase-phone';
import { Button, Field, FormError, OtpInput, TextInput } from '@/components/ui';

export interface SendResult {
  expiresInSeconds: number;
  /** code: our server made a code (shown on screen in demo/dev). firebase: the browser asks Firebase to text it. */
  provider?: 'code' | 'firebase';
  displayCode?: string;
  firebase?: FirebaseWebConfig;
}
export type OtpProof = { code: string } | { firebaseIdToken: string };

interface Props {
  /** Asks our server to start a verification (applies rate limits and the daily text allowance). */
  send: (mobile: string) => Promise<SendResult>;
  verify: (mobile: string, proof: OtpProof) => Promise<void>;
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
  const firebase = useRef<{ config: FirebaseWebConfig; confirmation: ConfirmationResult } | null>(null);
  useEffect(() => () => clearFirebaseCheck(), []);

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
      firebase.current = null;
      if (r.provider === 'firebase' && r.firebase) {
        const e164 = normalizeIndianMobile(mobile);
        if (!e164) throw new Error('Enter a valid 10-digit Indian mobile number.');
        firebase.current = { config: r.firebase, confirmation: await sendFirebaseCode(r.firebase, e164, 'firebase-check') };
      }
      setDisplayCode(r.displayCode ?? null);
      setStep('code');
      setCode('');
      setCooldown(30);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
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
      const fb = firebase.current;
      await verify(mobile, fb ? { firebaseIdToken: await confirmFirebaseCode(fb.config, fb.confirmation, code) } : { code });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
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
      {/* Firebase's invisible bot check attaches here when codes are sent by text. */}
      <div id="firebase-check" />
      <Button type="submit" block size="lg" disabled={busy} icon={step === 'mobile' ? <Smartphone className="size-5" /> : undefined}>
        {busy ? 'Please wait…' : step === 'mobile' ? 'Send code' : submitLabel}
      </Button>
    </form>
  );
}

export const loginApi = {
  send: (mobile: string) => api.post<SendResult>('/auth/send-otp', { mobile }),
};
