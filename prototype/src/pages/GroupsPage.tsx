import { Plus, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES } from '../components/features/CategoryIcon';
import { GroupCard } from '../components/features/GroupCard';
import { NewGroupSheet } from '../components/features/NewGroupSheet';
import { Button, Card, Chip, EmptyState, ListSkeleton, PageHeader } from '../components/ui';
import { useSimulatedLoading } from '../lib/useSimulatedLoading';
import { useStore } from '../store/AppStore';
import type { GroupCategory } from '../types';

export function GroupsPage() {
  const { groups } = useStore();
  const loading = useSimulatedLoading();
  const [filter, setFilter] = useState<GroupCategory | 'All'>('All');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const visible = groups.filter(
    (g) => (filter === 'All' || g.category === filter) && g.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        title="Groups"
        subtitle={`${groups.length} groups`}
        action={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
            New
          </Button>
        }
      />

      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search groups"
          aria-label="Search groups"
          className="h-11 w-full rounded-full border border-slate-200 bg-white pr-4 pl-10 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none"
        />
      </div>

      <div role="radiogroup" aria-label="Filter by category" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(['All', ...CATEGORIES] as const).map((c) => (
          <Chip key={c} role="radio" selected={filter === c} onClick={() => setFilter(c)}>
            {c}
          </Chip>
        ))}
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : visible.length === 0 ? (
        <Card>
          {groups.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="Start your first group"
              description="Groups keep shared costs for a trip, home or team in one place."
              action={<Button onClick={() => setOpen(true)}>Create a group</Button>}
            />
          ) : (
            <EmptyState
              icon={<Search className="size-6" />}
              title="No groups found"
              description="Try a different name or category."
              action={
                <Button variant="secondary" onClick={() => { setFilter('All'); setQuery(''); }}>
                  Clear filters
                </Button>
              }
            />
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((g) => (
            <GroupCard key={g.id} group={g} />
          ))}
        </div>
      )}

      <NewGroupSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
