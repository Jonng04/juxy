import type { ReactNode } from 'react';
import { Alert, Button, Input, Modal, Select, Space, Typography, message } from 'antd';
import { formatCompactNumber } from '../../../../utils/format';
import type { KiroAccount, KiroModel, ProxyProvider } from '../../../../types';
import { formatAuthMethod, formatExpiryLabel, formatSubscriptionLabel } from '../../utils/account-formatters';

const { Paragraph } = Typography;

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-sm text-slate-700 font-medium break-all">{value || '-'}</div>
    </div>
  );
}

type KiroDetailDialogProps = {
  account: KiroAccount | null;
  proxyProviders: ProxyProvider[];
  editMachineId: string;
  setEditMachineId: (value: string) => void;
  editWeight: number;
  setEditWeight: (value: number) => void;
  editProxyURL: string;
  setEditProxyURL: (value: string) => void;
  editProxyProviderId: string;
  setEditProxyProviderId: (value: string) => void;
  editGroups: string[];
  setEditGroups: (value: string[]) => void;
  overageBusy: boolean;
  loadingModels: boolean;
  detailModels: KiroModel[];
  onClose: () => void;
  onSaveMachineId: () => void;
  onSaveWeight: () => void;
  onSaveProxyURL: () => void;
  onSaveGroups: () => void;
  onToggleOverage: () => void;
  onLoadModels: () => void;
  onRefreshModels: () => void;
};

export function KiroDetailDialog({
  account,
  proxyProviders,
  editMachineId,
  setEditMachineId,
  editWeight,
  setEditWeight,
  editProxyURL,
  setEditProxyURL,
  editProxyProviderId,
  setEditProxyProviderId,
  editGroups,
  setEditGroups,
  overageBusy,
  loadingModels,
  detailModels,
  onClose,
  onSaveMachineId,
  onSaveWeight,
  onSaveProxyURL,
  onSaveGroups,
  onToggleOverage,
  onLoadModels,
  onRefreshModels,
}: KiroDetailDialogProps) {
  return (
    <Modal
      title={account ? `Chi tiết: ${account.email || account.id}` : 'Chi tiết tài khoản'}
      open={!!account}
      onCancel={onClose}
      footer={null}
      width={980}
      styles={{ body: { maxHeight: '72vh', overflowY: 'auto', paddingRight: 8 } }}
      className="accounts-detail-modal"
    >
      {account && (
        <div className="space-y-4 pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <DetailRow label="Email" value={account.email || account.id} />
            <DetailRow label="User ID" value={account.userId || '-'} />
            <DetailRow label="Auth method" value={formatAuthMethod(account.provider || account.authMethod)} />
            <DetailRow label="Region" value={account.region || 'us-east-1'} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800">Machine ID</h4>
                <Button size="small" onClick={onSaveMachineId} type="primary" className="bg-emerald-600">Save</Button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={editMachineId} onChange={(e) => setEditMachineId(e.target.value)} placeholder="UUID" />
                <Button size="small" onClick={async () => {
                  try {
                    const res = await fetch('/generate-machine-id');
                    const data = await res.json();
                    if (data.machineId) setEditMachineId(data.machineId);
                  } catch {
                    message.error('Không tạo được machine id');
                  }
                }}>Generate</Button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800">Weight</h4>
                <Button size="small" onClick={onSaveWeight} type="primary" className="bg-emerald-600">Save</Button>
              </div>
              <Input type="number" min={0} max={10} value={editWeight} onChange={(e) => setEditWeight(Number(e.target.value || 0))} />
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800">Overage</h4>
                <Button size="small" onClick={onToggleOverage} loading={overageBusy} className="bg-slate-700 text-white border-none">Toggle</Button>
              </div>
              <Paragraph className="text-sm text-slate-600 mb-3">{account.overageStatus || 'UNKNOWN'}</Paragraph>
              <Alert type="info" showIcon message="Overage state is synced from backend" description="Nút Toggle chỉ đổi trạng thái ENABLED/DISABLED trong cấu hình account." />
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800">Proxy URL</h4>
                <Button size="small" onClick={onSaveProxyURL} type="primary" className="bg-emerald-600">Save</Button>
              </div>
              <Space direction="vertical" className="w-full">
                <Input value={editProxyURL} onChange={(e) => setEditProxyURL(e.target.value)} placeholder="user:pass@host:port | host:port:user:pass | host:port | socks5://host:port" />
                <Select value={editProxyProviderId || undefined} onChange={(value) => setEditProxyProviderId(value || '')} allowClear placeholder="Chọn proxy provider" options={proxyProviders.map((item) => ({ value: item.id, label: item.name }))} />
              </Space>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 bg-white lg:col-span-2">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800">Groups</h4>
                <Button size="small" onClick={onSaveGroups} type="primary" className="bg-emerald-600">Save</Button>
              </div>
              <Select mode="tags" value={editGroups} onChange={setEditGroups} placeholder="default, vip..." className="w-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <DetailRow label="Subscription" value={formatSubscriptionLabel(account.subscriptionType)} />
            <DetailRow label="Token expiry" value={formatExpiryLabel(account.expiresAt)} />
            <DetailRow label="Main quota" value={`${account.usageCurrent != null ? account.usageCurrent.toFixed(1) : 0} / ${account.usageLimit != null ? account.usageLimit.toFixed(0) : 0}`} />
            <DetailRow label="Reset date" value={account.nextResetDate || '-'} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <DetailRow label="Requests" value={account.requestCount || 0} />
            <DetailRow label="Errors" value={account.errorCount || 0} />
            <DetailRow label="Tokens" value={formatCompactNumber(account.totalTokens || 0)} />
            <DetailRow label="Credits" value={(account.totalCredits || 0).toFixed(2)} />
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h4 className="font-semibold text-slate-800">Models</h4>
              <div className="flex items-center gap-2">
                <Button size="small" onClick={onLoadModels} loading={loadingModels}>Load</Button>
                <Button size="small" onClick={onRefreshModels} loading={loadingModels}>Refresh</Button>
              </div>
            </div>
            <div className="space-y-3">
              {detailModels.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-slate-500">Chưa có model.</div>
              ) : detailModels.map((model, index) => (
                <div key={model.modelId || model.id || index} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="font-semibold text-slate-800">{model.modelId || model.id || '-'}</div>
                  <div className="text-xs text-slate-500 mt-1">{model.description || ''}</div>
                  <div className="text-xs text-slate-500 mt-1">Multiplier: {model.rateMultiplier || 1}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
