export function proxyHealth(proxy: any) {
  if (proxy.lastTestSuccess) return { label: 'Hoạt động', color: 'success', dot: 'bg-emerald-500' };
  if (proxy.lastError) return { label: 'Lỗi', color: 'error', dot: 'bg-rose-500' };
  if (proxy.active === false) return { label: 'Đang tắt', color: 'default', dot: 'bg-slate-400' };
  return { label: 'Chưa test', color: 'warning', dot: 'bg-amber-500' };
}

export function formatDate(value: any) {
  if (!value) return '-';
  try {
    return new Date(value).toLocaleString('vi-VN');
  } catch {
    return value;
  }
}

export function maskProxyURL(value: string = '') {
  if (!value) return 'Chưa nhập proxy';
  return value.replace(/:\/\/([^:@/]+):([^@/]+)@/, '://$1:***@');
}
