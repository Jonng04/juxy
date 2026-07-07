import { useEffect, useMemo, useState } from 'react';
import { Card, Checkbox, Empty, Form, Modal } from 'antd';
import { useAccountStore } from '../../../lib/stores/useAccountStore';
import { KiroAccountCard } from './kiro/kiro-account-card';
import { KiroDetailDialog } from './kiro/kiro-detail-dialog';
import { KiroToolbar } from './kiro/kiro-toolbar';
import { KiroAuthDialog } from './kiro/kiro-auth-dialog';


export default function Kiro() {
  const [accountFilter, setAccountFilter] = useState({ keyword: '', status: 'all' });
  const [selectedAccountIds, setSelectedAccountIds] = useState([]);
  const [detailAccount, setDetailAccount] = useState(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [detailModels, setDetailModels] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMethod, setAuthMethod] = useState('builderid');
  const [authBusy, setAuthBusy] = useState(false);
  const [builderSession, setBuilderSession] = useState(null);
  const [iamSession, setIamSession] = useState(null);
  const [editMachineId, setEditMachineId] = useState('');
  const [editWeight, setEditWeight] = useState(1);
  const [editProxyURL, setEditProxyURL] = useState('');
  const [editProxyProviderId, setEditProxyProviderId] = useState('');
  const [editGroups, setEditGroups] = useState([]);
  const [overageBusy, setOverageBusy] = useState(false);
  const [authForm] = Form.useForm();

  const {
    accounts,
    proxyProviders,
    loadingAccounts,
    checkingCredit,
    checkCredit,
    deleteAccount,
    updateAccount,
    batchAccounts,
    startBuilderLogin,
    pollBuilderLogin,
    startIamSsoLogin,
    completeIamSsoLogin,
    importSsoToken,
    importCredentials,
    importManyCredentials,
    refreshAccount,
    resolveProfileArn,
    saveOverage,
    fetchModels,
    refreshModels,
  } = useAccountStore();

  useEffect(() => {
    if (detailAccount) {
      setEditMachineId(detailAccount.machineId || '');
      setEditWeight(detailAccount.weight || 1);
      setEditProxyURL(detailAccount.proxyURL || '');
      setEditProxyProviderId(detailAccount.proxyProviderId || '');
      setEditGroups(detailAccount.groups || ['default']);
      setDetailModels(detailAccount.models || []);
    } else {
      setEditMachineId('');
      setEditWeight(1);
      setEditProxyURL('');
      setEditProxyProviderId('');
      setEditGroups([]);
      setDetailModels([]);
    }
  }, [detailAccount]);

  useEffect(() => {
    if (!detailAccount) return;
    const updated = accounts.find((item) => item.id === detailAccount.id);
    if (updated) {
      setDetailModels(updated.models || detailModels);
    }
  }, [accounts, detailAccount, detailModels]);

  const filteredAccounts = useMemo(() => {
    const keyword = accountFilter.keyword.trim().toLowerCase();
    return accounts.filter((account) => {
      if ((account.provider || 'kiro') !== 'kiro') return false;
      const banned = account.banStatus && account.banStatus !== 'ACTIVE';
      if (accountFilter.status === 'enabled' && (account.enabled === false || banned)) return false;
      if (accountFilter.status === 'disabled' && account.enabled !== false) return false;
      if (accountFilter.status === 'banned' && !banned) return false;
      if (keyword && !`${account.email || ''} ${account.id || ''}`.toLowerCase().includes(keyword)) return false;
      return true;
    });
  }, [accounts, accountFilter]);

  const selectedCount = selectedAccountIds.length;
  const allFilteredSelected = filteredAccounts.length > 0 && filteredAccounts.every((account) => selectedAccountIds.includes(account.id));
  const someFilteredSelected = filteredAccounts.some((account) => selectedAccountIds.includes(account.id));

  const toggleSelectAllAccounts = (checked) => {
    if (!checked) {
      setSelectedAccountIds((ids) => ids.filter((id) => !filteredAccounts.some((account) => account.id === id)));
      return;
    }
    setSelectedAccountIds((ids) => Array.from(new Set([...ids, ...filteredAccounts.map((account) => account.id)])));
  };

  const handleBatchAccounts = async (action) => {
    if (!selectedAccountIds.length) return;
    Modal.confirm({
      title: 'Xác nhận thao tác hàng loạt?',
      content: `Áp dụng ${action} cho ${selectedAccountIds.length} tài khoản đã chọn.`,
      okText: 'Thực hiện',
      okType: action === 'delete' || action === 'disable' ? 'danger' : 'primary',
      cancelText: 'Hủy',
      onOk: async () => {
        const res = await batchAccounts(selectedAccountIds, action);
        if (res.success) setSelectedAccountIds([]);
      },
    });
  };

  const handleOpenAuth = () => {
    setAuthOpen(true);
    setAuthMethod('builderid');
    setAuthBusy(false);
    setBuilderSession(null);
    setIamSession(null);
    authForm.resetFields();
    authForm.setFieldsValue({ region: 'us-east-1' });
  };

  const resetAuthModal = () => {
    setAuthOpen(false);
    setAuthBusy(false);
    setBuilderSession(null);
    setIamSession(null);
    authForm.resetFields();
  };

  const handleBuilderStart = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await startBuilderLogin({ region: values.region || 'us-east-1' });
      if (res.success) setBuilderSession(res.session);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleBuilderPoll = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await pollBuilderLogin({ sessionId: builderSession?.id, email: values.email });
      if (res.success && (res.status === 'completed' || res.account)) resetAuthModal();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleIamStart = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await startIamSsoLogin({ startUrl: values.startUrl, region: values.region || 'us-east-1' });
      if (res.success) setIamSession(res);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleIamComplete = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await completeIamSsoLogin({ sessionId: iamSession?.sessionId, callbackUrl: values.callbackUrl, email: values.email });
      if (res.success) resetAuthModal();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSsoImport = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await importSsoToken({ bearerToken: values.bearerToken, region: values.region || 'us-east-1', email: values.email });
      if (res.success) resetAuthModal();
    } finally {
      setAuthBusy(false);
    }
  };

  const parseCredentialItems = (raw) => {
    if (!raw?.trim()) return [];
    try {
      const parsed = JSON.parse(raw);
      const source = parsed.accounts && Array.isArray(parsed.accounts) ? parsed.accounts : (Array.isArray(parsed) ? parsed : [parsed]);
      return source.map((item) => {
        const c = item.credentials || item;
        return {
          refreshToken: c.refreshToken,
          accessToken: c.accessToken || '',
          clientId: c.clientId || '',
          clientSecret: c.clientSecret || '',
          region: c.region || 'us-east-1',
          authMethod: c.authMethod || (c.clientId && c.clientSecret ? 'idc' : 'social'),
          provider: c.provider || c.idp || (c.clientId && c.clientSecret ? 'BuilderId' : 'Google'),
          email: item.email,
        };
      }).filter((item) => item.refreshToken);
    } catch {
      return raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
        const parts = line.includes('----') ? line.split('----') : line.split(/\s+/);
        return parts.length >= 5 ? {
          refreshToken: parts[2]?.trim(),
          clientId: parts[3]?.trim(),
          clientSecret: parts[4]?.trim(),
          region: 'us-east-1',
          authMethod: 'idc',
          provider: 'BuilderId',
          email: parts[0]?.trim(),
        } : null;
      }).filter(Boolean);
    }
  };

  const handleLocalImport = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const tokenData = JSON.parse(values.localTokenJson || '{}');
      const isSocial = values.localProvider === 'Google' || values.localProvider === 'Github';
      const clientData = isSocial ? {} : JSON.parse(values.localClientJson || '{}');
      const res = await importCredentials({
        refreshToken: tokenData.refreshToken,
        accessToken: tokenData.accessToken || '',
        clientId: clientData.clientId || '',
        clientSecret: clientData.clientSecret || '',
        region: tokenData.region || 'us-east-1',
        authMethod: isSocial ? 'social' : 'idc',
        provider: values.localProvider || 'BuilderId',
        email: values.email,
      });
      if (res.success) resetAuthModal();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCredentialsImport = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await importManyCredentials(parseCredentialItems(values.credentialsRaw || ''));
      if (res.success) resetAuthModal();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCookieImport = async () => {
    setAuthBusy(true);
    try {
      const values = authForm.getFieldsValue();
      const res = await importCredentials({
        refreshToken: values.cookieRefreshToken,
        accessToken: '',
        clientId: '',
        clientSecret: '',
        authMethod: 'social',
        provider: values.cookieProvider || 'Google',
        email: values.email,
      });
      if (res.success) resetAuthModal();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveMachineId = async () => {
    if (!detailAccount) return;
    const res = await updateAccount(detailAccount.id, { machineId: editMachineId });
    if (res.success && res.account) setDetailAccount(res.account);
  };

  const handleSaveWeight = async () => {
    if (!detailAccount) return;
    const res = await updateAccount(detailAccount.id, { weight: editWeight });
    if (res.success && res.account) setDetailAccount(res.account);
  };

  const handleSaveProxyURL = async () => {
    if (!detailAccount) return;
    const payload = editProxyProviderId
      ? { proxyProviderId: editProxyProviderId }
      : { proxyURL: editProxyURL, proxyProviderId: '' };
    const res = await updateAccount(detailAccount.id, payload);
    if (res.success && res.account) setDetailAccount(res.account);
  };

  const handleSaveGroups = async () => {
    if (!detailAccount) return;
    const res = await updateAccount(detailAccount.id, { groups: editGroups });
    if (res.success && res.account) setDetailAccount(res.account);
  };

  const handleToggleOverage = async () => {
    if (!detailAccount) return;
    setOverageBusy(true);
    try {
      const enabled = detailAccount.overageStatus !== 'ENABLED';
      const res = await saveOverage(detailAccount.id, enabled);
      if (res.success) {
        setDetailAccount((prev) => prev ? { ...prev, overageStatus: res.overageStatus } : prev);
      }
    } finally {
      setOverageBusy(false);
    }
  };

  const handleLoadModels = async () => {
    if (!detailAccount) return;
    setLoadingModels(true);
    try {
      const res = await fetchModels(detailAccount.id);
      if (res.success) setDetailModels(res.models || []);
    } finally {
      setLoadingModels(false);
    }
  };

  const handleRefreshModels = async () => {
    if (!detailAccount) return;
    setLoadingModels(true);
    try {
      const res = await refreshModels(detailAccount.id);
      if (res.success) setDetailModels(res.models || []);
    } finally {
      setLoadingModels(false);
    }
  };

  const handleSelectAccount = (accountId, checked) => {
    setSelectedAccountIds((ids) => checked ? [...new Set([...ids, accountId])] : ids.filter((id) => id !== accountId));
  };



  const accountDetail = detailAccount;

  return (
    <div className="space-y-6 w-full">
      <Card className="border-slate-200 rounded-xl overflow-hidden" styles={{ body: { padding: '16px' } }}>
        <KiroToolbar
          keyword={accountFilter.keyword}
          status={accountFilter.status}
          selectedCount={selectedCount}
          onKeywordChange={(keyword) => setAccountFilter((prev) => ({ ...prev, keyword }))}
          onStatusChange={(status) => setAccountFilter((prev) => ({ ...prev, status }))}
          onBatchAction={handleBatchAccounts}
          onOpenAuth={handleOpenAuth}
        />

        <div className="flex items-center gap-2 mb-4">
          <Checkbox checked={allFilteredSelected} indeterminate={someFilteredSelected && !allFilteredSelected} onChange={(e) => toggleSelectAllAccounts(e.target.checked)} />
          <span className="text-xs text-slate-500">Chọn tất cả trong bộ lọc hiện tại</span>
        </div>

        {loadingAccounts ? (
          <div className="py-12 text-center text-slate-500">Đang tải tài khoản...</div>
        ) : filteredAccounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-16">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={<span className="text-slate-500">Không có tài khoản nào phù hợp.</span>}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAccounts.map((account) => (
              <KiroAccountCard
                key={account.id}
                account={account}
                selected={selectedAccountIds.includes(account.id)}
                checkingCredit={Boolean(checkingCredit[account.id])}
                onSelect={handleSelectAccount}
                onCheckCredit={checkCredit}
                onRefresh={refreshAccount}
                onOpenDetail={setDetailAccount}
                onResolveProfile={resolveProfileArn}
                onToggleEnabled={(item) => updateAccount(item.id, { enabled: item.enabled === false })}
                onDelete={deleteAccount}
              />
            ))}
          </div>
        )}
      </Card>

      <KiroAuthDialog
        open={authOpen}
        form={authForm}
        authMethod={authMethod}
        setAuthMethod={setAuthMethod}
        authBusy={authBusy}
        builderSession={builderSession}
        setBuilderSession={setBuilderSession}
        iamSession={iamSession}
        setIamSession={setIamSession}
        onClose={resetAuthModal}
        onBuilderStart={handleBuilderStart}
        onBuilderPoll={handleBuilderPoll}
        onIamStart={handleIamStart}
        onIamComplete={handleIamComplete}
        onSsoImport={handleSsoImport}
        onLocalImport={handleLocalImport}
        onCredentialsImport={handleCredentialsImport}
        onCookieImport={handleCookieImport}
      />

      <KiroDetailDialog
        account={accountDetail}
        proxyProviders={proxyProviders}
        editMachineId={editMachineId}
        setEditMachineId={setEditMachineId}
        editWeight={editWeight}
        setEditWeight={setEditWeight}
        editProxyURL={editProxyURL}
        setEditProxyURL={setEditProxyURL}
        editProxyProviderId={editProxyProviderId}
        setEditProxyProviderId={setEditProxyProviderId}
        editGroups={editGroups}
        setEditGroups={setEditGroups}
        overageBusy={overageBusy}
        loadingModels={loadingModels}
        detailModels={detailModels}
        onClose={() => setDetailAccount(null)}
        onSaveMachineId={handleSaveMachineId}
        onSaveWeight={handleSaveWeight}
        onSaveProxyURL={handleSaveProxyURL}
        onSaveGroups={handleSaveGroups}
        onToggleOverage={handleToggleOverage}
        onLoadModels={handleLoadModels}
        onRefreshModels={handleRefreshModels}
      />
    </div>
  );
}
