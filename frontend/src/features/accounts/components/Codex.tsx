import { useEffect, useMemo, useState } from 'react';
import { Card, Empty, Spin, message } from 'antd';
import { useAccountStore } from '../../../lib/stores/useAccountStore';
import CodexOAuthDialog from './codex/codex-oauth-dialog';
import { API_URL } from '../../../lib/api';
import type { CodexAccount, CreditStatus } from '../../../types';
import { CodexAccountCard } from './codex/codex-account-card';
import { CodexDetailDialog } from './codex/codex-detail-dialog';
import { CodexToolbar } from './codex/codex-toolbar';

export default function Codex() {
  const {
    accounts,
    loadingAccounts,
    credits,
    checkingCredit,
    proxyProviders,
    updateAccount,
    loadAccounts,
    checkCredit,
    deleteAccount,
  } = useAccountStore();

  const [oauthOpen, setOauthOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [checkingAll, setCheckingAll] = useState(false);
  const [detailAccount, setDetailAccount] = useState<CodexAccount | null>(null);
  const [editProxyURL, setEditProxyURL] = useState('');
  const [editProxyProviderId, setEditProxyProviderId] = useState('');

  useEffect(() => { loadAccounts(); }, [loadAccounts]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadAccounts();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [loadAccounts]);

  useEffect(() => {
    if (detailAccount) {
      setEditProxyURL(detailAccount.proxyURL || '');
      setEditProxyProviderId(detailAccount.proxyProviderId || '');
    } else {
      setEditProxyURL('');
      setEditProxyProviderId('');
    }
  }, [detailAccount]);

  const allCodexAccounts = useMemo(
    () => accounts.filter((a): a is CodexAccount => a.provider === 'codex'),
    [accounts],
  );

  const codexAccounts = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return allCodexAccounts.filter((a) => {
      if (kw && !`${a.email || ''} ${a.id || ''}`.toLowerCase().includes(kw)) return false;
      return true;
    });
  }, [allCodexAccounts, keyword]);


  const handleOauthSuccess = () => {
    setOauthOpen(false);
    loadAccounts();
    message.success('Đã thêm tài khoản Codex!');
  };

  const handleCheckAll = async () => {
    setCheckingAll(true);
    for (const acc of codexAccounts) await checkCredit(acc.id);
    setCheckingAll(false);
  };

  const handleToggle = async (account: CodexAccount) => {
    const newEnabled = account.enabled === false;
    try {
      const res = await fetch(`${API_URL}/accounts/${account.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: newEnabled }),
      });
      if (!res.ok) throw new Error();
      await loadAccounts();
      if (detailAccount && detailAccount.id === account.id) {
        setDetailAccount({ ...account, enabled: newEnabled });
      }
      message.success(newEnabled ? 'Đã bật tài khoản' : 'Đã tắt tài khoản');
    } catch {
      message.error('Không thể cập nhật tài khoản');
    }
  };

  const handleDelete = async (account: CodexAccount) => {
    await deleteAccount(account.id);
    if (detailAccount?.id === account.id) setDetailAccount(null);
  };

  const copyToken = (token: string) => {
    if (!token) return message.warning('Không có access token');
    navigator.clipboard.writeText(token).then(() => message.success('Đã copy access token!'));
  };

  const handleResetUsage = async (account: CodexAccount) => {
    try {
      const res = await fetch(`${API_URL}/accounts/${account.id}/reset-usage`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        message.success(`Đã tiêu hao 1 lượt reset (Reset: ${data.data?.windowsReset ?? 'không rõ'})`);
        checkCredit(account.id);
      } else {
        message.error(`Lỗi reset: ${data.error || 'Không rõ'}`);
      }
    } catch {
      message.error('Lỗi kết nối khi gọi reset usage');
    }
  };
  const handleSaveProxy = async () => {
    if (!detailAccount) return;
    const payload = editProxyProviderId
      ? { proxyProviderId: editProxyProviderId, proxyURL: '' }
      : { proxyURL: editProxyURL, proxyProviderId: '' };
    const res = await updateAccount(detailAccount.id, payload);
    if (res.success && res.account) setDetailAccount(res.account);
  };



  return (
    <div className="space-y-6 w-full animate-fade-in">
      <Card className="border-slate-200 rounded-xl overflow-hidden shadow-sm" styles={{ body: { padding: '16px' } }}>
        <CodexToolbar
          keyword={keyword}
          checkingAll={checkingAll}
          accountCount={codexAccounts.length}
          onKeywordChange={setKeyword}
          onCheckAll={handleCheckAll}
          onOpenOauth={() => setOauthOpen(true)}
        />

        {loadingAccounts ? (
          <div className="flex justify-center py-12"><Spin size="large" /></div>
        ) : codexAccounts.length === 0 ? (
          <div className="text-center py-12 text-slate-500 rounded-2xl border border-dashed border-slate-200 bg-slate-50">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={keyword ? 'Không tìm thấy tài khoản phù hợp' : 'Chưa có tài khoản Codex'} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {codexAccounts.map((account) => {
              const credit = (credits[account.id] as CreditStatus | undefined) || (account.codexCredit as CreditStatus | undefined);
              return (
                <CodexAccountCard
                  key={account.id}
                  account={account}
                  credit={credit}
                  checking={!!checkingCredit[account.id]}
                  onCheck={checkCredit}
                  onOpenDetail={setDetailAccount}
                  onResetUsage={handleResetUsage}
                  onToggle={handleToggle}
                  onDelete={handleDelete}
                />
              );
            })}
          </div>
        )}
      </Card>

      <CodexOAuthDialog open={oauthOpen} onClose={() => setOauthOpen(false)} onSuccess={handleOauthSuccess} />

      <CodexDetailDialog
        account={detailAccount}
        credit={detailAccount ? ((credits[detailAccount.id] as CreditStatus | undefined) || (detailAccount.codexCredit as CreditStatus | undefined)) : undefined}
        checking={detailAccount ? !!checkingCredit[detailAccount.id] : false}
        onClose={() => setDetailAccount(null)}
        onCopyToken={copyToken}
        onCheck={checkCredit}
        onResetUsage={handleResetUsage}
        onToggle={handleToggle}
        onDelete={handleDelete}
        proxyProviders={proxyProviders}
        editProxyURL={editProxyURL}
        editProxyProviderId={editProxyProviderId}
        onProxyURLChange={setEditProxyURL}
        onProxyProviderIdChange={setEditProxyProviderId}
        onSaveProxy={handleSaveProxy}
      />
    </div>
  );
}
