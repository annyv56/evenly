'use client';
import { Check, Copy, MessageCircle, Plus, Send, UserCheck } from 'lucide-react';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { normalizeIndianMobile } from '@evenly/core';
import { Avatar, Button, Card, ErrorState, Field, FormError, PageHeader, SectionHeader, Skeleton, TextInput, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { formatMobile } from '@/lib/format';
import type { GroupDetail, GroupMember } from '@/lib/types';
import { useApi } from '@/lib/use-api';

interface Invitation { url: string; shareText: string; expiresAt: string }

function InviteRow({ groupId, m }: { groupId: string; m: GroupMember }) {
  const toast = useToast();
  const [inv, setInv] = useState<Invitation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      setInv(await api.post<Invitation>(`/groups/${groupId}/invitations`, { memberId: m.id }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    if (!inv) return;
    if (navigator.share) {
      await navigator.share({ text: inv.shareText }).catch(() => undefined);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(inv.shareText)}`, '_blank', 'noopener');
    }
  };
  const copy = async () => {
    if (!inv) return;
    await navigator.clipboard.writeText(inv.shareText).then(() => {
      setCopied(true);
      toast('Invitation copied');
    }).catch(() => setError('Copy failed. Long-press the link below instead.'));
  };

  return (
    <li className="py-4">
      <div className="flex items-center gap-3">
        <Avatar id={m.id} name={m.name} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{m.name}</p>
          <p className="text-xs text-slate-500">{formatMobile(m.mobile)} · not joined yet</p>
        </div>
        {!inv && <Button size="sm" variant="secondary" onClick={create} disabled={busy}>{busy ? '…' : 'Get link'}</Button>}
      </div>
      {inv && (
        <div className="mt-3 space-y-2 pl-13">
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" icon={<Send className="size-4" />} onClick={share}>Share</Button>
            <Button size="sm" variant="outline" icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
          </div>
          <a href={`https://wa.me/?text=${encodeURIComponent(inv.shareText)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm font-medium text-brand-700">
            <MessageCircle className="size-4" /> Send on WhatsApp
          </a>
          <p className="break-all rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">{inv.url}</p>
          <p className="text-xs text-slate-500">Works only for {m.name.split(' ')[0]}&apos;s number. Expires {new Date(inv.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. Getting a new link cancels the old one.</p>
        </div>
      )}
      <div className="pl-13"><FormError message={error} /></div>
    </li>
  );
}

function AddMember({ groupId, onAdded }: { groupId: string; onAdded: () => void }) {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [errors, setErrors] = useState<{ name?: string; mobile?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!name.trim()) errs.name = 'Enter a name';
    if (!normalizeIndianMobile(mobile)) errs.mobile = 'Enter a valid 10-digit mobile number';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/groups/${groupId}/members`, { name: name.trim(), mobile });
      setName('');
      setMobile('');
      onAdded();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Field label="Name" error={errors.name}>{(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!errors.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Aman Verma" />}</Field>
      <Field label="Mobile number" error={errors.mobile}>{(id, d) => <TextInput id={id} aria-describedby={d} type="tel" inputMode="tel" invalid={!!errors.mobile} value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="98765 43210" />}</Field>
      <FormError message={error} />
      <Button type="submit" variant="secondary" block icon={<Plus className="size-4" />} disabled={busy}>Add to group</Button>
    </form>
  );
}

function InvitePage() {
  const { groupId } = useParams<{ groupId: string }>();
  const isNew = useSearchParams().get('new') === '1';
  const group = useApi<GroupDetail>(`/groups/${groupId}`);
  if (group.error) return <><PageHeader title="Invite friends" back={`/groups/${groupId}`} /><Card><ErrorState error={group.error} /></Card></>;
  const g = group.data;
  const invited = g?.members.filter((m) => m.status === 'INVITED') ?? [];
  const joined = g?.members.filter((m) => m.status === 'ACTIVE') ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={isNew ? 'Group created 🎉' : 'Invite friends'} subtitle={g?.name} back={`/groups/${groupId}`} />
      {!g ? <Skeleton className="h-48 rounded-3xl" /> : (
        <>
          <section>
            <SectionHeader title="Send invitations" />
            <Card className="px-4">
              {invited.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Everyone has joined.</p>
              ) : (
                <ul className="divide-y divide-slate-100">{invited.map((m) => <InviteRow key={m.id} groupId={groupId} m={m} />)}</ul>
              )}
            </Card>
            <p className="mt-2 px-1 text-xs text-slate-500">Invitations never include amounts. Each friend sees their balance only after verifying their number.</p>
          </section>
          {g.isCreator && (
            <section>
              <SectionHeader title="Add someone" />
              <Card className="p-5"><AddMember groupId={groupId} onAdded={group.reload} /></Card>
            </section>
          )}
          <section>
            <SectionHeader title="Joined" />
            <Card className="divide-y divide-slate-100 px-4">
              {joined.map((m) => (
                <div key={m.id} className="flex items-center gap-3 py-3">
                  <Avatar id={m.id} name={m.name} size="sm" />
                  <span className="flex-1 text-sm">{m.isMe ? `${m.name} (you)` : m.name}</span>
                  <UserCheck className="size-4 text-brand-600" aria-label="Joined" />
                </div>
              ))}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense><InvitePage /></Suspense>;
}
