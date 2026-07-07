import { message } from 'antd';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const originalFetch = window.fetch;
let isRedirectingToLogin = false;

window.fetch = async (...args) => {
  const adminToken = localStorage.getItem('adminToken');
  const [resource, configToMutate] = args;
  let config = configToMutate;
  
  if (typeof resource === 'string' && resource.startsWith(API_URL)) {
    config = config || {};
    config.headers = {
      ...config.headers,
      'x-admin-token': adminToken || ''
    };
  }
  
  const res = await originalFetch(resource, config);
  
  // Auto-logout once if unauthorized (401 Admin API)
  if (
    res.status === 401 &&
    typeof resource === 'string' &&
    !resource.includes('/v1/') &&
    !resource.includes('/models/test') &&
    !isRedirectingToLogin
  ) {
    isRedirectingToLogin = true;
    localStorage.removeItem('adminToken');
    if (window.location.pathname !== '/login') {
      message.destroy();
      message.error('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại!');
      setTimeout(() => {
        window.location.href = '/login';
      }, 1000);
    }
  }
  return res;
};
