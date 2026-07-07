import { create } from 'zustand';
import { message, Modal } from 'antd';
import { API_URL } from '../api';
import { Account, ProxyProvider, CreditStatus } from '../../types';

import { AccountsApi } from '../../features/accounts/api/accounts-api';
import { AuthApi } from '../../features/accounts/api/auth-api';
import { ProxyProvidersApi } from '../../features/proxy-providers/api/proxy-providers-api';

export interface AccountStore {
  accounts: Account[];
  proxyProviders: ProxyProvider[];
  loadingAccounts: boolean;
  loadingProxyProviders: boolean;
  credits: Record<string, CreditStatus>;
  checkingCredit: Record<string, boolean>;

  loadAccounts: () => Promise<void>;
  checkCredit: (accountId: string) => Promise<void>;
  checkAllCredits: (provider: string) => Promise<void>;
  
  // Accounts
  batchAccounts: (ids: string[], action: string) => Promise<any>;
  updateAccount: (accountId: string, payload: Partial<Account>) => Promise<any>;
  saveOverage: (accountId: string, enabled: boolean) => Promise<any>;
  fetchModels: (accountId: string) => Promise<any>;
  refreshModels: (accountId: string) => Promise<any>;
  deleteAccount: (accountId: string) => void;
  refreshAccount: (accountId: string) => Promise<any>;
  resolveProfileArn: (accountId: string) => Promise<any>;
  
  // Auth
  startBuilderLogin: (payload?: any) => Promise<any>;
  pollBuilderLogin: (payload: any) => Promise<any>;
  startIamSsoLogin: (payload: any) => Promise<any>;
  completeIamSsoLogin: (payload: any) => Promise<any>;
  importSsoToken: (payload: any) => Promise<any>;
  importCredentials: (payload: any) => Promise<any>;
  importManyCredentials: (items: any[]) => Promise<any>;
  
  // Proxy Providers
  createProxyProvider: (payload: any) => Promise<any>;
  updateProxyProvider: (providerId: string, payload: any) => Promise<any>;
  deleteProxyProvider: (providerId: string) => Promise<any>;
  rotateProxyProvider: (providerId: string) => Promise<any>;
  refreshProxyProvider: (providerId: string) => Promise<any>;
}

