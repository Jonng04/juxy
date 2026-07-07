import type { ReactNode } from 'react';

export function InlineBanner({ color, children }: { color: 'green' | 'blue' | 'red'; children: ReactNode }) {
  const styles = {
    green: 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
    blue: 'border-sky-200 bg-sky-50/70 text-sky-800',
    red: 'border-rose-200 bg-rose-50/70 text-rose-700',
  };
  return (
    <div className={`flex items-center gap-2 rounded-2xl border border-dashed px-2.5 py-2 text-[13px] ${styles[color]}`}>
      {children}
    </div>
  );
}

type MethodCardProps = {
  selected: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  description: string;
  recommended?: boolean;
};

export function MethodCard({ selected, onSelect, icon, title, description, recommended }: MethodCardProps) {
  return (
    <button
      onClick={onSelect}
      className={`relative flex w-full items-center gap-2.5 rounded-2xl border border-dashed px-2.5 py-2.5 text-left transition-colors ${
        selected ? 'border-primary-700 bg-primary-50/60' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
      }`}
    >
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${selected ? 'border-primary-200 bg-white text-primary-800' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1 pr-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-bold text-slate-900">{title}</p>
          {recommended && <span className="rounded-full border border-dashed border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">Recommended</span>}
        </div>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      <div className={`absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border transition-colors ${selected ? 'border-primary-700 bg-primary-700' : 'border-slate-300 bg-white'}`}>
        {selected && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M2 5L4 7L8 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </button>
  );
}
