export function formatNumber(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

export function formatCompactNumber(value) {
  return new Intl.NumberFormat('en', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number(value || 0));
}

export function formatCredits(value) {
  return Number(value || 0).toFixed(2);
}

export function formatTime(seconds) {
  const total = Number(seconds || 0);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = Math.floor(total % 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m ${secs}s`;
  if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

export function timeAgo(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}p trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h trước`;
  return new Date(timestamp).toLocaleDateString();
}

export function formatReset(resetTime?: string): string {
  if (!resetTime) return '';
  const diffMs = Date.parse(resetTime) - Date.now();
  if (diffMs <= 0) return '';
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (diffHr < 24) return `${diffHr}h${remMin > 0 ? ` ${remMin}m` : ''}`;
  const diffDay = Math.floor(diffHr / 24);
  const remHr = diffHr % 24;
  return `${diffDay}d${remHr > 0 ? ` ${remHr}h` : ''}`;
}
