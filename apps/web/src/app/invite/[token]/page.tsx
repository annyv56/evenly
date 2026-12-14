'use client';
import { Clock3, LockKeyhole, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Logo } from '@/components/layout/Logo';
import { PhoneOtpForm, type SendResult } from '@/components/features/PhoneOtpForm';
import { Button, Card, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import type { User } from '@/lib/types';

interface Preview {
  state: 'VALID' | 'EXPIRED' | 'REVOKED' | 'ACCEPTED';
  groupName?: string;
  inviterName: string;
  inviteeFirstName?: string;
  intendedMobileHint?: string;
}

/**
 * Guest invitation: preview (no amounts) -> verify the intended phone with OTP -> join.
 * Balances are only ever shown after the server has bound the membership to the verified number.
 */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { setUser } = useAuth();
  const preview = useApi<Preview>(`/invitations/${token}/preview`);
  const [verifying, setVerifying] = useState(false);

  const shell = (children: ReactNode) => (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-8">
      <Logo />
      {children}
    </main>
  );

  if (preview.loading) return shell(<div className="mt-20 flex justify-center"><Spinner /></div>);
  if (preview.error) return shell(<div className="mt-10"><ErrorState error={preview.error} onRetry={preview.reload} /></div>);
  const p = preview.data!;

  if (p.state === 'EXPIRED' || p.state === 'REVOKED') {
    return shell(
      <Card className="mt-10 p-6 text-center">
        <Clock3 className="mx-auto size-8 text-slate-400" />
        <h1 className="mt-3 text-lg font-semibold">This invitation {p.state === 'EXPIRED' ? 'has expired' : 'is no longer active'}</h1>
        <p className="mt-1 text-sm text-slate-600">Ask {p.inviterName} to send you a new link.</p>
      </Card>,
    );
  }

  return shell(
    <>
      <section className="mt-10">
        <p className="text-sm font-medium text-brand-700">{p.inviterName} invited you</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {p.inviteeFirstName}, join “{p.groupName}”</h1>
        <p className="mt-3 text-slate-600">
          {p.inviterName} is using Evenly to keep track of shared expenses for this group. You'll be able to see your share, pay through UPI, and mark it as paid. No app download needed.
        </p>
      </section>

      {!verifying ? (
        <div className="mt-8 space-y-4">
          <p className="flex items-start gap-2 rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-card">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-brand-600" />
            To keep amounts private, we'll first confirm this invitation is really for you by texting a code to your number{p.intendedMobileHint ? ` (${p.intendedMobileHint})` : ''}.
          </p>
          <Button block size="lg" icon={<ShieldCheck className="size-5" />} onClick={() => setVerifying(true)}>Continue securely</Button>
          {p.state === 'ACCEPTED' && <p className="text-center text-sm text-slate-500">Already joined? Verify again to sign back in.</p>}
        </div>
      ) : (
        <div className="mt-8">
          <PhoneOtpForm
            mobileHint="Use the number this invitation was sent to."
            send={(mobile) => api.post<SendResult>(`/invitations/${token}/verify`, { mobile })}
            verify={async (mobile, proof) => {
              const r = await api.post<{ user: User; groupId: string }>(`/invitations/${token}/accept`, { mobile, ...proof });
              setUser(r.user);
              router.replace(`/groups/${r.groupId}/balance?welcome=1`);
            }}
            submitLabel="Verify and join"
          />
        </div>
      )}
      <p className="mt-auto pt-10 text-center text-xs text-slate-400">
        Evenly never holds or moves money. <Link href="/" className="underline">What is Evenly?</Link>
      </p>
    </>,
  );
}
