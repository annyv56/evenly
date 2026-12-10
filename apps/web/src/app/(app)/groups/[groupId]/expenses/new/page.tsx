'use client';
import { useParams, useRouter } from 'next/navigation';
import { ExpenseForm } from '@/components/features/ExpenseForm';
import { Card, ErrorState, PageHeader, Skeleton, useToast } from '@/components/ui';
import type { GroupDetail } from '@/lib/types';
import { useApi } from '@/lib/use-api';

export default function NewExpensePage() {
  const { groupId } = useParams<{ groupId: string }>();
  const router = useRouter();
  const toast = useToast();
  const group = useApi<GroupDetail>(`/groups/${groupId}`);
  return (
    <div>
      <PageHeader title="Add expense" subtitle={group.data?.name} back={`/groups/${groupId}`} />
      {group.error ? <Card><ErrorState error={group.error} onRetry={group.reload} /></Card> : !group.data ? <Skeleton className="h-96 rounded-3xl" /> : (
        <ExpenseForm
          groupId={groupId}
          members={group.data.members.filter((m) => m.status !== 'LEFT')}
          myMemberId={group.data.myMemberId}
          onSaved={(id) => {
            toast('Expense added');
            router.replace(`/expenses/${id}`);
          }}
        />
      )}
    </div>
  );
}
