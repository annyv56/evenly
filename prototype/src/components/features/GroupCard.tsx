import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Group } from '../../types';
import { useStore } from '../../store/AppStore';
import { useGroupSummary } from '../../store/selectors';
import { AvatarStack, BalanceLabel, Card } from '../ui';
import { CategoryIcon } from './CategoryIcon';

export function GroupCard({ group, compact }: { group: Group; compact?: boolean }) {
  const { memberById } = useStore();
  const { yourNet, expenses } = useGroupSummary(group.id);
  const members = group.memberIds.map(memberById);

  return (
    <Link to={`/groups/${group.id}`} className="block rounded-3xl focus-visible:outline-2 focus-visible:outline-brand-500">
      <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
        <CategoryIcon category={group.category} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-900">{group.name}</p>
          <div className="mt-1 flex items-center gap-2">
            {!compact && <AvatarStack members={members} size="xs" />}
            <span className="truncate text-xs text-slate-500">
              {members.length} members{compact ? ` · ${expenses.length} expenses` : ''}
            </span>
          </div>
        </div>
        <BalanceLabel net={yourNet} />
        <ChevronRight className="size-4 shrink-0 text-slate-300" />
      </Card>
    </Link>
  );
}
