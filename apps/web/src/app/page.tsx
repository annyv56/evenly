'use client';
import { ArrowRight, BellRing, LockKeyhole, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Logo } from '@/components/layout/Logo';
import { useAuth } from '@/lib/auth';

export default function Landing() {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (user) router.replace('/home');
  }, [user, router]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-8">
      <Logo />
      <section className="mt-14">
        <h1 className="text-[40px] font-bold leading-[1.05] tracking-tight text-balance">
          Split fairly. Settle easily. <span className="text-brand-700">Stay friends.</span>
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-slate-600">
          Evenly keeps track of who paid for the outing, who owes what, and reminds people gently, so you never have to chase a friend for money.
        </p>
      </section>
      <ul className="mt-8 space-y-4">
        {[
          { icon: Users, text: 'Invite friends with a private link. No app download needed.' },
          { icon: LockKeyhole, text: 'Everyone sees only their own balance. No public lists.' },
          { icon: BellRing, text: 'Polite automatic reminders on day 3, 5 and 7. Then it stops.' },
        ].map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-[15px] text-slate-700">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon className="size-5" /></span>
            <span className="pt-1.5">{text}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-3 pt-10">
        <Link href="/login?next=/groups/new" className="flex h-13 items-center justify-center gap-2 rounded-full bg-brand-600 text-base font-semibold text-white shadow-float">
          Create a group <ArrowRight className="size-5" />
        </Link>
        <Link href="/login" className="flex h-13 items-center justify-center rounded-full border border-slate-200 bg-white text-base font-semibold text-slate-700">
          Log in
        </Link>
        <p className="text-center text-sm text-slate-500">Got an invitation? Open the link your friend sent you to join their group.</p>
      </div>
    </main>
  );
}
