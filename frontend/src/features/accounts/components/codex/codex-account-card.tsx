import { Divider, Popconfirm } from 'antd';
import { Icon } from '@iconify/react';
import type { CodexAccount, CreditStatus } from '../../../../types';
import { formatCompactNumber } from '../../../../utils/format';
import { compactId, formatSyncTime } from '../../utils/account-formatters';
import { CodexQuotaPanel } from './codex-quota-panel';
import { PlanBadge, StatusBadge } from './codex-badges';

type CodexAccountCardProps = {
  account: CodexAccount;
  credit?: CreditStatus | null;
  checking: boolean;
  onCheck: (accountId: string) => void;
  onOpenDetail: (account: CodexAccount) => void;
  onResetUsage: (account: CodexAccount) => void;
  onToggle: (account: CodexAccount) => void;
  onDelete: (account: CodexAccount) => void;
};

export function CodexAccountCard({ account, credit, checking, onCheck, onOpenDetail, onResetUsage, onToggle, onDelete }: CodexAccountCardProps) {
    const isRefreshing = checking;
    const disabled = account.enabled === false;
    const displayEmail = account.email || account.id;

    return (
      <div className={`rounded-2xl border bg-white overflow-hidden transition-all border-slate-200 ${disabled ? 'opacity-70' : ''}`}>
        <div className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100/90 ring-1 ring-slate-200">
                <img src="/brand/codex.png" alt="Codex" className="h-6 w-6 shrink-0 rounded-md object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-800 text-base block truncate">{displayEmail}</span>
                  <span className="text-xs font-mono text-slate-400 mt-0.5">{compactId(account.id)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                    account.provider === 'codex' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                    account.provider === 'aws' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                    account.provider === 'antigravity' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                    'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {(account.provider || 'codex')}
                  </span>
                  <StatusBadge account={account} />
                  <PlanBadge credit={credit} checking={isRefreshing} />
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                    isRefreshing
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : credit?.checkedAt
                        ? 'bg-slate-50 text-slate-600 border-slate-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    <Icon
                      icon={isRefreshing ? 'solar:refresh-circle-line-duotone' : 'solar:clock-circle-line-duotone'}
                      className={isRefreshing ? 'animate-spin' : ''}
                    />
                    {isRefreshing ? 'Refreshing' : credit?.checkedAt ? `Synced ${formatSyncTime(credit.checkedAt)}` : 'Pending'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
              <button
                type="button"
                onClick={() => onCheck(account.id)}
                disabled={isRefreshing}
                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-primary-200 hover:bg-slate-100 hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon icon="solar:wallet-money-line-duotone" className={`text-sm ${isRefreshing ? 'animate-pulse' : ''}`} />
                Check
              </button>
              <button
                type="button"
                onClick={() => onOpenDetail(account)}
                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-primary-200 hover:bg-slate-100 hover:text-primary-600"
              >
                <Icon icon="solar:info-square-line-duotone" className="text-sm" />
                Detail
              </button>
              {credit?.resetCreditsAvailable != null && credit.resetCreditsAvailable > 0 && (
                <Popconfirm title="Sử dụng 1 lượt reset usage?" okText="Xác nhận" cancelText="Hủy" onConfirm={() => onResetUsage(account)}>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-100"
                  >
                    <Icon icon="solar:restart-circle-line-duotone" className="text-sm" />
                    Reset
                  </button>
                </Popconfirm>
              )}
              <button
                type="button"
                onClick={() => onToggle(account)}
                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-primary-200 hover:bg-slate-100 hover:text-primary-600"
              >
                <Icon icon={disabled ? 'solar:play-line-duotone' : 'solar:pause-line-duotone'} className="text-sm" />
                {disabled ? 'Resume' : 'Pause'}
              </button>
              <Popconfirm title="Xóa tài khoản vĩnh viễn?" okText="Xóa" cancelText="Hủy" onConfirm={() => onDelete(account)}>
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded-md border border-dashed border-red-300 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 transition-colors hover:border-red-400 hover:bg-red-100 hover:text-red-700"
                >
                  <Icon icon="solar:trash-bin-trash-line-duotone" className="text-sm" />
                  Xóa
                </button>
              </Popconfirm>
            </div>
          </div>

          <Divider className="my-4" />

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Requests</div>
              <div className="mt-1 text-sm font-bold text-slate-700">{account.requestCount || 0}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tokens</div>
              <div className="mt-1 text-sm font-bold text-slate-700">{formatCompactNumber(account.totalTokens || 0)}</div>
            </div>
          </div>

          <div className="mb-2">
            <CodexQuotaPanel credit={credit} />
          </div>
        </div>
      </div>
    );
}