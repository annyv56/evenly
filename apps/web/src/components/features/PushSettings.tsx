'use client';
import { BellOff, BellRing, Share, SquarePlus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, FormError, useToast } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { disablePush, enablePush, loadPushStatus, permission, pushSupport, type PushStatus, type PushSupport } from '@/lib/push';

type State = { support: PushSupport; status: PushStatus | null; blocked: boolean };

function usePush() {
  const [state, setState] = useState<State | null>(null);
  const refresh = useCallback(async () => {
    const support = pushSupport();
    const status = await loadPushStatus().catch(() => null);
    setState({ support, status, blocked: support === 'supported' && permission() === 'denied' });
  }, []);
  useEffect(() => {
    // Browser-only checks (permission, installed app), so they run after the first render.
    void refresh();
  }, [refresh]);
  return { state, refresh };
}

function InstallSteps() {
  return (
    <ol className="mt-2 space-y-1.5 text-sm text-slate-700">
      <li className="flex items-center gap-2"><span className="font-semibold">1.</span> Tap <Share className="size-4" aria-label="Share" /> at the bottom of Safari</li>
      <li className="flex items-center gap-2"><span className="font-semibold">2.</span> Choose <SquarePlus className="size-4" aria-hidden /> <strong>Add to Home Screen</strong></li>
      <li className="flex items-center gap-2"><span className="font-semibold">3.</span> Open Evenly from your home screen and turn notifications on there</li>
    </ol>
  );
}

/** Full controls, for the profile page. */
export function PushSettings() {
  const { state, refresh } = usePush();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!state) return <p className="text-sm text-slate-500">Checking this device…</p>;
  const { support, status, blocked } = state;
  if (!status?.enabled) return <p className="text-sm text-slate-500">Phone notifications aren&apos;t available on this server.</p>;

  const run = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
      void refresh();
    }
  };

  const turnOn = run(async () => {
    const r = await enablePush(status.publicKey!);
    toast(r === 'on' ? 'Notifications are on for this phone' : 'Notifications were not allowed');
  });
  const turnOff = run(async () => {
    await disablePush();
    toast('Notifications are off for this phone');
  });
  const test = run(async () => {
    const r = await api.post<{ delivered: number }>('/push/test');
    toast(r.delivered ? 'Test sent. It should appear in a few seconds.' : "Couldn't reach this phone. Try turning notifications off and on.");
  });

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Get reminders, new expenses and payment updates on this phone, even when Evenly is closed. Free, and no SMS needed.</p>
      {support === 'unsupported' ? (
        <p className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">This browser can&apos;t show notifications. Try Chrome on Android, or Safari on iPhone after adding Evenly to your home screen.</p>
      ) : support === 'needs-install' ? (
        <div className="rounded-2xl bg-amber-50 p-3 text-amber-950">
          <p className="text-sm font-medium">On iPhone, add Evenly to your home screen first:</p>
          <InstallSteps />
        </div>
      ) : blocked ? (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-950">Notifications are blocked for Evenly in this browser. Allow them in the browser&apos;s site settings, then come back here.</p>
      ) : status.thisDevice ? (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium text-brand-800"><BellRing className="size-4" /> On for this phone</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={test} disabled={busy}>Send a test</Button>
            <Button variant="ghost" icon={<BellOff className="size-4" />} onClick={turnOff} disabled={busy}>Turn off</Button>
          </div>
        </div>
      ) : (
        <Button block icon={<BellRing className="size-4" />} onClick={turnOn} disabled={busy}>{busy ? 'Turning on…' : 'Turn on notifications'}</Button>
      )}
      <FormError message={error} />
    </div>
  );
}

const DISMISS_KEY = 'evenly.pushPrompt.dismissed';

/** Small invitation on the notifications page, until it's turned on or dismissed. */
export function PushPrompt() {
  const { state, refresh } = usePush();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISS_KEY) === '1');
  }, []);

  if (!state || dismissed) return null;
  const { support, status, blocked } = state;
  if (!status?.enabled || status.thisDevice || blocked || support === 'unsupported') return null;
  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  return (
    <Card className="relative mb-4 bg-brand-50 p-4 ring-0">
      <button type="button" onClick={dismiss} aria-label="Dismiss" className="absolute right-3 top-3 text-brand-800/60"><X className="size-4" /></button>
      <p className="flex items-center gap-2 pr-6 font-semibold text-brand-900"><BellRing className="size-4" /> Get these on your phone</p>
      {support === 'needs-install' ? (
        <div className="text-brand-950"><InstallSteps /></div>
      ) : (
        <>
          <p className="mt-1 text-sm text-brand-900">Free reminders and payment updates, even when Evenly is closed.</p>
          <Button
            size="sm"
            className="mt-3"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await enablePush(status.publicKey!);
                toast(r === 'on' ? 'Notifications are on for this phone' : 'Notifications were not allowed');
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Could not turn on notifications');
              } finally {
                setBusy(false);
                void refresh();
              }
            }}
          >
            Turn on
          </Button>
        </>
      )}
    </Card>
  );
}
