import { Briefcase, PartyPopper, Plane, Shapes } from 'lucide-react';
import type { GroupCategory } from '../../types';
import { cn } from '../../lib/format';

export const CATEGORIES: GroupCategory[] = ['Friends', 'Trips', 'Office', 'Other'];

const config: Record<GroupCategory, { icon: typeof Plane; className: string }> = {
  Friends: { icon: PartyPopper, className: 'bg-rose-50 text-rose-600' },
  Trips: { icon: Plane, className: 'bg-sky-50 text-sky-600' },
  Office: { icon: Briefcase, className: 'bg-indigo-50 text-indigo-600' },
  Other: { icon: Shapes, className: 'bg-amber-50 text-amber-600' },
};

export function CategoryIcon({ category, size = 'md' }: { category: GroupCategory; size?: 'sm' | 'md' | 'lg' }) {
  const { icon: Icon, className } = config[category];
  const box = { sm: 'size-9 rounded-xl', md: 'size-11 rounded-2xl', lg: 'size-14 rounded-2xl' }[size];
  const ico = { sm: 'size-4', md: 'size-5', lg: 'size-6' }[size];
  return (
    <span className={cn('flex shrink-0 items-center justify-center', box, className)}>
      <Icon className={ico} />
    </span>
  );
}
