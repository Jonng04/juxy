import { Button, Checkbox, Divider, Typography } from 'antd';
import { Icon } from '@iconify/react';
import { formatCompactNumber } from '../../../../utils/format';
import type { KiroAccount } from '../../../../types';
import { formatExpiryLabel, formatSubscriptionLabel } from '../../utils/account-formatters';

const { Text } = Typography;

function badgeClassForStatus(account: KiroAccount) {
  const isDisabled = account.enabled === false;
  const isBanned = account.banStatus && account.banStatus !== 'ACTIVE';
  const now = new Date().getTime();
  const isCooldown = (account.quotaCooldownUntil || 0) * 1000 > now;
  if (isDisabled) return { text: 'Disabled', className: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' };
  if (isBanned) return { text: account.banStatus || 'Banned', className: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' };
  if (isCooldown) return { text: 'Cooldown', className: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' };
  return { text: 'Active', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' };
}

function subscriptionTag(account: KiroAccount) {
  const label = formatSubscriptionLabel(account.subscriptionType);
  if (label === 'POWER') return <span className="badge badge-power">POWER</span>;
  if (label === 'PRO_PLUS') return <span className="badge badge-proplus">PRO_PLUS</span>;
  if (label === 'PRO') return <span className="badge badge-pro">PRO</span>;
  return <span className="badge badge-free">FREE</span>;
}

function trialTag(account: KiroAccount) {
  if (account.trialStatus === 'ACTIVE' && account.trialUsageLimit > 0) return <span className="badge badge-trial">Trial</span>;
  return null;
}

function overageTag(account: KiroAccount) {
  const status = (account.overageStatus || '').toUpperCase();
  if (!status) return null;
  const cls = status === 'ENABLED' ? 'badge badge-success' : 'badge badge-warning';
  return <span className={cls}>{status}</span>;
}

function renderWeightBadge(weight?: number) {
  if ((weight || 0) >= 2) return <span className="badge badge-warning">W:{weight}</span>;
  return null;
}

function renderUsageBar(pct?: number, tone = 'primary') {
  const fillClass = pct > 90 ? 'bg-rose-500' : pct > 70 ? 'bg-amber-500' : tone === 'primary' ? 'bg-emerald-500' : 'bg-violet-500';
  return (
    <div className="w-full">
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${fillClass}`} style={{ width: `${Math.min(100, Math.max(0, pct || 0))}%` }} />
      </div>
    </div>
  );
}

type KiroAccountCardProps = {
  account: KiroAccount;
  selected: boolean;
  checkingCredit: boolean;
  onSelect: (accountId: string, checked: boolean) => void;
  onCheckCredit: (accountId: string) => void;
  onRefresh: (accountId: string) => void;
  onOpenDetail: (account: KiroAccount) => void;
  onResolveProfile: (accountId: string) => void;
  onToggleEnabled: (account: KiroAccount) => void;
  onDelete: (accountId: string) => void;
};

export function KiroAccountCard({ account, selected, checkingCredit, onSelect, onCheckCredit, onRefresh, onOpenDetail, onResolveProfile, onToggleEnabled, onDelete }: KiroAccountCardProps) {
  const usagePct = (account.usagePercent || 0) * 100;
  const trialPct = (account.trialUsagePercent || 0) * 100;
  const status = badgeClassForStatus(account);
  const banned = account.banStatus && account.banStatus !== 'ACTIVE';
  const displayEmail = account.email || account.id;

  return (
    <div className={`rounded-2xl border bg-white overflow-hidden transition-all ${selected ? 'border-emerald-300 ring-2 ring-emerald-100' : 'border-slate-200'}`} data-id={account.id}>
      <div className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <Checkbox checked={selected} onChange={(e) => onSelect(account.id, e.target.checked)} className="mt-1" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Text className="font-semibold text-slate-800 text-base block truncate">{displayEmail}</Text>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${account.provider === 'codex' ? 'bg-blue-50 text-blue-700 border-blue-200' : account.provider === 'aws' ? 'bg-orange-50 text-orange-700 border-orange-200' : account.provider === 'antigravity' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                  {(account.provider || 'kiro')}
                </span>
                {subscriptionTag(account)}
                {trialTag(account)}
                {renderWeightBadge(account.weight)}
                {overageTag(account)}
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${status.className}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                  {status.text}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <Button size="small" className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-dashed border-emerald-300 hover:border-emerald-400 font-semibold px-2 py-0.5 rounded-md" icon={<Icon icon="solar:wallet-money-line-duotone" className="text-sm" />} onClick={() => onCheckCredit(account.id)} loading={checkingCredit}>Check</Button>
            <Button size="small" className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 hover:border-indigo-300 font-semibold px-2 py-0.5 rounded-md" icon={<Icon icon="solar:restart-line-duotone" className="text-sm" />} onClick={() => onRefresh(account.id)}>Refresh</Button>
            <Button size="small" className="bg-slate-50 hover:bg-slate-100 text-slate-700 border border-dashed border-slate-300 hover:border-slate-400 font-semibold px-2 py-0.5 rounded-md" icon={<Icon icon="solar:info-square-line-duotone" className="text-sm" />} onClick={() => onOpenDetail(account)}>Detail</Button>
            <Button size="small" className="bg-slate-50 hover:bg-slate-100 text-slate-700 border border-dashed border-slate-300 hover:border-slate-400 font-semibold px-2 py-0.5 rounded-md" icon={<Icon icon="solar:key-line-duotone" className="text-sm" />} onClick={() => onResolveProfile(account.id)}>Profile</Button>
            {!banned && (
              <Button size="small" className={`${account.enabled === false ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 hover:border-emerald-300' : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 hover:border-amber-300'} font-semibold px-2 py-0.5 rounded-md`} icon={account.enabled === false ? <Icon icon="solar:play-line-duotone" className="text-sm" /> : <Icon icon="solar:stop-line-duotone" className="text-sm" />} onClick={() => onToggleEnabled(account)}>
                {account.enabled === false ? 'Enable' : 'Disable'}
              </Button>
            )}
            <Button size="small" className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 font-semibold px-2 py-0.5 rounded-md" icon={<Icon icon="solar:trash-bin-trash-line-duotone" className="text-sm" />} onClick={() => onDelete(account.id)}>Xóa</Button>
          </div>
        </div>

        <Divider className="my-4!" />

        {account.usageLimit > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2 text-xs text-slate-500 font-semibold"><span>Main quota</span><span>{(usagePct || 0).toFixed(1)}%</span></div>
            {renderUsageBar(usagePct, 'primary')}
            <div className="flex items-center justify-between mt-2 text-xs text-slate-500"><span>{account.usageCurrent != null ? account.usageCurrent.toFixed(1) : 0} / {account.usageLimit != null ? account.usageLimit.toFixed(0) : 0}</span><span>{formatExpiryLabel(account.expiresAt)}</span></div>
          </div>
        )}

        {account.trialUsageLimit > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2 text-xs text-slate-500 font-semibold"><span>Trial quota</span><span>{(trialPct || 0).toFixed(1)}%</span></div>
            {renderUsageBar(trialPct, 'violet')}
            <div className="flex items-center justify-between mt-2 text-xs text-slate-500"><span>{account.trialUsageCurrent != null ? account.trialUsageCurrent.toFixed(1) : 0} / {account.trialUsageLimit != null ? account.trialUsageLimit.toFixed(0) : 0}</span><span>{account.trialExpiresAt ? new Date(account.trialExpiresAt * 1000).toLocaleString('vi-VN') : '-'}</span></div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Requests</div><div className="mt-1 text-sm font-bold text-slate-700">{account.requestCount || 0}</div></div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tokens</div><div className="mt-1 text-sm font-bold text-slate-700">{formatCompactNumber(account.totalTokens || 0)}</div></div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Credits</div><div className="mt-1 text-sm font-bold text-slate-700">{(account.totalCredits || 0).toFixed(1)}</div></div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Expiry</div><div className="mt-1 text-sm font-bold text-slate-700">{formatExpiryLabel(account.expiresAt)}</div></div>
        </div>
      </div>
    </div>
  );
}
