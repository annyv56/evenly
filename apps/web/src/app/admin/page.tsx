'use client';
import { Download, LogOut, MessageSquareText, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, ErrorState, Skeleton, TextInput, useToast } from '@/components/ui';
import { api, ApiError, type Money } from '@/lib/api';
import { cn, inr } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { FunnelTab, HEALTH_BADGE, type GroupHealth } from '@/components/admin/FunnelTab';
import { OutreachTab } from '@/components/admin/OutreachTab';

interface Indicator { key: string; label: string; value: number | null; unit: string; detail: string }
interface Scoreboard {
  asOf: string;
  timeZone: string;
  definitions: { usersOnboarded: string; repeatGroups: string; settlementRate: string };
  excluded: { users: number; groups: number };
  scoreboard: {
    usersOnboarded: { value: number; joinedThroughInvite: number; groupCreators: number };
    repeatGroups: { value: number; groupsWithAnExpense: number; withTwoOrMoreOnboarded: number };
    settlementRate: { percent: number | null; owed: Money; settledWithin7Days: Money; sharesMeasured: number; notYet7DaysOld: { owed: Money; settledSoFar: Money } };
  };
  leadingIndicators: Indicator[];
  guardrails: Indicator[];
}
interface GroupRow {
  id: string; name: string; createdAt: string; excluded: boolean; creator: string | null; invited: number; joined: number; onboarded: number;
  activeMembers: number; expenses: number; expenseDays: number; repeat: boolean; owedOver7Days: Money; settledWithin7Days: Money;
  settlementRate: number | null; stillOutstanding: Money; health: GroupHealth; lastActivityAt: string | null;
}
interface SmsAllowance { textsAreSent: boolean; day: string; timeZone: string; used: number; sentOutside: number; dailyLimit: number; extraToday: number; limit: number; remaining: number }
interface UserRow { id: string; name: string | null; mobile: string; createdAt: string; excluded: boolean; groups: number; groupsCreated: number }

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const fmt = (i: Indicator) => (i.value === null ? '—' : i.unit === '%' ? `${i.value}%` : `${i.value}${i.unit === 'hours' ? ' h' : ''}`);

function Metric({ label, value, sub, definition }: { label: string; value: string; sub: string; definition: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-sm text-slate-700">{sub}</p>
      <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">{definition}</p>
    </Card>
  );
}

