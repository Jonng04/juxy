import { Button, Input, Modal, Popconfirm, Select } from 'antd';
import { Icon } from '@iconify/react';
import type { CodexAccount, CreditStatus } from '../../../../types';
import { formatDate } from '../../utils/account-formatters';
import { CodexQuotaPanel } from './codex-quota-panel';
import { PlanBadge } from './codex-badges';

type CodexDetailDialogProps = {
  account: CodexAccount | null;
  credit?: CreditStatus | null;
  checking: boolean;
  onClose: () => void;
  onCopyToken: (token: string) => void;
  onCheck: (accountId: string) => void;
  onResetUsage: (account: CodexAccount) => void;
  onToggle: (account: CodexAccount) => void;
  onDelete: (account: CodexAccount) => void;
  proxyProviders: any[];
  editProxyURL: string;
  editProxyProviderId: string;
  onProxyURLChange: (value: string) => void;
  onProxyProviderIdChange: (value: string) => void;
  onSaveProxy: () => void;
};

export function CodexDetailDialog({
  account,
  credit,
  checking,
  onClose,
  onCopyToken,
  onCheck,
  onResetUsage,
  onToggle,
  onDelete,
  proxyProviders,
  editProxyURL,
  editProxyProviderId,
  onProxyURLChange,
  onProxyProviderIdChange,
  onSaveProxy,
}: CodexDetailDialogProps) {
  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 ring-1 ring-slate-200">
            <img src="/brand/codex.png" alt="Codex" className="h-[18px] w-[18px] shrink-0 rounded-md object-contain" />
          </div>
          <span>{account ? `Chi tiết: ${account.email || account.id}` : 'Chi tiết'}</span>
        </div>
      }
      open={!!account}
      onCancel={onClose}
      footer={null}
      width={760}
      className="accounts-detail-modal"
      styles={{ header: { padding: '12px 10px 0' }, body: { padding: '12px 10px' } }}
    >
      {account && (
        <div className="space-y-4 mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Provider</p>
              <p className="mt-1 text-sm font-medium text-slate-900">OpenAI Codex</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Auth Method</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{account.type || account.authMethod || 'browser'}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Added At</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{formatDate(account.addedAt)}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Last Refresh</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{formatDate(account.lastRefresh)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Plan & Usage visibility</p>
              </div>
              <PlanBadge credit={credit} checking={checking} />
            </div>
            <CodexQuotaPanel credit={credit} />
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Icon icon="solar:shield-network-line-duotone" className="text-lg text-indigo-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Proxy riêng cho tài khoản</p>
                <p className="text-xs text-slate-500">Ưu tiên proxy provider; nếu bỏ trống provider thì dùng proxy URL nhập tay.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr_auto]">
              <Select
                allowClear
                value={editProxyProviderId || undefined}
                placeholder="Chọn proxy provider"
                className="w-full"
                options={proxyProviders.map((provider) => ({
                  value: provider.id,
                  label: `${provider.name || provider.type} ${provider.currentProxyURL ? '• ready' : ''}`,
                }))}
                onChange={(value) => onProxyProviderIdChange(value || '')}
              />
              <Input
                value={editProxyURL}
                disabled={!!editProxyProviderId}
                placeholder="user:pass@host:port | host:port:user:pass | host:port"
                className="font-mono"
                onChange={(event) => onProxyURLChange(event.target.value)}
              />
              <Button type="primary" onClick={onSaveProxy}>Lưu proxy</Button>
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              Hiện tại: <span className="font-mono">{account.proxyProviderId ? `Provider ${account.proxyProviderId}` : account.proxyURL || 'Không dùng proxy riêng'}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <Button icon={<Icon icon="solar:copy-line-duotone" />} onClick={() => onCopyToken(account.accessToken)}>Copy Token</Button>
            <Button icon={<Icon icon="solar:wallet-money-line-duotone" />} onClick={() => onCheck(account.id)} loading={checking}>Check Plan</Button>
            <Popconfirm title="Sử dụng 1 lượt reset usage?" okText="Reset" cancelText="Hủy" onConfirm={() => onResetUsage(account)}>
              <Button className="text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100" icon={<Icon icon="solar:restart-circle-bold-duotone" />}>Reset Usage</Button>
            </Popconfirm>
            <Button
              className={account.enabled === false ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100' : 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100'}
              icon={account.enabled === false ? <Icon icon="solar:play-line-duotone" /> : <Icon icon="solar:pause-line-duotone" />}
              onClick={() => onToggle(account)}
            >
              {account.enabled === false ? 'Resume' : 'Pause'}
            </Button>
            <Popconfirm title="Xóa tài khoản này vĩnh viễn?" okText="Xóa" cancelText="Hủy" onConfirm={() => onDelete(account)}>
              <Button danger icon={<Icon icon="solar:trash-bin-trash-line-duotone" />}>Delete</Button>
            </Popconfirm>
          </div>
        </div>
      )}
    </Modal>
  );
}
