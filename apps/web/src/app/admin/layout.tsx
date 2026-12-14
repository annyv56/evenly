import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Evenly admin', robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-6xl px-4 py-6 sm:px-6">{children}</div>;
}