function ScoreboardTab() {
  const q = useApi<Scoreboard>('/admin/scoreboard');
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.reload} /></Card>;
  if (!q.data) return <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-52" /><Skeleton className="h-52" /><Skeleton className="h-52" /></div>;
  const d = q.data;
  const sb = d.scoreboard;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <span>As of {new Date(d.asOf).toLocaleString('en-IN')} · Leaving out {d.excluded.users} own/test accounts and {d.excluded.groups} test groups</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" icon={<RefreshCw className="size-4" />} onClick={q.reload}>Refresh</Button>
          <a href="/api/v1/admin/export/scoreboard.csv" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700"><Download className="size-4" /> CSV</a>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Metric label="Users onboarded" value={String(sb.usersOnboarded.value)} sub={`${sb.usersOnboarded.joinedThroughInvite} joined from an invite · ${sb.usersOnboarded.groupCreators} created a group`} definition={d.definitions.usersOnboarded} />
        <Metric label="Repeat groups" value={String(sb.repeatGroups.value)} sub={`of ${sb.repeatGroups.groupsWithAnExpense} groups with a shared expense · ${sb.repeatGroups.withTwoOrMoreOnboarded} with 2+ people onboarded`} definition={d.definitions.repeatGroups} />
        <Metric
          label="Settled within 7 days"
          value={sb.settlementRate.percent === null ? '—' : `${sb.settlementRate.percent}%`}
          sub={`${inr(sb.settlementRate.settledWithin7Days)} of ${inr(sb.settlementRate.owed)} · not yet 7 days old: ${inr(sb.settlementRate.notYet7DaysOld.settledSoFar)} of ${inr(sb.settlementRate.notYet7DaysOld.owed)} paid so far`}
          definition={d.definitions.settlementRate}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[{ title: 'Leading indicators', rows: d.leadingIndicators }, { title: 'Guardrails (is it making things worse?)', rows: d.guardrails }].map((s) => (
          <Card key={s.title} className="p-5">
            <h2 className="mb-3 font-semibold">{s.title}</h2>
            <ul className="divide-y divide-slate-100">
              {s.rows.map((i) => (
                <li key={i.key} className="flex items-start justify-between gap-4 py-2.5">
                  <div>
                    <p className="text-sm text-slate-800">{i.label}</p>
                    <p className="text-xs text-slate-500">{i.detail}</p>
                  </div>
                  <span className="shrink-0 text-lg font-semibold tabular-nums">{fmt(i)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

function GroupsTab() {
  const q = useApi<{ items: GroupRow[] }>('/admin/groups');
  const toast = useToast();
  const toggle = async (g: GroupRow) => {
    try {
      await api.patch(`/admin/groups/${g.id}`, { excluded: !g.excluded });
      toast(g.excluded ? `${g.name} counts again` : `${g.name} marked as a test group`);
      void q.reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not update');
    }
  };
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.reload} /></Card>;
  if (!q.data) return <Skeleton className="h-64" />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Acquisition log: one row per group. &ldquo;Active&rdquo; = joined people who added an expense or reported/confirmed a payment.</p>
        <a href="/api/v1/admin/export/groups.csv" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700"><Download className="size-4" /> CSV for Google Sheets</a>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {['Group', 'Created', 'Health', 'Invited', 'Joined', 'Active', 'Expenses', 'Days', 'Owed (7+ days)', 'Settled ≤7 days', 'Rate', 'Outstanding', 'Test group'].map((h) => (
                <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {q.data.items.length === 0 && <tr><td colSpan={13} className="px-3 py-8 text-center text-slate-500">No groups yet.</td></tr>}
            {q.data.items.map((g) => (
              <tr key={g.id} className={cn(g.excluded && 'bg-slate-50 text-slate-400')}>
                <td className="px-3 py-2.5"><p className="font-medium">{g.name}</p><p className="text-xs text-slate-500">by {g.creator ?? '—'}</p></td>
                <td className="px-3 py-2.5 tabular-nums">{day(g.createdAt)}</td>
                <td className="px-3 py-2.5">
                  <Badge tone={HEALTH_BADGE[g.health].tone}>{HEALTH_BADGE[g.health].label}</Badge>
                  {g.lastActivityAt && <p className="mt-0.5 text-xs text-slate-500">last {day(g.lastActivityAt)}</p>}
                </td>
                <td className="px-3 py-2.5 tabular-nums">{g.invited}</td>
                <td className="px-3 py-2.5 tabular-nums">{g.joined}</td>
                <td className="px-3 py-2.5 tabular-nums">{g.activeMembers}{g.activeMembers >= 2 && <Badge tone="green" className="ml-1">2+</Badge>}</td>
                <td className="px-3 py-2.5 tabular-nums">{g.expenses}</td>
                <td className="px-3 py-2.5 tabular-nums">{g.expenseDays}{g.repeat && <Badge tone="green" className="ml-1">repeat</Badge>}</td>
                <td className="px-3 py-2.5 tabular-nums">{inr(g.owedOver7Days)}</td>
                <td className="px-3 py-2.5 tabular-nums">{inr(g.settledWithin7Days)}</td>
                <td className="px-3 py-2.5 tabular-nums">{g.settlementRate === null ? '—' : `${g.settlementRate}%`}</td>
                <td className="px-3 py-2.5 tabular-nums">{inr(g.stillOutstanding)}</td>
                <td className="px-3 py-2.5">
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" checked={g.excluded} onChange={() => toggle(g)} className="size-4 accent-brand-600" aria-label={`Mark ${g.name} as a test group`} />
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function AccountsTab() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  const q = useApi<{ items: UserRow[] }>(`/admin/users${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  const toast = useToast();
  const toggle = async (u: UserRow) => {
    try {
      await api.patch(`/admin/users/${u.id}`, { excluded: !u.excluded });
      toast(u.excluded ? 'Account counts again' : 'Marked as own/test account');
      void q.reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not update');
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">Mark your own accounts and any test accounts so they don&apos;t count. Numbers are masked; balances are never shown here.</p>
      <TextInput placeholder="Search by name or last digits of the number" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-md" />
      {q.error ? <Card><ErrorState error={q.error} onRetry={q.reload} /></Card> : !q.data ? <Skeleton className="h-64" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>{['Name', 'Number', 'Signed up', 'Groups', 'Own / test account'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {q.data.items.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-500">No accounts found.</td></tr>}
              {q.data.items.map((u) => (
                <tr key={u.id} className={cn(u.excluded && 'bg-slate-50 text-slate-400')}>
                  <td className="px-3 py-2.5 font-medium">{u.name ?? '—'}</td>
                  <td className="px-3 py-2.5 tabular-nums">{u.mobile}</td>
                  <td className="px-3 py-2.5">{day(u.createdAt)}</td>
                  <td className="px-3 py-2.5 tabular-nums">{u.groups}{u.groupsCreated > 0 && <span className="text-xs text-slate-500"> ({u.groupsCreated} created)</span>}</td>
                  <td className="px-3 py-2.5"><input type="checkbox" checked={u.excluded} onChange={() => toggle(u)} className="size-4 accent-brand-600" aria-label={`Mark ${u.name ?? 'account'} as own or test`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function SentOutside({ current, busy, onSave }: { current: number; busy: boolean; onSave: (n: number) => void }) {
  const [value, setValue] = useState(String(current));
  useEffect(() => setValue(String(current)), [current]);
  const n = Number(value);
  const valid = /^\d{1,3}$/.test(value) && n <= 100;
  return (
    <Card className="p-5">
      <h2 className="font-semibold">Texts sent outside the counter today</h2>
      <p className="mt-1 text-sm text-slate-600">For texts Firebase sent today that Evenly didn&apos;t record, such as tests in the Firebase console. They count as used.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <TextInput aria-label="Texts sent outside the counter today" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.trim())} className="h-10 w-24" invalid={!valid} />
        <Button size="sm" variant="outline" disabled={busy || !valid || n === current} onClick={() => onSave(n)}>Save</Button>
      </div>
    </Card>
  );
}

function TextsTab() {
  const q = useApi<SmsAllowance>('/admin/sms');
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const change = async (path: string, body: object | undefined, done: string) => {
    setBusy(true);
    try {
      await api.post(path, body);
      toast(done);
      void q.reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not update');
    } finally {
      setBusy(false);
    }
  };
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.reload} /></Card>;
  if (!q.data) return <Skeleton className="h-64" />;
  const d = q.data;
  const pct = d.limit ? Math.min(100, Math.round((d.used / d.limit) * 100)) : 100;
  const out = d.remaining === 0;
  return (
    <div className="space-y-4">
      {!d.textsAreSent && (
        <Card className="bg-amber-50 p-4 text-sm text-amber-900">Sign-in codes are not being texted right now (on-screen codes), so nothing here is used. Set <code>OTP_PROVIDER=firebase</code> on the API server to send texts.</Card>
      )}
      <Card className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">Sign-in texts today</p>
            <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{d.used} <span className="text-xl font-semibold text-slate-400">of {d.limit}</span></p>
            <p className={cn('mt-1 text-sm', out ? 'font-semibold text-owe-700' : 'text-slate-700')}>
              {out ? 'Limit reached: new sign-ins are paused until midnight. People already signed in are not affected.' : `${d.remaining} left today`}
            </p>
          </div>
          <MessageSquareText className="size-8 shrink-0 text-slate-300" />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={d.used} aria-valuemin={0} aria-valuemax={d.limit} aria-label="Texts used today">
          <div className={cn('h-full rounded-full', out ? 'bg-owe-600' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {d.sentOutside > 0 && <>Includes {d.sentOutside} sent outside the counter. </>}Standing limit {d.dailyLimit} a day{d.extraToday > 0 && <> + {d.extraToday} extra allowed for today</>}. Resets at midnight India time ({d.day}). Every texted code counts, including resends.
        </p>
      </Card>
      <SentOutside current={d.sentOutside} busy={busy} onSave={(n) => change('/admin/sms/sent-outside', { count: n }, n === 1 ? '1 text counted as already sent' : `${n} texts counted as already sent`)} />
      <Card className="p-5">
        <h2 className="font-semibold">Allow more texts today</h2>
        <p className="mt-1 text-sm text-slate-600">Extra texts are for today only; tomorrow goes back to {d.dailyLimit}. Firebase bills each text beyond its free allowance.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[5, 10, 20].map((n) => (
            <Button key={n} variant="outline" size="sm" disabled={busy} onClick={() => change('/admin/sms/allow-more', { count: n }, `${n} more texts allowed today`)}>+{n} today</Button>
          ))}
          {d.extraToday > 0 && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => change('/admin/sms/reset', undefined, `Back to ${d.dailyLimit} today`)}>Back to {d.dailyLimit}</Button>
          )}
        </div>
      </Card>
    </div>
  );
}

const TABS = [
  { key: 'scoreboard', label: 'Scoreboard' },
  { key: 'funnel', label: 'Funnel' },
  { key: 'groups', label: 'Groups' },
  { key: 'outreach', label: 'Outreach' },
  { key: 'accounts', label: 'Accounts' },
  { key: 'texts', label: 'Sign-in texts' },
] as const;

export default function AdminPage() {
  const router = useRouter();
  const session = useApi<{ signedIn: boolean; features?: { smsTab: boolean } }>('/admin/session');
  // ADMIN_SMS_TAB on the API server shows or hides the Sign-in texts tab.
  const tabs = TABS.filter((t) => t.key !== 'texts' || session.data?.features?.smsTab !== false);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('scoreboard');

  useEffect(() => {
    if (session.data && !session.data.signedIn) router.replace('/admin/login');
  }, [session.data, router]);

  if (session.error?.status === 404) return <Card className="mx-auto mt-16 max-w-md p-6 text-center text-slate-600">The admin dashboard is turned off. Set <code>ADMIN_PASSWORD</code> on the API server to turn it on.</Card>;
  if (session.error) return <Card><ErrorState error={session.error} onRetry={session.reload} /></Card>;
  if (!session.data?.signedIn) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Evenly admin</h1>
          <p className="text-sm text-slate-500">Capstone scoreboard from real usage</p>
        </div>
        <Button variant="ghost" size="sm" icon={<LogOut className="size-4" />} onClick={async () => { await api.post('/admin/logout').catch(() => undefined); router.replace('/admin/login'); }}>Sign out</Button>
      </header>
      <nav className="flex gap-1 overflow-x-auto rounded-full bg-slate-100 p-1" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn('flex-1 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold', tab === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>
            {t.label}
          </button>
        ))}
      </nav>
      {tab === 'scoreboard' ? <ScoreboardTab /> : tab === 'funnel' ? <FunnelTab /> : tab === 'groups' ? <GroupsTab /> : tab === 'outreach' ? <OutreachTab /> : tab === 'accounts' ? <AccountsTab /> : tabs.some((t) => t.key === 'texts') ? <TextsTab /> : null}
    </div>
  );
}
