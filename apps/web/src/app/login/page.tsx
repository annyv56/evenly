'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Logo } from '@/components/layout/Logo';
import { loginApi, PhoneOtpForm } from '@/components/features/PhoneOtpForm';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';
import { safeNext } from '@/lib/format';

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const next = safeNext(params.get('next'));

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-8">
      <Logo />
      <h1 className="mt-12 text-3xl font-bold tracking-tight">Log in or sign up</h1>
      <p className="mb-8 mt-2 text-slate-600">Use your mobile number. No password needed.</p>
      <PhoneOtpForm
        send={loginApi.send}
        verify={async (mobile, proof) => {
          const r = await api.post<{ user: User }>('/auth/verify-otp', { mobile, ...proof });
          setUser(r.user);
          router.replace(r.user.profileComplete ? next : `/onboarding?next=${encodeURIComponent(next)}`);
        }}
        submitLabel="Verify and continue"
      />
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
