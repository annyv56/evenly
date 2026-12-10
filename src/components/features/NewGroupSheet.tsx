import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { GroupCategory } from '../../types';
import { firstName } from '../../lib/format';
import { useStore } from '../../store/AppStore';
import { Avatar, Button, Chip, Field, Sheet, TextInput, useToast } from '../ui';
import { CATEGORIES, CategoryIcon } from './CategoryIcon';

export function NewGroupSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { members, currentUserId, createGroup } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<GroupCategory>('Friends');
  const [selected, setSelected] = useState<string[]>([]);
  const [newNames, setNewNames] = useState<string[]>([]);
  const [draftName, setDraftName] = useState('');
  const [errors, setErrors] = useState<{ name?: string; members?: string }>({});

  const friends = members.filter((m) => m.id !== currentUserId);

  const reset = () => {
    setName('');
    setCategory('Friends');
    setSelected([]);
    setNewNames([]);
    setDraftName('');
    setErrors({});
  };
  const close = () => {
    reset();
    onClose();
  };

  const addNewName = () => {
    const n = draftName.trim();
    if (!n) return;
    setNewNames((prev) => [...prev, n]);
    setDraftName('');
  };

  const submit = () => {
    const errs: typeof errors = {};
    if (!name.trim()) errs.name = 'Give your group a name';
    else if (name.trim().length > 40) errs.name = 'Keep it under 40 characters';
    if (selected.length + newNames.length === 0) errs.members = 'Add at least one other person';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const group = createGroup({ name: name.trim(), category, existingMemberIds: selected, newMemberNames: newNames });
    toast(`“${group.name}” created`);
    close();
    navigate(`/groups/${group.id}`);
  };

  return (
    <Sheet open={open} onClose={close} title="New group" footer={<Button block size="lg" onClick={submit}>Create group</Button>}>
      <div className="space-y-5 pt-1">
        <Field label="Group name" error={errors.name}>
          {(id, d) => (
            <TextInput id={id} aria-describedby={d} invalid={!!errors.name} placeholder="e.g. Manali Weekend" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          )}
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Category</p>
          <div role="radiogroup" className="grid grid-cols-4 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={category === c}
                onClick={() => setCategory(c)}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-xs font-medium transition-colors ${category === c ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'}`}
              >
                <CategoryIcon category={c} size="sm" />
                {c}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Members</p>
          <div className="flex flex-wrap gap-2">
            {friends.map((m) => (
              <Chip
                key={m.id}
                selected={selected.includes(m.id)}
                onClick={() => setSelected((s) => (s.includes(m.id) ? s.filter((x) => x !== m.id) : [...s, m.id]))}
                leading={<Avatar member={m} size="sm" />}
              >
                {firstName(m.name)}
              </Chip>
            ))}
            {newNames.map((n, i) => (
              <span key={`${n}-${i}`} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-brand-500 bg-brand-50 pr-2 pl-3.5 text-sm font-medium text-brand-800">
                {n}
                <button type="button" aria-label={`Remove ${n}`} onClick={() => setNewNames((p) => p.filter((_, j) => j !== i))} className="rounded-full p-1 hover:bg-brand-100">
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <TextInput
              placeholder="Add someone new by name"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addNewName();
                }
              }}
              aria-label="New member name"
            />
            <Button variant="secondary" onClick={addNewName} disabled={!draftName.trim()} aria-label="Add member" className="h-12 w-12 shrink-0 px-0">
              <Plus className="size-5" />
            </Button>
          </div>
          {errors.members && <p role="alert" className="mt-1.5 text-xs font-medium text-owe-700">{errors.members}</p>}
          <p className="mt-2 text-xs text-slate-500">You'll be added automatically.</p>
        </div>
      </div>
    </Sheet>
  );
}
