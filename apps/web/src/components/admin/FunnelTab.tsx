'use client';
import { Download, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, ErrorState, Skeleton } from '@/components/ui';
import type { Money } from '@/lib/api';
import { cn, inr } from '@/lib/format';
import { useApi } from '@/lib/use-api';

interface Step { key: string; label: string; value: number; ofPrevious: number | null; ofFirst: number | null }
interface Week { weekStarting: string; groupsCreated: number; friendsJoined: number; activePeople: number; sharedExpenses: number; owed: Money; confirmed: Money }
export type GroupHealth = 'NOT_STARTED' | 'HEALTHY' | 'ONE_PERSON' | 'DORMANT';
interface Funnel {
  asOf: string;
  groups: Step[];
  people: Step[];
  peopleNote: string;
  weekly: Week[];
  health: { key: GroupHealth; label: string; groups: number }[];
}

export const HEALTH_BADGE: Record<GroupHealth, { label: string; tone: 'green' | 'warm' | 'neutral' | 'info' }> = {
  HEALTHY: { label: 'Healthy', tone: 'green' },
  ONE_PERSON: { label: 'One person logging', tone: 'warm' },
  DORMANT: { label: 'Dormant', tone: 'neutral' },
  NOT_STARTED: { label: 'Not started', tone: 'info' },
};

function Steps({ title, steps, note }: { title: string; steps: Step[]; note?: string }) {
  // The step that loses the most, as a share of the step before it.
  const worst = steps.slice(1).reduce<Step | null>((w, s) => (s.ofPrevious !== null && s.ofPrevious < 100 && (w === null || s.ofPrevious < w.ofPrevious!) ? s : w), null);
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{title}</h2>
      <ol className="mt-4 space-y-3">
        {steps.map((s, i) => (
          <li key={s.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-slate-800">
                <span className="mr-1.5 text-xs text-slate-400 tabular-nums">{i + 1}</span>
                {s.label}
                {worst?.key === s.key && <Badge tone="warm" className="ml-2">Biggest drop-off</Badge>}
              </span>
              <span className="shrink-0 tabular-nums">
                <span className="text-base font-semibold">{s.value}</span>
                {s.ofPrevious !== null && <span className="ml-2 text-xs text-slate-500">{s.ofPrevious}% of previous</span>}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className={cn('h-full rounded-full', worst?.key === s.key ? 'bg-owe-600' : 'bg-brand-500')} style={{ width: `${Math.min(100, s.ofFirst ?? 0)}%` }} />
            </div>
          </li>
        ))}
      </ol>
      {note && <p className="mt-4 text-xs text-slate-500">{note}</p>}
    </Card>
  );
}

export function FunnelTab() {
  const q = useApi<Funnel>('/admin/funnel');
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.reload} /></Card>;
  if (!q.data) return <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>;
  const d = q.data;
  const maxExpenses = Math.max(1, ...d.weekly.map((w) => w.sharedExpenses));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <span>Real groups and people only (own/test accounts and test groups left out). Use this for the drop-off hypothesis.</span>
        <Button size="sm" variant="outline" icon={<RefreshCw className="size-4" />} onClick={q.reload}>Refresh</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Steps title="Groups: from created to settling" steps={d.groups} />
        <Steps title="Invited friends: from added to paid back" steps={d.people} note={d.peopleNote} />
      </div>

      <Card className="p-5">
        <h2 className="font-semibold">Group health (churn watch)</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {d.health.map((h) => (
            <div key={h.key} className="rounded-2xl border border-slate-100 p-4">
              <Badge tone={HEALTH_BADGE[h.key].tone}>{HEALTH_BADGE[h.key].label}</Badge>
              <p className="mt-2 text-3xl font-bold tabular-nums">{h.groups}</p>
              <p className="text-xs text-slate-500">{h.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">&ldquo;One person logging&rdquo; is the churn signal from the brief: the group has dropped back to one person doing everything. The Groups tab shows which ones.</p>
      </Card>

      <Card className="overflow-x-auto p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Week by week (last 8 weeks, weeks start Monday)</h2>
          <a href="/api/v1/admin/export/weekly.csv" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700"><Download className="size-4" /> CSV</a>
        </div>
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>{['Week of', 'Groups created', 'Friends joined', 'Active people', 'Shared expenses', 'Owed', 'Confirmed paid'].map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {d.weekly.map((w) => (
              <tr key={w.weekStarting}>
                <td className="px-2 py-2.5">{new Date(`${w.weekStarting}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                <td className="px-2 py-2.5 tabular-nums">{w.groupsCreated}</td>
                <td className="px-2 py-2.5 tabular-nums">{w.friendsJoined}</td>
                <td className="px-2 py-2.5 tabular-nums">{w.activePeople}</td>
                <td className="px-2 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 tabular-nums">{w.sharedExpenses}</span>
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(w.sharedExpenses / maxExpenses) * 100}%` }} /></div>
                  </div>
                </td>
                <td className="px-2 py-2.5 tabular-nums">{inr(w.owed)}</td>
                <td className="px-2 py-2.5 tabular-nums">{inr(w.confirmed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
