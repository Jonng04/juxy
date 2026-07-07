import { message } from 'antd';
import { API_URL } from '../../../lib/api';

export const AuthApi = {
  async startBuilderLogin(payload: any = {}) {
    const res = await fetch(`${API_URL}/auth/builder/start`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      message.error(data.error || data.detail || 'Không bắt đầu được Builder ID');
    }
    return data;
  },

  async pollBuilderLogin(payload: any) {
    const res = await fetch(`${API_URL}/auth/builder/poll`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success && data.status === 'completed') {
      message.success('Đã thêm tài khoản Builder ID');
    } else if (!res.ok || !data.success) {
      message.error(data.error || data.detail || 'Builder ID chưa hoàn tất');
    }
    return data;
  },

  async startIamSsoLogin(payload: any) {
    const res = await fetch(`${API_URL}/auth/iam-sso/start`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      message.error(data.error || data.detail || 'Không bắt đầu được IAM SSO');
    }
    return data;
  },

  async completeIamSsoLogin(payload: any) {
    const res = await fetch(`${API_URL}/auth/iam-sso/complete`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã thêm tài khoản IAM SSO');
    } else {
      message.error(data.error || data.detail || 'Không hoàn tất được IAM SSO');
    }
    return data;
  },

  async importSsoToken(payload: any) {
    const res = await fetch(`${API_URL}/auth/sso-token/import`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã import SSO token');
    } else {
      message.error(data.error || data.detail || 'Không import được SSO token');
    }
    return data;
  },

  async importCredentials(payload: any) {
    const res = await fetch(`${API_URL}/accounts/import`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      message.success('Đã import credentials');
    } else {
      message.error(data.error || data.detail || 'Import credentials thất bại');
    }
    return data;
  }
};
