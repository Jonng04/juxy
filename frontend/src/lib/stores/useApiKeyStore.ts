import { create } from 'zustand';
import { message, Modal } from 'antd';
import { API_URL } from '../api';
import { ApiKey } from '../../types';

export interface ApiKeyStore {
  apiKeys: ApiKey[];
  loadingKeys: boolean;

  loadApiKeys: () => Promise<void>;
  createApiKey: (payload?: any) => Promise<void>;
  updateApiKey: (keyId: string, values: Partial<ApiKey>) => Promise<any>;
  deleteApiKey: (keyId: string) => void;
}

export const useApiKeyStore = create<ApiKeyStore>()((set, get) => ({
  apiKeys: [],
  loadingKeys: false,

  loadApiKeys: async () => {
    set({ loadingKeys: true });
    try {
      const res = await fetch(`${API_URL}/api/keys`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          set({ apiKeys: data.api_keys });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      set({ loadingKeys: false });
    }
  },

  createApiKey: async (payload = {}) => {
    const { loadApiKeys } = get();
    try {
      const res = await fetch(`${API_URL}/api/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          message.success('Tạo API Key mới thành công!');
          loadApiKeys();
        }
      }
    } catch (e) {
      console.error(e);
      message.error('Lỗi kết nối khi tạo API Key');
    }
  },

  updateApiKey: async (keyId, values) => {
    const { loadApiKeys } = get();
    try {
      const res = await fetch(`${API_URL}/api/keys/${keyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          message.success('Cập nhật API Key thành công!');
          loadApiKeys();
          return true;
        }
      }
    } catch (e) {
      console.error(e);
      message.error('Lỗi kết nối khi cập nhật API Key');
    }
    return false;
  },

  deleteApiKey: (keyId) => {
    const { loadApiKeys } = get();
    Modal.confirm({
      title: 'Xác nhận xóa API Key này?',
      content: 'Tất cả các CLI/ứng dụng đang sử dụng key này sẽ bị ngắt kết nối lập tức.',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          const res = await fetch(`${API_URL}/api/keys/${keyId}`, { method: 'DELETE' });
          if (res.ok) {
            const data = await res.json();
            if (data.success) {
              message.success('Đã xóa API Key');
              loadApiKeys();
            }
          }
        } catch (e) {
          console.error(e);
          message.error('Lỗi kết nối khi xóa API Key');
        }
      }
    });
  },
}));
