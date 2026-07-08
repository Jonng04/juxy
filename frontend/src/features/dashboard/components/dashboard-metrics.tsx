import { Card } from 'antd';
import { Icon } from '@iconify/react';
import type { Account } from '../../../types';
import { useMemo } from 'react';

type DashboardMetricsProps = {
  accounts: Account[];
  providerStats: ProviderSummary[];
  totalRequests: number;
  totalTokens: number;
  successRequests: number;
  failedRequests: number;
};

type ProviderSummary = {
  provider: string;
  total?: number;
  enabled?: number;
  accounts?: number;
  activeAccounts?: number;
  requests: number;
  successRequests?: number;
  failedRequests?: number;
  tokens?: number;
  totalTokens?: number;
};

const providerLabels: Record<string, string> = {
  kiro: 'Kiro (AWS)',
  codex: 'Codex',
  antigravity: 'Antigravity',
};

const providerVisuals: Record<string, { logo: string; accent: string; bg: string; border: string; text: string }> = {
  kiro: {
    logo: '/brand/kiro.svg',
    accent: 'bg-emerald-500',
    bg: 'bg-emerald-50',
    border: 'border-emerald-100',
    text: 'text-emerald-700',
  },
  antigravity: {
    logo: '/brand/antigravity.png',
    accent: 'bg-indigo-500',
    bg: 'bg-indigo-50',
    border: 'border-indigo-100',
    text: 'text-indigo-700',
  },
  codex: {
    logo: '/brand/codex.png',
    accent: 'bg-sky-500',
    bg: 'bg-sky-50',
    border: 'border-sky-100',
    text: 'text-sky-700',
  },
};

export function DashboardMetrics({
  accounts,
  providerStats,
  totalRequests,
  totalTokens,
  successRequests,
  failedRequests,
}: DashboardMetricsProps) {
  const summaries = useMemo(() => {
    const accountCounts = new Map<string, { total: number; enabled: number }>();

    accounts.forEach((acc) => {
      const provider = acc.provider || 'kiro';
      const current = accountCounts.get(provider) || { total: 0, enabled: 0 };
      current.total += 1;
      if (acc.enabled !== false && !acc.banned) current.enabled += 1;
      accountCounts.set(provider, current);
    });

    const statsMap = new Map<string, ProviderSummary>();
    providerStats.forEach((item) => {
      statsMap.set(item.provider || 'kiro', item);
    });

    accountCounts.forEach((counts, provider) => {
      if (!statsMap.has(provider)) {
        statsMap.set(provider, {
          provider,
          accounts: counts.total,
          activeAccounts: counts.enabled,
          requests: 0,
          totalTokens: 0,
        });
      }
    });

    return Array.from(statsMap.values()).map((item) => {
      const counts = accountCounts.get(item.provider) || { total: item.accounts || 0, enabled: item.activeAccounts || 0 };
      return {
        ...item,
        total: item.accounts ?? item.total ?? counts.total,
        enabled: item.activeAccounts ?? item.enabled ?? counts.enabled,
        tokens: item.totalTokens ?? item.tokens ?? 0,
      };
    }).sort((a, b) => {
      if (a.provider === 'kiro') return -1;
      if (b.provider === 'kiro') return 1;
      return a.provider.localeCompare(b.provider);
    });
  }, [accounts, providerStats]);

  const totalForRate = successRequests + failedRequests;
  const successRate = totalForRate > 0 ? Math.round((successRequests / totalForRate) * 100) : 0;

  return (
    <Card
      className="border-slate-200 h-full"
      title={
        <div className="flex items-center gap-2">
          <Icon icon="solar:chart-line-duotone" className="text-lg text-indigo-600" />
          <span className="font-bold text-slate-800">Hiệu suất hệ thống</span>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-dashed border-slate-200 p-3 bg-slate-50/60">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Success</div>
            <div className="mt-1 text-lg font-bold text-emerald-700">{successRequests.toLocaleString()}</div>
            <div className="text-[11px] text-slate-400">{successRate}% success rate</div>
          </div>
          <div className="rounded-xl border border-dashed border-slate-200 p-3 bg-slate-50/60">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Fail</div>
            <div className="mt-1 text-lg font-bold text-rose-600">{failedRequests.toLocaleString()}</div>
            <div className="text-[11px] text-slate-400">request lỗi</div>
          </div>
          <div className="rounded-xl border border-dashed border-slate-200 p-3 bg-slate-50/60">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Requests</div>
            <div className="mt-1 text-lg font-bold text-purple-700">{totalRequests.toLocaleString()}</div>
            <div className="text-[11px] text-slate-400">từ API keys</div>
          </div>
          <div className="rounded-xl border border-dashed border-slate-200 p-3 bg-slate-50/60">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Tokens</div>
            <div className="mt-1 text-lg font-bold text-cyan-700">{totalTokens.toLocaleString()}</div>
            <div className="text-[11px] text-slate-400">từ API keys</div>
          </div>
        </div>

        <div className="grid gap-3">
          {summaries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center text-sm text-slate-400">
              Chưa có provider nào
            </div>
          ) : (
            summaries.map((item) => {
              const visual = providerVisuals[item.provider] || {
                logo: '',
                accent: 'bg-slate-500',
                bg: 'bg-slate-50',
                border: 'border-slate-100',
                text: 'text-slate-700',
              };
              const activeRate = item.total > 0 ? Math.round((item.enabled / item.total) * 100) : 0;

              return (
                <div
                  key={item.provider}
                  className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div className={`absolute left-0 top-0 h-full w-1 ${visual.accent}`} />

                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${visual.bg} ${visual.border}`}>
                        {visual.logo ? (
                          <img
                            src={visual.logo}
                            alt={providerLabels[item.provider] || item.provider}
                            className="h-6 w-6 object-contain"
                          />
                        ) : (
                          <Icon icon="solar:server-square-line-duotone" className={`text-2xl ${visual.text}`} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-slate-800">
                            {providerLabels[item.provider] || item.provider.toUpperCase()}
                          </h3>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${visual.bg} ${visual.text}`}>
                            {activeRate}% live
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-slate-500">
                          {item.enabled}/{item.total} active accounts
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${visual.accent} transition-all duration-500`} style={{ width: `${activeRate}%` }} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Accounts</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">{item.enabled}/{item.total}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Requests</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">{item.requests.toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Tokens</div>
                      <div className="mt-1 truncate text-sm font-bold text-slate-800" title={item.tokens.toLocaleString()}>{item.tokens.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Card>
  );
}