export const useAccountStore = create<AccountStore>()((set, get) => ({
  accounts: [],
  proxyProviders: [],
  loadingAccounts: false,
  loadingProxyProviders: false,
  credits: {},
  checkingCredit: {},

  loadAccounts: async () => {
    set({ loadingAccounts: true, loadingProxyProviders: true });
    try {
      const [accountsRes, proxyProvidersRes] = await Promise.all([
        fetch(`${API_URL}/accounts`),
        fetch(`${API_URL}/api/proxy-providers`),
      ]);
      if (accountsRes.ok) {
        const data = await accountsRes.json();
        set({ accounts: data });
      }
      if (proxyProvidersRes.ok) {
        const data = await proxyProvidersRes.json();
        set({ proxyProviders: data.items || [] });
      }
    } catch (e) {
      console.error(e);
    } finally {
      set({ loadingAccounts: false, loadingProxyProviders: false });
    }
  },

  checkCredit: async (accountId) => {
    set((s) => ({ checkingCredit: { ...s.checkingCredit, [accountId]: true } }));
    try {
      const res = await fetch(`${API_URL}/accounts/${accountId}/credit`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          const normalized: CreditStatus = {
            total: Number(data.total ?? 0),
            used: Number(data.used ?? 0),
            plan: data.plan,
            email: data.email,
            checkedAt: Date.now(),
            primaryRemainingPercent: data.primaryRemainingPercent ?? null,
            secondaryRemainingPercent: data.secondaryRemainingPercent ?? null,
            monthlyRemainingPercent: data.monthlyRemainingPercent ?? null,
            resetAtPrimary: data.resetAtPrimary ?? null,
            resetAtSecondary: data.resetAtSecondary ?? null,
            resetAtMonthly: data.resetAtMonthly ?? null,
            additionalQuotas: Array.isArray(data.additionalQuotas) ? data.additionalQuotas : [],
            resetCreditsAvailable: data.resetCreditsAvailable ?? null,
            models: data.models ?? [],
          };
          set((s) => ({ credits: { ...s.credits, [accountId]: normalized } }));
          message.success('Cập nhật credit thành công');
        } else {
          set((s) => ({ credits: { ...s.credits, [accountId]: { total: 0, used: 0, error: data.error || 'Lỗi API' } as CreditStatus } }));
          message.error(`Kiểm tra thất bại: ${data.error || 'Lỗi API'}`);
        }
      }
    } catch (e) {
      console.error(e);
      message.error('Lỗi kết nối check credit');
    } finally {
      set((s) => ({ checkingCredit: { ...s.checkingCredit, [accountId]: false } }));
    }
  },

  checkAllCredits: async (provider: string) => {
    const { accounts, checkCredit } = get();
    const key = `check-${provider}`;
    if (!provider || provider === 'all') {
      message.warning('Vui lòng chọn từng provider để check riêng.');
      return;
    }
    message.loading({ content: `Đang kiểm tra credits cho ${provider}...`, key });
    let successCount = 0;
    
    const targetAccounts = accounts.filter(a => (a.provider || 'kiro') === provider);
      
    for (const acc of targetAccounts) {
      await checkCredit(acc.id);
      const cred = get().credits[acc.id];
      if (cred && !cred.error) successCount++;
    }
    message.success({ content: `Đã kiểm tra xong ${targetAccounts.length} tài khoản. Thành công: ${successCount}`, key, duration: 3 });
  },

  // Accounts
  batchAccounts: async (ids, action) => {
    const data = await AccountsApi.batch(ids, action);
    if (data.success) get().loadAccounts();
    return data;
  },
  updateAccount: async (accountId, payload) => {
    const data = await AccountsApi.update(accountId, payload);
    if (data.success) get().loadAccounts();
    return data;
  },
  saveOverage: async (accountId, enabled) => {
    const data = await AccountsApi.saveOverage(accountId, enabled);
    if (data.success) get().loadAccounts();
    return data;
  },
  fetchModels: async (accountId) => {
    return await AccountsApi.fetchModels(accountId);
  },
  refreshModels: async (accountId) => {
    const data = await AccountsApi.refreshModels(accountId);
    if (data.success) get().loadAccounts();
    return data;
  },
  deleteAccount: (accountId) => {
    Modal.confirm({
      title: 'Xác nhận xóa tài khoản?',
      content: 'Tài khoản này sẽ bị xóa khỏi pool và không thể sử dụng để proxy.',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          const data = await AccountsApi.delete(accountId);
          if (data.success) get().loadAccounts();
        } catch (e) {
          console.error(e);
          message.error('Lỗi kết nối khi xóa tài khoản');
        }
      }
    });
  },
  refreshAccount: async (accountId) => {
    const data = await AccountsApi.refresh(accountId);
    if (data.success) get().loadAccounts();
    return data;
  },
  resolveProfileArn: async (accountId) => {
    const data = await AccountsApi.resolveProfileArn(accountId);
    if (data.success) get().loadAccounts();
    return data;
  },
  migrateAccounts: async () => {
    const data = await AccountsApi.migrate();
    if (data.success) get().loadAccounts();
    return data;
  },

  // Auth
  startBuilderLogin: async (payload = {}) => await AuthApi.startBuilderLogin(payload),
  pollBuilderLogin: async (payload) => {
    const data = await AuthApi.pollBuilderLogin(payload);
    if (data.success && data.status === 'completed') get().loadAccounts();
    return data;
  },
  startIamSsoLogin: async (payload) => await AuthApi.startIamSsoLogin(payload),
  completeIamSsoLogin: async (payload) => {
    const data = await AuthApi.completeIamSsoLogin(payload);
    if (data.success) get().loadAccounts();
    return data;
  },
  importSsoToken: async (payload) => {
    const data = await AuthApi.importSsoToken(payload);
    if (data.success) get().loadAccounts();
    return data;
  },
  importCredentials: async (payload) => {
    const data = await AuthApi.importCredentials(payload);
    if (data.success) get().loadAccounts();
    return data;
  },
  importManyCredentials: async (items) => {
    let ok = 0; let fail = 0;
    for (const item of items) {
      const data = await AuthApi.importCredentials(item);
      if (data.success) ok += 1; else fail += 1;
    }
    message.success(`Import xong: ${ok} thành công, ${fail} lỗi`);
    get().loadAccounts();
    return { success: true, ok, fail };
  },

  // Proxy Providers
  createProxyProvider: async (payload) => {
    const data = await ProxyProvidersApi.create(payload);
    if (data.success) get().loadAccounts();
    return data;
  },
  updateProxyProvider: async (providerId, payload) => {
    const data = await ProxyProvidersApi.update(providerId, payload);
    if (data.success) get().loadAccounts();
    return data;
  },
  deleteProxyProvider: async (providerId) => {
    const data = await ProxyProvidersApi.delete(providerId);
    if (data.success) get().loadAccounts();
    return data;
  },
  rotateProxyProvider: async (providerId) => {
    const data = await ProxyProvidersApi.rotate(providerId);
    if (data.success) get().loadAccounts();
    return data;
  },
  refreshProxyProvider: async (providerId) => {
    const data = await ProxyProvidersApi.refresh(providerId);
    if (data.success) get().loadAccounts();
    return data;
  }
}));
