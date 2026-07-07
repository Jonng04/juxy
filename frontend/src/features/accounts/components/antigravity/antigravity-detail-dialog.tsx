import type { ReactNode } from 'react';
import { Button, Input, Modal, Select, Space, Progress, Alert } from 'antd';
import { formatCompactNumber } from '../../../../utils/format';
import type { AntigravityAccount, ProxyProvider, CreditStatus } from '../../../../types';
import { formatAuthMethod, formatExpiryLabel } from '../../utils/account-formatters';
import { Icon } from '@iconify/react';

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-sm text-slate-700 font-medium break-all">{value || '-'}</div>
    </div>
  );
}

function formatLimitDesc(remainingFraction: number, resetTime?: string, label: string = "weekly") {
  if (remainingFraction >= 1.0) {
    return `Your ${label} limit is fully refreshed.`;
  }
  if (!resetTime) {
    return `You have used some of your ${label} limit.`;
  }
  const diffMs = Date.parse(resetTime) - Date.now();
  if (diffMs <= 0) {
    return `Your ${label} limit is fully refreshed.`;
  }
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 60) {
    return `You have used some of your ${label} limit, it will fully refresh in ${diffMin} minutes.`;
  }
  const diffHr = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (diffHr < 24) {
    return `You have used some of your ${label} limit, it will fully refresh in ${diffHr} hours, ${remMin} minutes.`;
  }
  const diffDay = Math.floor(diffHr / 24);
  const remHr = diffHr % 24;
  return `You have used some of your ${label} limit, it will fully refresh in ${diffDay} days, ${remHr} hours.`;
}

type AntigravityDetailDialogProps = {
  account: AntigravityAccount | null;
  credit?: CreditStatus | null;
  proxyProviders: ProxyProvider[];
  editWeight: number;
  setEditWeight: (value: number) => void;
  editProxyURL: string;
  setEditProxyURL: (value: string) => void;
  editProxyProviderId: string;
  setEditProxyProviderId: (value: string) => void;
  editGroups: string[];
  setEditGroups: (value: string[]) => void;
  loadingModels: boolean;
  detailModels: any[];
  onClose: () => void;
  onSaveWeight: () => void;
  onSaveProxyURL: () => void;
  onSaveGroups: () => void;
  onLoadModels: () => void;
  onRefreshModels: () => void;
};

