import { message } from 'antd';
import { API_URL } from '../../../lib/api';
import type { Account } from '../../../types';

export const AccountsApi = {
  async batch(ids: string[], action: string) {
    const res = await fetch(`${API_URL}/accounts/batch`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, action }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      if (action === 'refresh') message.success(`Refresh xong: ${data.refreshed || 0} OK, ${data.failed || 0} lỗi`);
      else message.success(`Đã ${action} ${data.count || ids.length} tài khoản`);
    } else {
      message.error(data.error || data.detail || 'Batch action thất bại');
    }
    return data;
  },

  async update(accountId: string, payload: Partial<Account>) {
    const res = await fetch(`${API_URL}/accounts/${accountId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      if (payload.enabled !== undefined) message.success(payload.enabled === false ? 'Đã tắt tài khoản' : 'Đã bật tài khoản');
      else message.success('Đã cập nhật tài khoản');
    } else {
      message.error(data.error || data.detail || 'Cập nhật tài khoản thất bại');
    }
    return data;
  },

  async saveOverage(accountId: string, enabled: boolean) {
    const res = await fetch(`${API_URL}/accounts/${accountId}/overage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã cập nhật trạng thái overage');
    } else {
      message.error(data.error || data.detail || 'Cập nhật overage thất bại');
    }
    return data;
  },

  async fetchModels(accountId: string) {
    const res = await fetch(`${API_URL}/accounts/${accountId}/models`);
    const data = await res.json();
    if (!res.ok || !data.success) {
      message.error(data.error || data.detail || 'Lấy danh sách model thất bại');
    }
    return data;
  },

  async refreshModels(accountId: string) {
    const res = await fetch(`${API_URL}/accounts/${accountId}/models/refresh`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã làm mới danh sách model thành công');
    } else {
      message.error(data.error || data.detail || 'Làm mới model thất bại');
    }
    return data;
  },

  async delete(accountId: string) {
    const res = await fetch(`${API_URL}/accounts/${accountId}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã xóa tài khoản');
    } else {
      message.error(data.error || data.detail || 'Xóa tài khoản thất bại');
    }
    return data;
  },

  async refresh(accountId: string) {
    const res = await fetch(`${API_URL}/accounts/${accountId}/refresh`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã refresh token');
    } else {
      message.error(data.error || data.detail || 'Refresh thất bại');
    }
    return data;
  },

  async resolveProfileArn(accountId: string) {
    const res = await fetch(`${API_URL}/accounts/${accountId}/profile-arn`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã resolve profileArn');
    } else {
      message.error(data.error || data.detail || 'Resolve profileArn thất bại');
    }
    return data;
  },

  async migrate() {
    const res = await fetch(`${API_URL}/accounts/migrate`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success(`Đã migrate ${data.changed} tài khoản`);
    } else {
      message.error(data.error || data.detail || 'Migrate thất bại');
    }
    return data;
  }
};
