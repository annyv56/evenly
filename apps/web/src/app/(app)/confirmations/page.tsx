'use client';
import { CircleCheckBig } from 'lucide-react';
import { ConfirmPaymentCard, type AwaitingReport } from '@/components/features/ConfirmPaymentCard';
import { Card, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { useApi } from '@/lib/use-api';

export default function ConfirmationsPage() {
  const list = useApi<{ items: AwaitingReport[] }>('/payment-reports/awaiting-my-confirmation');
  return (
    <div>
      <PageHeader title="Confirm payments" subtitle="Payments friends say they've sent you" back="/home" />
      {list.loading && !list.data ? <ListSkeleton rows={2} /> : list.error ? <Card><ErrorState error={list.error} onRetry={list.reload} /></Card> : list.data!.items.length === 0 ? (
        <Card><EmptyState icon={<CircleCheckBig className="size-6" />} title="Nothing to confirm" description="When a friend marks a payment to you as done, it shows up here for you to confirm." /></Card>
      ) : (
        <div className="space-y-3">{list.data!.items.map((r) => <ConfirmPaymentCard key={r.reportId} r={r} onDone={list.reload} />)}</div>
      )}
    </div>
  );
}
