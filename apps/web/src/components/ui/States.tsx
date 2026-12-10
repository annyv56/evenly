'use client';
import { CloudOff, LoaderCircle } from 'lucide-react';
import type { ApiError } from '@/lib/api';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-slate-500">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<CloudOff className="size-6" />}
      title={error.status === 404 ? "We couldn't find that" : "Couldn't load this"}
      description={error.message}
      action={onRetry && error.status !== 404 ? <Button variant="secondary" onClick={onRetry}>Try again</Button> : undefined}
    />
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-owe-50 px-4 py-3 text-sm font-medium text-owe-700">
      {message}
    </p>
  );
}
