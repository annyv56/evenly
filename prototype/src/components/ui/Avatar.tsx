import type { Member } from '../../types';
import { cn, initials } from '../../lib/format';

const sizes = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-16 text-xl',
};

export function Avatar({ member, size = 'md', className }: { member: Member; size?: keyof typeof sizes; className?: string }) {
  return (
    <span
      title={member.name}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none', member.color, sizes[size], className)}
    >
      {size === 'xs' ? initials(member.name).slice(0, 1) : initials(member.name)}
    </span>
  );
}

export function AvatarStack({ members, max = 4, size = 'sm' }: { members: Member[]; max?: number; size?: 'xs' | 'sm' }) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={size} className="ring-2 ring-white" />
      ))}
      {extra > 0 && (
        <span className={cn('inline-flex items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600 ring-2 ring-white', sizes[size])}>
          +{extra}
        </span>
      )}
    </div>
  );
}
