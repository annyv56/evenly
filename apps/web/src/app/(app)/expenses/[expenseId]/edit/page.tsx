'use client';
import { useParams, useRouter } from 'next/navigation';
import { ExpenseForm } from '@/components/features/ExpenseForm';
import { Card, ErrorState, PageHeader, Skeleton, useToast } from '@/components/ui';
import type { ExpenseDetail, GroupDetail } from '@/lib/types';
import { useApi } from '@/lib/use-api';

export default function EditExpensePage() {
  const { expenseId } = useParams<{ expenseId: string }>();
  const router = useRouter();
  const toast = useToast();
  const expense = useApi<ExpenseDetail>(`/expenses/${expenseId}`);
  const group = useApi<GroupDetail>(expense.data ? `/groups/${expense.data.group.id}` : null);
  const err = expense.error ?? group.error;
  return (
    <div>
      <PageHeader title="Edit expense" back={`/expenses/${expenseId}`} />
      {err ? <Card><ErrorState error={err} /></Card> : !expense.data || !group.data ? <Skeleton className="h-96 rounded-3xl" /> : !expense.data.canEdit ? (
        <Card className="p-5 text-sm text-slate-600">You can&apos;t edit this expense.</Card>
      ) : (
        <>
          <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Everyone whose amount changes will be notified privately.</p>
          <ExpenseForm
            groupId={group.data.id}
            members={group.data.members.filter((m) => m.status !== 'LEFT')}
            myMemberId={group.data.myMemberId}
            existing={expense.data}
            onSaved={() => {
              toast('Expense updated');
              router.replace(`/expenses/${expenseId}`);
            }}
          />
        </>
      )}
    </div>
  );
}
