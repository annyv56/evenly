'use client';
import { Download, MessageSquarePlus, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Card, ErrorState, Field, FormError, Select, Skeleton, TextArea, TextInput, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { HEALTH_BADGE, type GroupHealth } from './FunnelTab';

type Status = 'APPROACHED' | 'INTERESTED' | 'DECLINED' | 'SIGNED_UP';
interface Feedback { id: string; person: string; heardOn: string; notes: string }
interface Entry {
  id: string; label: string; contactName: string | null; channel: string; approachedOn: string; status: Status; notes: string | null;
  group: { id: string; name: string; excluded: boolean; joined: number; activeMembers: number; health: GroupHealth } | null;
  signedUp: boolean; moreThanOneActive: boolean; settledWithin7Days: boolean; feedback: Feedback[];
}
interface Outreach {
  channels: string[];
  summary: { approached: number; signedUp: number; moreThanOneActive: number; settledWithin7Days: number; declined: number; groupsWithFeedbackFrom2People: number; feedbackNotes: number };
  items: Entry[];
  groups: { id: string; name: string; createdAt: string; excluded: boolean }[];
}

const STATUS: Record<Status, string> = { APPROACHED: 'Approached', INTERESTED: 'Interested', DECLINED: 'Said no', SIGNED_UP: 'Signed up' };
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const groupOption = (g: Outreach['groups'][number]) => `${g.name} · created ${new Date(g.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}${g.excluded ? ' (test)' : ''}`;
const message = (e: unknown) => (e instanceof ApiError ? e.message : 'Could not save');

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

function AddEntry({ data, onDone }: { data: Outreach; onDone: () => void }) {
  const [f, setF] = useState({ label: '', contactName: '', channel: 'WhatsApp', approachedOn: today(), status: 'APPROACHED' as Status, groupId: '', notes: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/admin/outreach', { ...f, contactName: f.contactName || null, notes: f.notes || null, groupId: f.groupId || null });
      setF({ ...f, label: '', contactName: '', groupId: '', notes: '' });
      onDone();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-5">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <h2 className="font-semibold md:col-span-2">Add a group you approached</h2>
        <Field label="Group" hint='e.g. "College friends, Pune"'>{(id, d) => <TextInput id={id} aria-describedby={d} value={f.label} onChange={set('label')} maxLength={120} />}</Field>
        <Field label="Who you spoke to" optional hint="First name only; no phone numbers">{(id, d) => <TextInput id={id} aria-describedby={d} value={f.contactName} onChange={set('contactName')} maxLength={80} />}</Field>
        <Field label="Channel">{(id) => <Select id={id} value={f.channel} onChange={set('channel')}>{data.channels.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        <Field label="Approached on">{(id) => <TextInput id={id} type="date" value={f.approachedOn} onChange={set('approachedOn')} />}</Field>
        <Field label="Status">{(id) => <Select id={id} value={f.status} onChange={set('status')}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
        <Field label="Their Evenly group" optional hint="Link it once they create one; the rest is filled in from real usage">
          {(id, d) => (
            <Select id={id} aria-describedby={d} value={f.groupId} onChange={set('groupId')}>
              <option value="">Not signed up yet</option>
              {data.groups.map((g) => <option key={g.id} value={g.id}>{groupOption(g)}</option>)}
            </Select>
          )}
        </Field>
        <div className="md:col-span-2">
          <Field label="Notes" optional>{(id) => <TextArea id={id} value={f.notes} onChange={set('notes')} maxLength={2000} placeholder="What you said, how they reacted, why they said no…" />}</Field>
        </div>
        <div className="md:col-span-2"><FormError message={error} /></div>
        <div className="md:col-span-2"><Button type="submit" disabled={busy || !f.label.trim()} icon={<Plus className="size-4" />}>{busy ? 'Saving…' : 'Add to log'}</Button></div>
      </form>
    </Card>
  );
}

function AddFeedback({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ person: '', heardOn: today(), notes: '' });
  const [error, setError] = useState<string | null>(null);
  if (!open) return <Button size="sm" variant="ghost" icon={<MessageSquarePlus className="size-4" />} onClick={() => setOpen(true)}>Add feedback</Button>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post(`/admin/outreach/${entry.id}/feedback`, f);
      setF({ person: '', heardOn: f.heardOn, notes: '' });
      setOpen(false);
      onDone();
    } catch (err) {
      setError(message(err));
    }
  };
  return (
    <form onSubmit={submit} className="mt-3 grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
      <Field label="Person" hint='e.g. "Neha (owed money)"'>{(id, d) => <TextInput id={id} aria-describedby={d} value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} maxLength={80} />}</Field>
      <Field label="Date">{(id) => <TextInput id={id} type="date" value={f.heardOn} onChange={(e) => setF({ ...f, heardOn: e.target.value })} />}</Field>
      <div className="sm:col-span-2">
        <Field label="What changed in how the group handles money?" hint="Write what they said or did, in their words where you can">
          {(id, d) => <TextArea id={id} aria-describedby={d} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={4000} />}
        </Field>
      </div>
      <div className="sm:col-span-2"><FormError message={error} /></div>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={!f.person.trim() || !f.notes.trim()}>Save feedback</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

function EntryCard({ e, data, reload }: { e: Entry; data: Outreach; reload: () => void }) {
  const toast = useToast();
  const patch = async (body: object) => {
    try {
      await api.patch(`/admin/outreach/${e.id}`, body);
      reload();
    } catch (err) {
      toast(message(err));
    }
  };
  const remove = async (path: string, what: string) => {
    if (!window.confirm(`Delete this ${what}?`)) return;
    try {
      await api.delete(path);
      reload();
    } catch (err) {
      toast(message(err));
    }
  };
  return (
    <article aria-label={e.label}>
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{e.label}</h3>
          <p className="text-sm text-slate-500">{e.channel} · {day(e.approachedOn)}{e.contactName && <> · spoke to {e.contactName}</>}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
          <Select aria-label={`Status of ${e.label}`} value={e.status} onChange={(ev) => patch({ status: ev.target.value })} className="h-10 text-sm">
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          </div>
          <div className="w-56">
          <Select aria-label={`Evenly group for ${e.label}`} value={e.group?.id ?? ''} onChange={(ev) => patch({ groupId: ev.target.value || null })} className="h-10 text-sm">
            <option value="">No Evenly group</option>
            {data.groups.map((g) => <option key={g.id} value={g.id}>{groupOption(g)}</option>)}
          </Select>
          </div>
          <button type="button" onClick={() => remove(`/admin/outreach/${e.id}`, 'entry and its feedback')} className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label={`Delete ${e.label}`}>
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone={e.signedUp ? 'green' : 'neutral'}>{e.signedUp ? '✓' : '–'} Signed up</Badge>
        <Badge tone={e.moreThanOneActive ? 'green' : 'neutral'}>{e.moreThanOneActive ? '✓' : '–'} More than 1 active member</Badge>
        <Badge tone={e.settledWithin7Days ? 'green' : 'neutral'}>{e.settledWithin7Days ? '✓' : '–'} Settled within 7 days</Badge>
        {e.group && <Badge tone={HEALTH_BADGE[e.group.health].tone}>{HEALTH_BADGE[e.group.health].label}</Badge>}
        {e.group?.excluded && <Badge tone="warm">Linked group is marked as test</Badge>}
      </div>
      {e.notes && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{e.notes}</p>}
      {e.feedback.length > 0 && (
        <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3">
          {e.feedback.map((f) => (
            <li key={f.id} className="flex items-start justify-between gap-3 text-sm">
              <div>
                <p className="font-medium">{f.person} <span className="font-normal text-slate-500">· {day(f.heardOn)}</span></p>
                <p className="whitespace-pre-line text-slate-700">{f.notes}</p>
              </div>
              <button type="button" onClick={() => remove(`/admin/feedback/${f.id}`, 'feedback note')} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100" aria-label={`Delete feedback from ${f.person}`}>
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2"><AddFeedback entry={e} onDone={reload} /></div>
    </Card>
    </article>
  );
}

export function OutreachTab() {
  const q = useApi<Outreach>('/admin/outreach');
  if (q.error) return <Card><ErrorState error={q.error} onRetry={q.reload} /></Card>;
  if (!q.data) return <Skeleton className="h-80" />;
  const d = q.data;
  const s = d.summary;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">The acquisition log from the brief. Approaches happen outside the app, so add them here; once a group is linked, the rest is filled in from real usage.</p>
        <div className="flex gap-2">
          <a href="/api/v1/admin/export/outreach.csv" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700"><Download className="size-4" /> Acquisition log CSV</a>
          <a href="/api/v1/admin/export/feedback.csv" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700"><Download className="size-4" /> Feedback CSV</a>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Groups approached" value={s.approached} sub={`${s.declined} said no`} />
        <Stat label="Signed up" value={s.signedUp} />
        <Stat label="More than 1 active member" value={s.moreThanOneActive} />
        <Stat label="Settled within 7 days" value={s.settledWithin7Days} />
        <Stat label="Groups with feedback from 2+ people" value={s.groupsWithFeedbackFrom2People} sub={`Brief asks for at least 3 · ${s.feedbackNotes} notes in all`} />
      </div>
      <AddEntry data={d} onDone={q.reload} />
      {d.items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">No groups in the log yet. Add every group you approach, including the ones that say no.</Card>
      ) : (
        <div className="space-y-3">{d.items.map((e) => <EntryCard key={e.id} e={e} data={d} reload={q.reload} />)}</div>
      )}
    </div>
  );
}
