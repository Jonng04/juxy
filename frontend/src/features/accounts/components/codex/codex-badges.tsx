import { Icon } from '@iconify/react';
import type { CodexAccount } from '../../../../types';
import type { CreditStatus } from '../../../../types';

export function StatusBadge({ account }: { account: CodexAccount }) {
  const disabled = account.enabled === false;
  const now = new Date().getTime();
  const isCooldown = (account.quotaCooldownUntil || 0) * 1000 > now;
  
  if (disabled) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold border bg-slate-100 text-slate-500 border-slate-200">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
        Paused
      </span>
    );
  }
  
  if (isCooldown) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold border bg-amber-50 text-amber-700 border-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Cooldown
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Active
    </span>
  );
}

export function PlanBadge({ credit, checking }: { credit?: CreditStatus | null; checking: boolean }) {
  if (checking) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-slate-50 text-slate-500 border border-slate-200">
        <Icon icon="solar:refresh-circle-line-duotone" className="animate-spin text-sm" /> Checking
      </span>
    );
  }
  if (!credit) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-slate-50 text-slate-500 border border-slate-200">
        <Icon icon="solar:clock-circle-line-duotone" /> Not checked
      </span>
    );
  }
  if (credit.error) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200">
        <Icon icon="solar:close-circle-line-duotone" /> Check failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200">
      <Icon icon="solar:check-circle-line-duotone" /> {credit.plan || 'ChatGPT'}
    </span>
  );
}