export function AntigravityDetailDialog({
  account,
  credit,
  proxyProviders,
  editWeight,
  setEditWeight,
  editProxyURL,
  setEditProxyURL,
  editProxyProviderId,
  setEditProxyProviderId,
  editGroups,
  setEditGroups,
  loadingModels,
  detailModels,
  onClose,
  onSaveWeight,
  onSaveProxyURL,
  onSaveGroups,
  onLoadModels,
  onRefreshModels,
}: AntigravityDetailDialogProps) {
  const reqCount = account?.requestCount || 0;
  const tokenCount = account?.totalTokens || 0;

  // Scan live quotas
  const modelsToUse = detailModels.length > 0 ? detailModels : (credit?.models || account?.models || []);

  const quotaModels = modelsToUse.filter(m => m.remainingFraction !== undefined && m.remainingFraction !== null);
  const hasLiveQuotas = quotaModels.length > 0;

  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 ring-1 ring-slate-200">
            <img src="/brand/antigravity.png" alt="Antigravity" className="h-5 w-5 object-contain" />
          </div>
          <span>{account ? `Chi tiết: ${account.email || account.id}` : 'Chi tiết tài khoản'}</span>
        </div>
      }
      open={!!account}
      onCancel={onClose}
      footer={null}
      width={800}
      centered
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto', paddingRight: 8 } }}
      className="accounts-detail-modal"
    >
      {account && (
        <div className="space-y-4 pr-1 mt-4">
          {/* Main Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <DetailRow label="Email / ID" value={account.email || account.id} />
            <DetailRow label="Auth Method" value={formatAuthMethod(account.provider || account.authMethod) || "Google OAuth"} />
            <DetailRow label="Gói Cước (Plan)" value={account.plan || "Antigravity (Gemini Code Assist)"} />
            <DetailRow label="Hạn Token" value={formatExpiryLabel(account.expiresAt)} />
          </div>

          {/* New Live Quota Panel (Cockpit Style) */}
          <div className="rounded-2xl border border-slate-200 p-4 bg-slate-900 text-slate-100">
            <h4 className="font-semibold text-white mb-4 flex items-center gap-1.5 text-sm">
              <Icon icon="solar:shield-warning-line-duotone" className="text-amber-500 text-lg" />
              Gemini & Claude Quotas (Hạn ngạch Google Cloud Code)
            </h4>

            {hasLiveQuotas ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {quotaModels.map((model) => {
                  const percent = Math.round((model.remainingFraction || 0) * 100);
                  return (
                    <div key={model.id} className="border border-slate-700/60 rounded-xl p-4 bg-slate-800/40">
                      <div className="flex items-center gap-1.5 font-bold text-white text-sm mb-3 min-w-0">
                        <span className="truncate" title={model.name || model.id}>{model.name || model.id}</span>
                        <Icon icon="solar:info-circle-line-duotone" className="text-xs text-slate-400 cursor-pointer shrink-0" />
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <div className="min-w-0 flex-1 pr-4">
                          <div className="font-semibold text-slate-200 text-xs">Quota</div>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {formatLimitDesc(model.remainingFraction, model.resetTime, "model")}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-semibold text-xs tabular-nums text-slate-300">{percent}%</span>
                          <Progress
                            type="circle"
                            percent={percent}
                            showInfo={false}
                            width={22}
                            strokeWidth={14}
                            strokeColor={percent > 50 ? '#22c55e' : percent > 20 ? '#eab308' : '#ef4444'}
                            trailColor="#334155"
                            className="align-middle"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center">
                <Alert 
                  type="warning" 
                  showIcon 
                  message="Không có dữ liệu hạn mức trực quan" 
                  description="Tài khoản Standard cá nhân bị Google ẩn/chặn Quota (trả về 403), hoặc danh sách models chưa được tải. Hãy bấm 'Tải danh sách' phía dưới để kiểm tra nếu đây là tài khoản Pro/Enterprise." 
                  className="text-left bg-slate-800 text-slate-300 border-slate-700 [&_.ant-alert-message]:text-white [&_.ant-alert-description]:text-slate-400"
                />
              </div>
            )}
          </div>

          {/* Progress & Usage Statistics */}
          <div className="rounded-2xl border border-slate-200 p-4 bg-white">
            <h4 className="font-semibold text-slate-800 mb-3 flex items-center gap-1.5 text-sm">
              <Icon icon="solar:chart-square-line-duotone" className="text-blue-500 text-lg" />
              Thống kê lượt gọi API của Pool (Local Usage)
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-500">
                  <span>Tổng số lượt Request</span>
                  <span className="font-bold text-slate-700 tabular-nums">{reqCount}</span>
                </div>
                <Progress percent={Math.min(100, (reqCount / 1000) * 100)} showInfo={false} strokeColor="#3b82f6" trailColor="#eff6ff" />
                <span className="text-[10px] text-slate-400">Tỷ lệ tương đối (dựa trên mốc 1K requests)</span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-500">
                  <span>Tổng số Tokens tiêu thụ</span>
                  <span className="font-bold text-slate-700 tabular-nums">{formatCompactNumber(tokenCount)}</span>
                </div>
                <Progress percent={Math.min(100, (tokenCount / 2000000) * 100)} showInfo={false} strokeColor="#8b5cf6" trailColor="#f5f3ff" />
                <span className="text-[10px] text-slate-400">Tỷ lệ tương đối (dựa trên mốc 2M tokens)</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-center pt-3 border-t border-slate-100">
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                <div className="text-[10px] text-slate-400">Lượt Lỗi</div>
                <div className="text-sm font-bold text-rose-600">{account.errorCount || 0}</div>
              </div>
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                <div className="text-[10px] text-slate-400">Project ID</div>
                <div className="text-xs font-mono font-semibold text-slate-600 truncate px-1">{account.projectId || 'N/A'}</div>
              </div>
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                <div className="text-[10px] text-slate-400">Hạn ngạch (Quota)</div>
                <div className="text-xs font-semibold text-purple-600">{hasLiveQuotas ? "Dynamic / Live" : "Hidden / -1"}</div>
              </div>
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                <div className="text-[10px] text-slate-400">Trạng thái</div>
                <div className={`text-xs font-bold ${account.enabled === false ? 'text-slate-400' : 'text-emerald-600'}`}>
                  {account.enabled === false ? 'Tắt' : 'Hoạt động'}
                </div>
              </div>
            </div>
          </div>

          {/* Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                  <Icon icon="solar:scale-line-duotone" className="text-blue-500" />
                  Độ ưu tiên (Weight)
                </h4>
                <Button size="small" onClick={onSaveWeight} type="primary" className="bg-emerald-600">Lưu</Button>
              </div>
              <Input type="number" min={0} max={10} value={editWeight} onChange={(e) => setEditWeight(Number(e.target.value || 0))} />
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                  <Icon icon="solar:server-square-line-duotone" className="text-blue-500" />
                  Cấu hình Proxy
                </h4>
                <Button size="small" onClick={onSaveProxyURL} type="primary" className="bg-emerald-600">Lưu</Button>
              </div>
              <Space direction="vertical" className="w-full">
                <Input value={editProxyURL} onChange={(e) => setEditProxyURL(e.target.value)} placeholder="user:pass@host:port | host:port:user:pass | host:port | socks5://host:port" />
                <Select
                  value={editProxyProviderId || undefined}
                  onChange={(value) => setEditProxyProviderId(value || '')}
                  allowClear
                  placeholder="Chọn proxy provider"
                  options={proxyProviders.map((item) => ({ value: item.id, label: item.name }))}
                  className="w-full"
                />
              </Space>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 bg-white md:col-span-2">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                  <Icon icon="solar:users-group-two-rounded-line-duotone" className="text-blue-500" />
                  Nhóm định tuyến (Groups)
                </h4>
                <Button size="small" onClick={onSaveGroups} type="primary" className="bg-emerald-600">Lưu</Button>
              </div>
              <Select mode="tags" value={editGroups} onChange={setEditGroups} placeholder="default, vip, test..." className="w-full" />
            </div>
          </div>

          {/* Models */}
          <div className="rounded-2xl border border-slate-200 p-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h4 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                <Icon icon="solar:tuning-square-2-line-duotone" className="text-blue-500" />
                Danh sách Models khả dụng
              </h4>
              <div className="flex items-center gap-2">
                <Button size="small" onClick={onLoadModels} loading={loadingModels}>Tải danh sách</Button>
                <Button size="small" onClick={onRefreshModels} loading={loadingModels}>Làm mới</Button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
              {modelsToUse.length === 0 ? (
                <div className="col-span-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-slate-400 text-xs">
                  Chưa tải danh sách model. Hãy bấm "Tải danh sách".
                </div>
              ) : modelsToUse.map((model, index) => (
                <div key={model.modelId || model.id || index} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 flex flex-col justify-center min-h-[95px]">
                  <div>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 mb-1.5">
                      {model.id}
                    </span>
                    <div className="text-xs font-semibold text-slate-700">{model.name || model.id}</div>
                  </div>
                  
                  {model.remainingFraction !== undefined && model.remainingFraction !== null ? (
                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-400">Còn lại:</span>
                        <span className="font-semibold text-slate-700">{Math.round(model.remainingFraction * 100)}%</span>
                      </div>
                      <Progress 
                        percent={Math.round(model.remainingFraction * 100)} 
                        showInfo={false} 
                        strokeColor={model.remainingFraction > 0.5 ? '#10b981' : model.remainingFraction > 0.2 ? '#f59e0b' : '#ef4444'} 
                        trailColor="#e2e8f0" 
                        size="small" 
                      />
                      {model.resetTime && (
                        <div className="text-[9px] text-slate-400 mt-1">
                          Reset lúc: {new Date(model.resetTime).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 mt-1.5">
                      {model.id.includes("thinking") ? "Hỗ trợ Suy nghĩ (Reasoning)" : "Standard Model"}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
