'use client';
import { Bell, BellRing, CircleCheck, CircleX, Hourglass, Receipt, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { PushPrompt } from '@/components/features/PushSettings';
import { Card, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { cn, dayLabel } from '@/lib/format';
import type { NotificationItem } from '@/lib/types';
import { useApi } from '@/lib/use-api';

const icons: Record<string, typeof Bell> = {
  EXPENSE_ADDED: Receipt,
  EXPENSE_UPDATED: Receipt,
  EXPENSE_CANCELLED: Receipt,
  INVITATION_ACCEPTED: UserPlus,
  PAYMENT_REPORTED: Hourglass,
  PAYMENT_CONFIRMED: CircleCheck,
  PAYMENT_REJECTED: CircleX,
  REMINDER: BellRing,
};

export default function NotificationsPage() {
  const list = useApi<{ items: NotificationItem[] }>('/notifications');
  const hasUnread = list.data?.items.some((n) => !n.readAt);
  useEffect(() => {
    // Opening the inbox marks everything read (after it has been displayed once).
    if (hasUnread) void api.post('/notifications/read-all');
  }, [hasUnread]);

  return (
    <div>
      <PageHeader title="Notifications" subtitle="Only you can see these" />
      <PushPrompt />
      {list.loading && !list.data ? <ListSkeleton rows={4} /> : list.error ? <Card><ErrorState error={list.error} onRetry={list.reload} /></Card> : list.data!.items.length === 0 ? (
        <Card><EmptyState icon={<Bell className="size-6" />} title="No notifications yet" description="New expenses, payments and gentle reminders will appear here." /></Card>
      ) : (
        <Card className="divide-y divide-slate-100 px-4">
          {list.data!.items.map((n) => {
            const Icon = icons[n.type] ?? Bell;
            const body = (
              <div className="flex gap-3 py-3.5">
                <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-2xl', n.readAt ? 'bg-slate-100 text-slate-500' : 'bg-brand-50 text-brand-700')}><Icon className="size-[18px]" /></span>
                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm', n.readAt ? 'text-slate-700' : 'font-semibold text-slate-900')}>{n.title}{!n.readAt && <span className="sr-only"> (new)</span>}</p>
                  <p className="mt-0.5 text-sm text-slate-500">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{dayLabel(n.createdAt)}</p>
                </div>
              </div>
            );
            return n.link ? <Link key={n.id} href={n.link} className="block">{body}</Link> : <div key={n.id}>{body}</div>;
          })}
        </Card>
      )}
    </div>
  );
}
