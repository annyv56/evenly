'use client';
import { Camera, CircleAlert, LoaderCircle, ScanLine, Sparkles, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Card } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { ReceiptDraft } from '@/lib/types';
import { useApi } from '@/lib/use-api';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_EDGE = 2000;

/**
 * Re-encodes a photo as JPEG at most 2000px on its longest side. Keeps uploads small and
 * drops EXIF metadata (including GPS location) before anything leaves the phone.
 */
async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.85));
}

interface Props {
  groupId: string;
  onDraft: (draft: ReceiptDraft) => void;
}

/** Optional first step of "Add expense". The AI only suggests values; the person reviews and saves. */
export function ReceiptScanner({ groupId, onDraft }: Props) {
  const availability = useApi<{ enabled: boolean }>('/receipts/availability');
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'reading' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  if (!availability.data?.enabled) return null;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setState('reading');
    try {
      const isPdf = file.type === 'application/pdf';
      const body: Blob = isPdf ? file : await shrinkImage(file).catch(() => file);
      if (body.size > MAX_BYTES) throw new ApiError(400, 'FILE_TOO_LARGE', 'That file is over 5 MB. Try a smaller photo.');
      const form = new FormData();
      form.append('file', body, isPdf ? 'receipt.pdf' : 'receipt.jpg');
      const { draft } = await api.upload<{ draft: ReceiptDraft }>(`/groups/${groupId}/receipts/extract`, form);
      setWarnings(draft.warnings);
      setState('done');
      onDraft(draft);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't read that file. You can enter the details yourself.");
      setState('idle');
    } finally {
      if (input.current) input.current.value = '';
    }
  };

  return (
    <Card className="p-4">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => pick(e.target.files?.[0])} />
      {state === 'done' ? (
        <div role="status">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Sparkles className="size-[18px]" /></span>
            <div className="flex-1">
              <p className="text-sm font-semibold">Filled in from your receipt</p>
              <p className="text-sm text-slate-600">AI can misread bills. Check every value against the receipt before saving. Who paid and who shares it is up to you.</p>
            </div>
            <button type="button" onClick={() => { setState('idle'); setWarnings([]); }} aria-label="Dismiss" className="rounded-full p-1 text-slate-400 hover:bg-slate-100"><X className="size-4" /></button>
          </div>
          {warnings.length > 0 && (
            <ul className="mt-3 space-y-1.5 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
              {warnings.map((w) => <li key={w} className="flex gap-2"><CircleAlert className="mt-0.5 size-4 shrink-0" />{w}</li>)}
            </ul>
          )}
          <button type="button" onClick={() => input.current?.click()} className="mt-3 text-sm font-medium text-brand-700">Scan a different receipt</button>
        </div>
      ) : (
        <button type="button" disabled={state === 'reading'} onClick={() => input.current?.click()} className="flex w-full items-center gap-3 text-left disabled:opacity-70">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            {state === 'reading' ? <LoaderCircle className="size-5 animate-spin" /> : <ScanLine className="size-5" />}
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">{state === 'reading' ? 'Reading your receipt…' : 'Scan a receipt'}</span>
            <span className="block text-xs text-slate-500">{state === 'reading' ? 'This can take a few seconds.' : 'Optional. Fills in the name, amount and date for you to check.'}</span>
          </span>
          {state === 'idle' && <Camera className="size-5 text-slate-400" />}
        </button>
      )}
      {error && <p role="alert" className="mt-3 flex gap-2 text-sm text-owe-600"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</p>}
    </Card>
  );
}
