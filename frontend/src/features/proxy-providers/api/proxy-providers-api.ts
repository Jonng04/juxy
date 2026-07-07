import { message } from 'antd';
import { API_URL } from '../../../lib/api';

export const ProxyProvidersApi = {
  async create(payload: any) {
    const res = await fetch(`${API_URL}/api/proxy-providers`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) message.success('Đã tạo proxy provider');
    else message.error(data.error || data.detail || 'Tạo proxy provider thất bại');
    return data;
  },

  async update(providerId: string, payload: any) {
    const res = await fetch(`${API_URL}/api/proxy-providers/${providerId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) message.success('Đã cập nhật proxy provider');
    else message.error(data.error || data.detail || 'Cập nhật proxy provider thất bại');
    return data;
  },

  async delete(providerId: string) {
    const res = await fetch(`${API_URL}/api/proxy-providers/${providerId}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) message.success('Đã xóa proxy provider');
    else message.error(data.error || data.detail || 'Xóa proxy provider thất bại');
    return data;
  },

  async test(providerId: string) {
    const res = await fetch(`${API_URL}/api/proxy-providers/${providerId}/test`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.success) message.success('Proxy hoạt động');
    else message.error(data.error || data.detail || 'Test proxy thất bại');
    return data;
  },

  async rotate(providerId: string) {
    return this.test(providerId);
  },

  async refresh(providerId: string) {
    return this.test(providerId);
  }
};
