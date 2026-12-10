import { avatarColor, cn, initials } from '@/lib/format';

const sizes = { xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-16 text-xl' };

export function Avatar({ id, name, size = 'md', className }: { id: string; name: string; size?: keyof typeof sizes; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold', avatarColor(id), sizes[size], className)}>
      {size === 'xs' ? initials(name).slice(0, 1) : initials(name)}
    </span>
  );
}

export function AvatarStack({ people, max = 4 }: { people: { id: string; name: string }[]; max?: number }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((p) => <Avatar key={p.id} id={p.id} name={p.name} size="xs" className="ring-2 ring-white" />)}
      {extra > 0 && <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-2 ring-white">+{extra}</span>}
    </div>
  );
}
