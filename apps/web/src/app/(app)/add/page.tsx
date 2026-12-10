'use client';
import { ChevronRight, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Card, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import type { GroupSummary } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** Add expense from anywhere: pick the group first (skipped when there's only one). */
export default function AddPage() {
  const router = useRouter();
  const groups = useApi<{ items: GroupSummary[] }>('/groups');
  const only = groups.data?.items.length === 1 ? groups.data.items[0] : null;
  useEffect(() => {
    if (only) router.replace(`/groups/${only.id}/expenses/new`);
  }, [only, router]);

  return (
    <div>
      <PageHeader title="Add expense" subtitle="Which group is it for?" back="/home" />
      {groups.loading || only ? <ListSkeleton rows={3} /> : groups.error ? <Card><ErrorState error={groups.error} onRetry={groups.reload} /></Card> : groups.data!.items.length === 0 ? (
        <Card><EmptyState icon={<Users className="size-6" />} title="Create a group first" description="Expenses are shared within a group of friends." action={<Link href="/groups/new" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">Create a group</Link>} /></Card>
      ) : (
        <Card className="divide-y divide-slate-100 px-4">
          {groups.data!.items.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}/expenses/new`} className="flex items-center gap-3 py-4">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Users className="size-5" /></span>
              <span className="flex-1 font-medium">{g.name}</span>
              <ChevronRight className="size-4 text-slate-300" />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
