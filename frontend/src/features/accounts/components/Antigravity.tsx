import { useEffect, useMemo, useState } from 'react';
import { Card, Empty, Spin, message, Popconfirm, Progress, Tooltip, Input } from 'antd';
import { Icon } from '@iconify/react';
import { useAccountStore } from '../../../lib/stores/useAccountStore';
import AntigravityOAuthDialog from './antigravity/antigravity-oauth-dialog';
import { AntigravityDetailDialog } from './antigravity/antigravity-detail-dialog';
import { API_URL } from '../../../lib/api';
import type { AntigravityAccount } from '../../../types';
import { timeAgo, formatReset } from '../../../utils/format';

function compactId(id: string) {
  if (!id) return '';
  return id.length > 8 ? `${id.slice(0, 4)}...${id.slice(-4)}` : id;
}

export default function Antigravity() {
  const {
    accounts,
    loadingAccounts,
    credits,
    checkingCredit,
    loadAccounts,
    checkCredit,
    deleteAccount,
    updateAccount,
    fetchModels,
    refreshModels,
    proxyProviders,
  } = useAccountStore();

  const [oauthOpen, setOauthOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [checkingAll, setCheckingAll] = useState(false);

  const [detailAccount, setDetailAccount] = useState<AntigravityAccount | null>(null);
  const [detailModels, setDetailModels] = useState<any[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);

  const [editWeight, setEditWeight] = useState(0);
  const [editProxyURL, setEditProxyURL] = useState('');
  const [editProxyProviderId, setEditProxyProviderId] = useState('');
  const [editGroups, setEditGroups] = useState<string[]>([]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const antigravityAccounts = useMemo(() => {
    const all = accounts.filter((a): a is AntigravityAccount => a.provider === 'antigravity');
    const kw = keyword.trim().toLowerCase();
    if (!kw) return all;
    return all.filter(a => `${a.email || ''} ${a.id || ''}`.toLowerCase().includes(kw));
  }, [accounts, keyword]);

  const handleOauthSuccess = () => {
    setOauthOpen(false);
    loadAccounts();
    message.success('Đã thêm tài khoản Antigravity!');
  };

  const handleCheckAll = async () => {
    setCheckingAll(true);
    for (const acc of antigravityAccounts) {
      await checkCredit(acc.id);
    }
    setCheckingAll(false);
    message.success('Đã làm mới thông tin tất cả tài khoản');
  };

  const handleToggle = async (account: AntigravityAccount) => {
    const newEnabled = account.enabled === false;
    try {
      const res = await fetch(`${API_URL}/accounts/${account.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: newEnabled }),
      });
      if (!res.ok) throw new Error();
      await loadAccounts();
      message.success(newEnabled ? 'Đã bật tài khoản' : 'Đã tắt tài khoản');
    } catch {
      message.error('Không thể cập nhật trạng thái tài khoản');
    }
  };

  const handleDelete = async (account: AntigravityAccount) => {
    await deleteAccount(account.id);
    message.success('Đã xoá tài khoản Antigravity');
  };

  // Load settings when opening Detail dialog
  useEffect(() => {
    if (detailAccount) {
      setEditWeight(detailAccount.weight ?? 0);
      setEditProxyURL(detailAccount.proxyURL ?? '');
      setEditProxyProviderId(detailAccount.proxyProviderId ?? '');
      setEditGroups(detailAccount.groups ?? []);
      setDetailModels(detailAccount.models ?? []);
    } else {
      setDetailModels([]);
    }
  }, [detailAccount]);

  const handleOpenDetail = (account: AntigravityAccount) => {
    setDetailAccount(account);
  };

  const handleSaveWeight = async () => {
    if (!detailAccount) return;
    try {
      await updateAccount(detailAccount.id, { weight: editWeight });
      message.success('Đã cập nhật độ ưu tiên!');
    } catch {
      message.error('Lỗi khi cập nhật độ ưu tiên');
    }
  };

  const handleSaveProxyURL = async () => {
    if (!detailAccount) return;
    try {
      await updateAccount(detailAccount.id, {
        proxyURL: editProxyURL,
        proxyProviderId: editProxyProviderId || (null as any),
      });
      message.success('Đã cập nhật proxy!');
    } catch {
      message.error('Lỗi khi cập nhật proxy');
    }
  };

  const handleSaveGroups = async () => {
    if (!detailAccount) return;
    try {
      await updateAccount(detailAccount.id, { groups: editGroups });
      message.success('Đã cập nhật nhóm routing!');
    } catch {
      message.error('Lỗi khi cập nhật nhóm routing');
    }
  };

  const handleLoadModels = async () => {
    if (!detailAccount) return;
    setLoadingModels(true);
    try {
      const res = await fetchModels(detailAccount.id);
      if (res.success && res.models) {
        setDetailModels(res.models);
        const updatedAcc = accounts.find(a => a.id === detailAccount.id);
        if (updatedAcc) {
          setDetailAccount(updatedAcc as AntigravityAccount);
        }
      }
    } catch {
      message.error('Không thể tải danh sách model');
    } finally {
      setLoadingModels(false);
    }
  };

  const handleRefreshModels = async () => {
    if (!detailAccount) return;
    setLoadingModels(true);
    try {
      const res = await refreshModels(detailAccount.id);
      if (res.success && res.models) {
        setDetailModels(res.models);
        const updatedAcc = accounts.find(a => a.id === detailAccount.id);
        if (updatedAcc) {
          setDetailAccount(updatedAcc as AntigravityAccount);
        }
        message.success('Đã làm mới danh sách model!');
      }
    } catch {
      message.error('Lỗi khi làm mới danh sách model');
    } finally {
      setLoadingModels(false);
    }
  };

  const copyText = (text: string, label: string) => {
    if (!text) return message.warning(`Không có ${label}`);
    navigator.clipboard.writeText(text).then(() => message.success(`Đã copy ${label}!`));
  };

  return (
    <div className="flex flex-col gap-4 w-full h-full p-1">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 ring-1 ring-slate-200 shrink-0">
            <img src="/brand/antigravity.png" alt="Antigravity" className="h-6 w-6 object-contain" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800 m-0">Antigravity Accounts</h2>
            <p className="text-xs text-slate-400 m-0">Quản lý tài khoản Google Cloud Code Assist</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3 lg:justify-center max-w-md">
          <div className="w-full sm:w-72 shrink-0">
            <Input
              placeholder="Tìm email / ID..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              allowClear
              prefix={<Icon icon="solar:magnifer-linear" className="text-slate-400 text-lg mr-1" />}
              className="rounded-lg py-1.5"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-2 sm:mt-0 shrink-0">
          <button
            type="button"
            className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-dashed border-primary-800 bg-white px-4 text-[13px] font-semibold text-primary-800 transition-colors duration-200 hover:border-primary-400 hover:bg-primary-50 hover:text-primary-900 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleCheckAll}
            disabled={antigravityAccounts.length === 0 || checkingAll}
          >
            <Icon icon="solar:refresh-circle-line-duotone" className={checkingAll ? 'animate-spin text-[20px]' : 'text-[20px]'} />
            <span>Check plans</span>
          </button>
          <button
            type="button"
            className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-dashed border-primary-800 bg-primary-900 px-5 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-primary-700"
            onClick={() => setOauthOpen(true)}
          >
            <Icon icon="solar:add-circle-line-duotone" className="text-[20px]" />
            <span>Thêm tài khoản</span>
          </button>
        </div>
      </div>

      {/* Grid List */}
      {loadingAccounts && antigravityAccounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 py-20">
          <Spin size="large" />
          <span className="text-sm text-slate-400 mt-4">Đang tải danh sách tài khoản...</span>
        </div>
      ) : antigravityAccounts.length === 0 ? (
        <Card className="rounded-2xl border-2 border-dashed border-slate-200 bg-white py-12 flex justify-center items-center text-center">
          <Empty description={<span className="text-sm text-slate-400">Không tìm thấy tài khoản Antigravity nào.</span>} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {antigravityAccounts.map((account) => {
            const checking = checkingCredit[account.id];
            const credit = credits[account.id];
            const disabled = account.enabled === false;
            const isBanned = account.banStatus === 'BANNED';
            const now = new Date().getTime();
            const isCooldown = (account.quotaCooldownUntil || 0) * 1000 > now;

            return (
              <div
                key={account.id}
                className={`rounded-2xl border-2 border-dashed bg-white overflow-hidden transition-all duration-200 ${
                  disabled ? 'border-slate-200 opacity-60' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start justify-between">
                    <div className="flex items-start gap-3 min-w-0 w-full">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
                        <img src="/brand/antigravity.png" alt="Antigravity" className="h-5 w-5 object-contain" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-800 text-sm truncate max-w-[150px] xs:max-w-[200px] sm:max-w-[160px] md:max-w-[220px] lg:max-w-none" title={account.email}>
                            {account.email || 'Google Account'}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded">
                            {compactId(account.id)}
                          </span>
                        </div>
                        
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {/* Provider Badge */}
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-blue-50 text-blue-600 border border-blue-100">
                            Antigravity
                          </span>
                          {/* Enable/Disable Badge */}
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider border ${
                            disabled 
                              ? 'bg-slate-50 text-slate-400 border-slate-200' 
                              : isBanned 
                                ? 'bg-rose-50 text-rose-600 border-rose-100' 
                                : isCooldown
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                          }`}>
                            {disabled ? 'Tắt' : isBanned ? 'Banned' : isCooldown ? 'Cooldown' : 'Hoạt động'}
                          </span>
                          {/* Plan Badge */}
                          {(credit?.plan || account.plan) && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold bg-purple-50 text-purple-600 border border-purple-100">
                              {credit?.plan || account.plan}
                            </span>
                          )}
                          {/* Sync Time Badge */}
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold border ${
                            checking
                              ? 'bg-blue-50 text-blue-600 border-blue-100'
                              : (credit?.checkedAt || account.lastRefresh)
                                ? 'bg-slate-50 text-slate-500 border-slate-200'
                                : 'bg-amber-50 text-amber-600 border-amber-100'
                          }`}>
                            <Icon
                              icon={checking ? 'solar:refresh-circle-line-duotone' : 'solar:clock-circle-line-duotone'}
                              className={checking ? 'animate-spin' : ''}
                            />
                            {checking 
                              ? 'Check...' 
                              : (credit?.checkedAt || account.lastRefresh)
                                ? timeAgo(credit?.checkedAt || (typeof account.lastRefresh === 'number' ? account.lastRefresh : Date.parse(account.lastRefresh as string))) 
                                : 'Chưa check'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                      <Tooltip title="Chi tiết tài khoản">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(account)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                          <Icon icon="solar:info-square-line-duotone" className="text-sm" />
                        </button>
                      </Tooltip>

                      <Tooltip title="Check status/credit">
                        <button
                          type="button"
                          onClick={() => checkCredit(account.id)}
                          disabled={checking}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
                        >
                          <Icon icon="solar:refresh-line-duotone" className={`text-sm ${checking ? 'animate-spin' : ''}`} />
                        </button>
                      </Tooltip>
                      
                      <Tooltip title={disabled ? "Bật tài khoản" : "Tắt tài khoản"}>
                        <button
                          type="button"
                          onClick={() => handleToggle(account)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                          <Icon icon={disabled ? 'solar:play-bold' : 'solar:pause-bold'} className="text-sm" />
                        </button>
                      </Tooltip>

                      <Popconfirm
                        title="Bạn có chắc chắn muốn xoá tài khoản này khỏi Pool?"
                        onConfirm={() => handleDelete(account)}
                        okText="Xoá"
                        cancelText="Hủy"
                        okButtonProps={{ danger: true }}
                      >
                        <Tooltip title="Xoá tài khoản">
                          <button
                            type="button"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                          >
                            <Icon icon="solar:trash-bin-trash-bold" className="text-sm" />
                          </button>
                        </Tooltip>
                      </Popconfirm>
                    </div>
                  </div>

                  {/* Info details */}
                  <div className="mt-4 pt-3 border-t border-dashed border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex justify-between items-center bg-slate-50 p-2 rounded-xl border border-slate-100">
                      <span className="text-slate-400">Project ID:</span>
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-mono font-semibold text-slate-600 truncate max-w-[130px] xs:max-w-[180px] sm:max-w-[90px] md:max-w-[110px] lg:max-w-[130px] xl:max-w-none" title={account.projectId || 'Chưa cấu hình'}>
                          {account.projectId || 'N/A'}
                        </span>
                        {account.projectId && (
                          <button onClick={() => copyText(account.projectId || '', 'Project ID')} className="text-slate-400 hover:text-slate-600">
                            <Icon icon="solar:copy-line-duotone" className="text-sm" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center bg-slate-50 p-2 rounded-xl border border-slate-100">
                      <span className="text-slate-400">Hạn Token:</span>
                      <span className="font-semibold text-slate-600">
                        {account.expiresAt 
                          ? new Date(account.expiresAt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                          : 'N/A'}
                      </span>
                    </div>
                  </div>

                  {/* Ban/Error message if any */}
                  {account.lastError && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-50/50 border border-rose-100 flex gap-2">
                      <Icon icon="solar:info-circle-line-duotone" className="text-rose-500 text-base shrink-0 mt-0.5" />
                      <span className="text-xs text-rose-600 leading-relaxed truncate-2-lines" title={account.lastError}>
                        Lỗi: {account.lastError}
                      </span>
                    </div>
                  )}

                  {/* Compact Live Quota Area */}
                  {(() => {
                    const modelsToUse = credit?.models || account.models || [];
                    const hasLiveQuotas = modelsToUse.some(m => m.remainingFraction !== undefined && m.remainingFraction !== null);
                    if (!hasLiveQuotas) return null;

                    const quotaModels = modelsToUse
                      .filter(m => m.remainingFraction !== undefined && m.remainingFraction !== null)
                      .slice(0, 4);

                    return (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3 text-slate-700 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-800 tracking-wide">
                            <span>MODEL QUOTAS</span>
                            <img src="/brand/antigravity.png" alt="Antigravity" className="h-3 w-3 object-contain" />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {quotaModels.map((model) => {
                              const percent = Math.round((model.remainingFraction || 0) * 100);
                              const reset = formatReset(model.resetTime);
                              return (
                                <div key={model.id} className="border border-slate-200/80 rounded-xl p-2.5 bg-white">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="min-w-0 truncate text-slate-500" title={model.name || model.id}>{model.name || model.id}</span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="font-bold text-slate-800">
                                        {percent}%
                                        {reset && (
                                          <span className="text-[10px] text-slate-400 font-normal ml-1">({reset})</span>
                                        )}
                                      </span>
                                      <Progress
                                        type="circle"
                                        percent={percent}
                                        showInfo={false}
                                        width={12}
                                        strokeWidth={20}
                                        strokeColor={percent > 50 ? '#22c55e' : percent > 20 ? '#eab308' : '#ef4444'}
                                        trailColor="#e2e8f0"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* OAuth Dialog */}
      <AntigravityOAuthDialog
        open={oauthOpen}
        onClose={() => setOauthOpen(false)}
        onSuccess={handleOauthSuccess}
      />

      {/* Detail Dialog */}
      <AntigravityDetailDialog
        account={detailAccount}
        credit={detailAccount ? credits[detailAccount.id] : null}
        proxyProviders={proxyProviders}
        editWeight={editWeight}
        setEditWeight={setEditWeight}
        editProxyURL={editProxyURL}
        setEditProxyURL={setEditProxyURL}
        editProxyProviderId={editProxyProviderId}
        setEditProxyProviderId={setEditProxyProviderId}
        editGroups={editGroups}
        setEditGroups={setEditGroups}
        loadingModels={loadingModels}
        detailModels={detailModels}
        onClose={() => setDetailAccount(null)}
        onSaveWeight={handleSaveWeight}
        onSaveProxyURL={handleSaveProxyURL}
        onSaveGroups={handleSaveGroups}
        onLoadModels={handleLoadModels}
        onRefreshModels={handleRefreshModels}
      />
    </div>
  );
}
