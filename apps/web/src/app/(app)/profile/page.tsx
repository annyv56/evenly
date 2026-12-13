'use client';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ProfileForm } from '@/components/features/ProfileForm';
import { PushSettings } from '@/components/features/PushSettings';
import { Avatar, Badge, Button, Card, PageHeader, SectionHeader, useToast } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { formatMobile } from '@/lib/format';

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();
  const toast = useToast();
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageHeader title="Profile" />
      <Card className="flex items-center gap-4 p-5">
        <Avatar id={user.id} name={user.name ?? '?'} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{user.name ?? 'Add your name'}</p>
          <p className="text-sm text-slate-500">{formatMobile(user.mobile)}</p>
          <Badge tone={user.accountType === 'REGISTERED' ? 'green' : 'neutral'} className="mt-1" icon={<ShieldCheck className="size-3" />}>
            {user.accountType === 'REGISTERED' ? 'Verified account' : 'Guest, verified number'}
          </Badge>
        </div>
      </Card>
      <section>
        <SectionHeader title="Phone notifications" />
        <Card className="p-5">
          <PushSettings />
        </Card>
      </section>
      <section>
        <SectionHeader title="Your details" />
        <Card className="p-5">
          <ProfileForm user={user} showEmail onSaved={(u) => { setUser(u); toast('Profile saved'); }} />
        </Card>
      </section>
      <Button variant="ghost" block icon={<LogOut className="size-4" />} onClick={async () => { await logout(); router.replace('/'); }}>Log out</Button>
      <p className="text-center text-xs text-slate-400">Evenly never holds or transfers money. Payments happen in your own UPI app.</p>
    </div>
  );
}
