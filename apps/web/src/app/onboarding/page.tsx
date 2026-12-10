'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { Logo } from '@/components/layout/Logo';
import { ProfileForm } from '@/components/features/ProfileForm';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { safeNext } from '@/lib/format';

function Onboarding() {
  const { user, loading, setUser } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);
  if (!user) return <div className="flex min-h-dvh items-center justify-center"><Spinner /></div>;

  return (
    <main className="mx-auto max-w-md px-6 pb-10 pt-8">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold tracking-tight">Welcome to Evenly</h1>
      <p className="mb-8 mt-2 text-slate-600">Just a couple of details and you're set.</p>
      <ProfileForm user={user} submitLabel="Continue" onSaved={(u) => { setUser(u); router.replace(next); }} />
    </main>
  );
}

export default function OnboardingPage() {
  return <Suspense><Onboarding /></Suspense>;
}
