import { ChevronRight, Users } from 'lucide-react';
import Link from 'next/link';
import type { GroupSummary } from '@/lib/types';
import { AvatarStack, Card, NetLabel } from '@/components/ui';

export function GroupCard({ group }: { group: GroupSummary }) {
  return (
    <Link href={`/groups/${group.id}`} className="block rounded-3xl focus-visible:outline-2 focus-visible:outline-brand-500">
      <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Users className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-900">{group.name}</p>
          <div className="mt-1 flex items-center gap-2">
            <AvatarStack people={group.members} />
            <span className="truncate text-xs text-slate-500">{group.memberCount} members</span>
          </div>
        </div>
        <NetLabel net={group.myNet} />
        <ChevronRight className="size-4 shrink-0 text-slate-300" />
      </Card>
    </Link>
  );
}
