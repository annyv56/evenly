import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: ReactNode; back?: boolean | string; action?: ReactNode }) {
  const navigate = useNavigate();
  const goBack = () => (typeof back === 'string' ? navigate(back) : window.history.length > 1 ? navigate(-1) : navigate('/'));
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-4 bg-canvas/90 px-4 pt-4 pb-3 backdrop-blur md:static md:mx-0 md:bg-transparent md:px-0 md:pt-8 md:backdrop-blur-none">
      <div className="flex items-center gap-2">
        {back && (
          <button onClick={goBack} aria-label="Go back" className="-ml-2 rounded-full p-2 text-slate-700 hover:bg-slate-200/60">
            <ArrowLeft className="size-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight md:text-2xl">{title}</h1>
          {subtitle && <div className="text-sm text-slate-500">{subtitle}</div>}
        </div>
        {action}
      </div>
    </header>
  );
}
