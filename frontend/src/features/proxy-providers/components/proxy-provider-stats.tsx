import { Icon } from '@iconify/react';

function StatCard({ icon, label, value, tone = 'slate' }: { icon: string; label: string; value: number; tone?: 'slate' | 'primary' | 'success' | 'warning' }) {
  const toneMap = {
    slate: { card: 'border-slate-200 bg-white hover:bg-slate-50', iconWrap: 'bg-slate-100 text-slate-600', value: 'text-slate-800' },
    primary: { card: 'border-primary-200 bg-primary-50/30 hover:bg-primary-50/60', iconWrap: 'bg-primary-100 text-primary-600', value: 'text-primary-700' },
    success: { card: 'border-emerald-200 bg-emerald-50/30 hover:bg-emerald-50/60', iconWrap: 'bg-emerald-100 text-emerald-600', value: 'text-emerald-700' },
    warning: { card: 'border-amber-200 bg-amber-50/30 hover:bg-amber-50/60', iconWrap: 'bg-amber-100 text-amber-600', value: 'text-amber-700' },
  };
  const currentTone = toneMap[tone] || toneMap.slate;

  return (
    <div className={`rounded-xl border p-4 transition-colors ${currentTone.card}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">{label}</div>
          <div className={`text-2xl font-bold leading-none ${currentTone.value}`}>{value}</div>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl ${currentTone.iconWrap}`}>
          <Icon icon={icon} />
        </div>
      </div>
    </div>
  );
}

export function ProxyProviderStats({ providers, linkedAccountsCount }: { providers: any[]; linkedAccountsCount: number }) {
  const healthyCount = providers.filter((item) => item.lastTestSuccess).length;
  const failedCount = providers.filter((item) => item.lastError).length;

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <StatCard icon="solar:shield-network-line-duotone" label="Proxies" value={providers.length} tone="primary" />
      <StatCard icon="solar:users-group-rounded-line-duotone" label="Accounts linked" value={linkedAccountsCount} tone="slate" />
      <StatCard icon="solar:verified-check-line-duotone" label="Healthy" value={healthyCount} tone="success" />
      <StatCard icon="solar:danger-triangle-line-duotone" label="Failed" value={failedCount} tone="warning" />
    </div>
  );
}
