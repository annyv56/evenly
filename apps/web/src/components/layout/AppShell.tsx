'use client';
import { Bell, House, Plus, UserRound, Users, CircleCheckBig } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/format';
import { Spinner } from '@/components/ui';
import { Logo } from './Logo';

const tabs = [
  { href: '/home', label: 'Home', icon: House },
  { href: '/groups', label: 'Groups', icon: Users },
  { href: '/notifications', label: 'Alerts', icon: Bell },
  { href: '/profile', label: 'Profile', icon: UserRound },
];

/** Add expense pre-selects the group you're looking at. */
function addExpenseHref(pathname: string) {
  const m = pathname.match(/^\/groups\/([0-9a-f-]{36})/);
  return m ? `/groups/${m[1]}/expenses/new` : '/add';
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const unread = useApi<{ count: number }>(user ? `/notifications/unread-count?p=${pathname}` : null);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const hideNav = /\/(expenses\/new|edit)$/.test(pathname) || pathname === '/add' || pathname === '/groups/new';
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const count = unread.data?.count ?? 0;

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200/70 bg-white/60 px-4 py-6 md:flex">
        <Logo className="mb-8 px-2" />
        <Link href={addExpenseHref(pathname)} className="mb-6 flex h-11 items-center justify-center gap-2 rounded-full bg-brand-600 text-sm font-semibold text-white shadow-float hover:bg-brand-700">
          <Plus className="size-4" strokeWidth={2.5} /> Add expense
        </Link>
        <nav className="space-y-1" aria-label="Main">
          {[...tabs.slice(0, 2), { href: '/confirmations', label: 'Confirmations', icon: CircleCheckBig }, ...tabs.slice(2)].map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium', isActive(href) ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100')}>
              <Icon className="size-5" />
              {label}
              {href === '/notifications' && count > 0 && <span className="ml-auto rounded-full bg-brand-600 px-2 text-xs text-white">{count}</span>}
            </Link>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs leading-relaxed text-slate-400">Split fairly. Settle easily. Stay friends.</p>
      </aside>

      <main className={cn('mx-auto w-full max-w-2xl px-4 md:px-8 md:pb-12', hideNav ? 'pb-8' : 'pb-28')}>{children}</main>

      {!hideNav && (
        <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/70 bg-white/95 backdrop-blur md:hidden">
          <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
            {tabs.slice(0, 2).map((t) => <TabLink key={t.href} {...t} active={isActive(t.href)} />)}
            <div className="flex justify-center">
              <Link href={addExpenseHref(pathname)} aria-label="Add expense" className="-mt-7 flex size-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-float ring-4 ring-canvas transition-transform active:scale-95">
                <Plus className="size-7" strokeWidth={2.5} />
              </Link>
            </div>
            {tabs.slice(2).map((t) => <TabLink key={t.href} {...t} active={isActive(t.href)} badge={t.href === '/notifications' ? count : 0} />)}
          </div>
        </nav>
      )}
    </div>
  );
}

function TabLink({ href, label, icon: Icon, active, badge = 0 }: (typeof tabs)[number] & { active: boolean; badge?: number }) {
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className="flex h-full flex-col items-center justify-center gap-1">
      <span className={cn('relative flex h-7 w-12 items-center justify-center rounded-full', active && 'bg-brand-50')}>
        <Icon className={cn('size-5', active ? 'text-brand-700' : 'text-slate-500')} strokeWidth={active ? 2.4 : 2} />
        {badge > 0 && (
          <span className="absolute -top-1 right-1 min-w-4 rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold leading-4 text-white">
            {badge > 9 ? '9+' : badge}
            <span className="sr-only"> unread</span>
          </span>
        )}
      </span>
      <span className={cn('text-[11px] font-medium', active ? 'text-brand-700' : 'text-slate-500')}>{label}</span>
    </Link>
  );
}
