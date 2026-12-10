'use client';
import { Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { GroupCard } from '@/components/features/GroupCard';
import { Card, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import type { GroupSummary } from '@/lib/types';
import { useApi } from '@/lib/use-api';

export default function GroupsPage() {
  const groups = useApi<{ items: GroupSummary[] }>('/groups');
  return (
    <div>
      <PageHeader
        title="Groups"
        subtitle={groups.data ? `${groups.data.items.length} group${groups.data.items.length === 1 ? '' : 's'}` : undefined}
        action={<Link href="/groups/new" className="flex h-9 items-center gap-1.5 rounded-full bg-brand-600 px-3.5 text-sm font-semibold text-white"><Plus className="size-4" /> New</Link>}
      />
      {groups.loading && !groups.data ? (
        <ListSkeleton rows={4} />
      ) : groups.error ? (
        <Card><ErrorState error={groups.error} onRetry={groups.reload} /></Card>
      ) : groups.data!.items.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="size-6" />} title="Start your first group" description="Groups keep shared costs with the same friends in one place, outing after outing." action={<Link href="/groups/new" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">Create a group</Link>} />
        </Card>
      ) : (
        <div className="space-y-3">{groups.data!.items.map((g) => <GroupCard key={g.id} group={g} />)}</div>
      )}
    </div>
  );
}
