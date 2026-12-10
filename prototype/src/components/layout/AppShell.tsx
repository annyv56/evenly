import { Activity, House, Plus, Scale, UserRound, Users } from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/format';
import { Logo } from './Logo';

const tabs = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/groups', label: 'Groups', icon: Users },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

/** Opens Add Expense, pre-selecting the group you're currently viewing. */
function useAddExpense() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const groupMatch = pathname.match(/^\/groups\/([^/]+)$/);
  return () => navigate(groupMatch ? `/add?group=${groupMatch[1]}` : '/add');
}

export function AppShell() {
  const addExpense = useAddExpense();
  const { pathname } = useLocation();
  const hideMobileNav = pathname.startsWith('/add');

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop / tablet sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200/70 bg-white/60 px-4 py-6 md:flex">
        <Logo className="mb-8 px-2" />
        <button
          onClick={addExpense}
          className="mb-6 flex h-11 items-center justify-center gap-2 rounded-full bg-brand-600 text-sm font-semibold text-white shadow-float hover:bg-brand-700"
        >
          <Plus className="size-4" strokeWidth={2.5} /> Add expense
        </button>
        <nav className="space-y-1">
          {[...tabs.slice(0, 3), { to: '/balances', label: 'Balances', icon: Scale }, tabs[3]!].map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100',
                )
              }
            >
              <Icon className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs leading-relaxed text-slate-400">Split fairly. Settle easily. Stay friends.</p>
      </aside>

      <main className={cn('mx-auto w-full max-w-2xl px-4 md:px-8 md:pb-12', hideMobileNav ? 'pb-8' : 'pb-28')}>
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      {!hideMobileNav && (
        <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/70 bg-white/95 backdrop-blur md:hidden">
          <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
            {tabs.slice(0, 2).map((t) => <TabLink key={t.to} {...t} />)}
            <div className="flex justify-center">
              <button
                onClick={addExpense}
                aria-label="Add expense"
                className="-mt-7 flex size-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-float ring-4 ring-canvas active:scale-95 transition-transform"
              >
                <Plus className="size-7" strokeWidth={2.5} />
              </button>
            </div>
            {tabs.slice(2).map((t) => <TabLink key={t.to} {...t} />)}
          </div>
        </nav>
      )}
    </div>
  );
}

function TabLink({ to, label, icon: Icon, end }: (typeof tabs)[number]) {
  return (
    <NavLink to={to} end={end} className="flex h-full flex-col items-center justify-center gap-1">
      {({ isActive }) => (
        <>
          <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-brand-50')}>
            <Icon className={cn('size-5', isActive ? 'text-brand-700' : 'text-slate-500')} strokeWidth={isActive ? 2.4 : 2} />
          </span>
          <span className={cn('text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-slate-500')}>{label}</span>
        </>
      )}
    </NavLink>
  );
}
