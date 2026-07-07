import { create } from 'zustand';
import { message } from 'antd';
import { API_URL } from '../api';
import { useAccountStore } from './useAccountStore';

export interface AuthStore {
  isModalOpen: boolean;
  authMethod: string;
  submitting: boolean;
  deviceCodeData: any | null;
  pollIntervalId: any | null;

  openModal: () => void;
  closeModal: () => void;
  setAuthMethod: (method: string) => void;
  startAwsPolling: (email: string, clientInfo: any) => void;
  handleConnectSubmit: (values: any) => Promise<void>;
}

export const useAuthStore = create<AuthStore>()((set, get) => ({
  isModalOpen: false,
  authMethod: 'web',
  submitting: false,
  deviceCodeData: null,
  pollIntervalId: null,

  openModal: () => set({ isModalOpen: true, authMethod: 'web', deviceCodeData: null }),

  closeModal: () => {
    const { pollIntervalId } = get();
    if (pollIntervalId) {
      clearInterval(pollIntervalId);
    }
    set({ isModalOpen: false, deviceCodeData: null, pollIntervalId: null });
  },

  setAuthMethod: (method) => set({ authMethod: method }),

  startAwsPolling: (email, clientInfo) => {
    const { closeModal } = get();
    const { _clientId, _clientSecret, deviceCode, interval } = clientInfo;
    const intervalId = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/auth/poll-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, clientId: _clientId, clientSecret: _clientSecret, deviceCode })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            clearInterval(intervalId);
            set({ pollIntervalId: null });
            message.success('Đăng nhập AWS Builder ID thành công!');
            closeModal();
            useAccountStore.getState().loadAccounts();
          } else if (!data.pending) {
            clearInterval(intervalId);
            set({ pollIntervalId: null, deviceCodeData: null });
            message.error(`Lỗi: ${data.error}`);
          }
        }
      } catch (e) {
        console.error(e);
      }
    }, (interval || 5) * 1000);
    set({ pollIntervalId: intervalId });
  },

  handleConnectSubmit: async (values) => {
    const { authMethod, closeModal, startAwsPolling } = get();
    set({ submitting: true });
    try {
      if (authMethod === 'web') {
        const res = await fetch(`${API_URL}/auth/device-code`, { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            set({ deviceCodeData: data });
            startAwsPolling(values.email, data);
          } else {
            message.error(`Lỗi: ${data.error}`);
          }
        }
      } else {
        const res = await fetch(`${API_URL}/add-account-direct`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: values.email,
            type: authMethod,
            data: values.data
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            message.success('Thêm tài khoản thành công!');
            closeModal();
            useAccountStore.getState().loadAccounts();
          } else {
            message.error(`Lỗi: ${data.error}`);
          }
        }
      }
    } catch (e) {
      console.error(e);
      message.error('Lỗi kết nối mạng');
    } finally {
      set({ submitting: false });
    }
  },
}));
