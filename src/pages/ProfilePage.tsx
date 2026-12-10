import { ChevronRight, CircleHelp, Coins, LogOut, Mail, Pencil, Shield, Smartphone } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Avatar, Button, Card, Field, PageHeader, SectionHeader, Select, Sheet, TextInput, Toggle, useToast } from '../components/ui';
import { CURRENCIES } from '../lib/format';
import { useStore } from '../store/AppStore';
import type { CurrencyCode, NotificationPrefs, Profile } from '../types';

export function ProfilePage() {
  const { profile, preferences, updatePreferences, memberById, currentUserId } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  const setNotif = (key: keyof NotificationPrefs, value: boolean) =>
    updatePreferences({ ...preferences, notifications: { ...preferences.notifications, [key]: value } });

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" />

      <Card className="flex items-center gap-4 p-5">
        <Avatar member={memberById(currentUserId)} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{profile.name}</p>
          <p className="truncate text-sm text-slate-500">{profile.email}</p>
          <p className="text-sm text-slate-500">{profile.phone}</p>
        </div>
        <Button variant="secondary" size="sm" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
          Edit
        </Button>
      </Card>

      <section>
        <SectionHeader title="Preferences" />
        <Card className="p-5">
          <Field label="Preferred currency" hint="Used to display amounts. Evenly doesn't convert between currencies.">
            {(id, d) => (
              <div className="relative">
                <Coins className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-slate-400" />
                <Select
                  id={id}
                  aria-describedby={d}
                  className="pl-11"
                  value={preferences.currency}
                  onChange={(e) => {
                    updatePreferences({ ...preferences, currency: e.target.value as CurrencyCode });
                    toast('Currency updated');
                  }}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.symbol} · {c.label} ({c.code})
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </Field>
        </Card>
      </section>

      <section>
        <SectionHeader title="Notifications" />
        <Card className="divide-y divide-slate-100 px-5">
          <Toggle label="New expenses" description="When someone adds an expense that includes you" checked={preferences.notifications.newExpenses} onChange={(v) => setNotif('newExpenses', v)} />
          <Toggle label="Settlement updates" description="When a payment is marked or confirmed" checked={preferences.notifications.settlementUpdates} onChange={(v) => setNotif('settlementUpdates', v)} />
          <Toggle label="Group invites" description="When you're added to a new group" checked={preferences.notifications.groupInvites} onChange={(v) => setNotif('groupInvites', v)} />
          <Toggle label="Monthly summary" description="A quiet recap of your shared spending" checked={preferences.notifications.monthlySummary} onChange={(v) => setNotif('monthlySummary', v)} />
        </Card>
      </section>

      <section>
        <SectionHeader title="Account" />
        <Card className="divide-y divide-slate-100 px-2">
          <Row icon={<Mail className="size-5" />} label="Email & phone" onClick={() => setEditing(true)} />
          <Row icon={<Shield className="size-5" />} label="Privacy" onClick={() => toast('Privacy settings coming soon')} />
          <Row icon={<Smartphone className="size-5" />} label="Linked devices" onClick={() => toast('Device management coming soon')} />
          <Row icon={<CircleHelp className="size-5" />} label="Help & feedback" onClick={() => toast('Thanks — help centre coming soon')} />
        </Card>
      </section>

      <Button variant="ghost" block icon={<LogOut className="size-4" />} onClick={() => toast("You're in a prototype — nowhere to log out to")}>
        Log out
      </Button>
      <p className="text-center text-xs text-slate-400">Evenly prototype · v0.1</p>

      {editing && <EditProfileSheet profile={profile} onClose={() => setEditing(false)} />}
    </div>
  );
}

function Row({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3.5 text-left hover:bg-slate-50">
      <span className="text-slate-500">{icon}</span>
      <span className="flex-1 text-[15px] font-medium text-slate-800">{label}</span>
      <ChevronRight className="size-4 text-slate-300" />
    </button>
  );
}

function EditProfileSheet({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const { updateProfile } = useStore();
  const toast = useToast();
  const [form, setForm] = useState(profile);
  const [errors, setErrors] = useState<Partial<Record<keyof Profile, string>>>({});

  const save = () => {
    const e: typeof errors = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email address';
    if (form.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a valid phone number';
    setErrors(e);
    if (Object.keys(e).length) return;
    updateProfile({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() });
    toast('Profile updated');
    onClose();
  };

  const field = (key: keyof Profile, label: string, type = 'text') => (
    <Field label={label} error={errors[key]}>
      {(id, d) => (
        <TextInput id={id} aria-describedby={d} type={type} invalid={!!errors[key]} value={form[key]} onChange={(ev) => setForm({ ...form, [key]: ev.target.value })} />
      )}
    </Field>
  );

  return (
    <Sheet open onClose={onClose} title="Edit profile" footer={<Button block size="lg" onClick={save}>Save changes</Button>}>
      <div className="space-y-4 pt-1">
        {field('name', 'Full name')}
        {field('email', 'Email', 'email')}
        {field('phone', 'Phone', 'tel')}
      </div>
    </Sheet>
  );
}
