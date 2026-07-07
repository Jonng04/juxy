export function formatDate(value?: string | number | null) {
  if (!value) return '—';
  const date = typeof value === 'number' ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN');
}

export function formatResetLabel(value?: string | number | null) {
  if (!value) return 'Reset chưa rõ';
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Reset chưa rõ';
  return `Reset ${date.toLocaleString('vi-VN')}`;
}

export function compactId(id?: string) {
  if (!id) return 'unknown';
  if (id.length <= 18) return id;
  return `${id.slice(0, 8)}...${id.slice(-6)}`;
}

export function formatSyncTime(value?: string | number | null) {
  if (!value) return 'Chưa sync';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Chưa sync';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function formatPercentNullable(percent: number | null | undefined) {
  if (percent == null || Number.isNaN(Number(percent))) return '—';
  return `${Math.round(percent)}%`;
}

export function formatExpiryLabel(expiresAt?: number | null) {
  if (!expiresAt) return '-';
  const nowSeconds = Date.now() / 1000;
  const diff = expiresAt - nowSeconds;
  if (diff <= 0) return 'Expired';
  if (diff < 3600) return `${Math.floor(diff / 60)} minutes`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours`;
  return `${Math.floor(diff / 86400)} days`;
}

export function formatAuthMethod(method?: string | null) {
  if (!method) return '-';
  const normalized = String(method).toLowerCase();
  if (normalized === 'idc') return 'IAM Identity Center';
  if (normalized === 'social') return 'Social';
  if (normalized === 'builderid') return 'BuilderID';
  if (normalized === 'github') return 'GitHub';
  if (normalized === 'google') return 'Google';
  return method;
}

export function formatSubscriptionLabel(type?: string | null) {
  const value = String(type || '').toUpperCase();
  if (value.includes('POWER')) return 'POWER';
  if (value.includes('PRO_PLUS') || value.includes('PROPLUS')) return 'PRO_PLUS';
  if (value.includes('PRO')) return 'PRO';
  if (value.includes('FREE')) return 'FREE';
  return type || 'FREE';
}
