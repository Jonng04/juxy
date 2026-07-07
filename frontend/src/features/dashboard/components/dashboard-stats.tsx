import { Row, Col } from 'antd';
import { Icon } from '@iconify/react';

type DashboardStatsProps = {
  totalAccounts: number;
  activeCount: number;
  providerCount: number;
  activeApiKeysCount: number;
  totalApiKeys: number;
  totalRequests: number;
  totalTokens: number;
};

function StatCard({
  label,
  value,
  suffix,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  detail: string;
  icon: string;
  tone: 'emerald' | 'blue' | 'purple' | 'amber';
}) {
  const toneMap = {
    emerald: { icon: 'bg-emerald-50 text-emerald-500', dot: 'bg-emerald-400' },
    blue: { icon: 'bg-blue-50 text-blue-500', dot: 'bg-blue-400' },
    purple: { icon: 'bg-purple-50 text-purple-500', dot: 'bg-purple-400' },
    amber: { icon: 'bg-amber-50 text-amber-500', dot: 'bg-amber-400' },
  }[tone];

  return (
    <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl p-5">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1">{label}</div>
          <div className="flex items-baseline gap-1.5 min-h-9">
            <span className="text-3xl font-bold text-slate-800 tracking-tight">{value}</span>
            {suffix && <span className="text-sm font-semibold text-slate-400">{suffix}</span>}
          </div>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${toneMap.icon}`}>
          <Icon icon={icon} />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 min-w-0">
        <span className={`w-2 h-2 rounded-full shrink-0 ${toneMap.dot}`} />
        <span className="text-xs font-medium text-slate-500 truncate">{detail}</span>
      </div>
    </div>
  );
}

export function DashboardStats({
  totalAccounts,
  activeCount,
  providerCount,
  activeApiKeysCount,
  totalApiKeys,
  totalRequests,
  totalTokens,
}: DashboardStatsProps) {
  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          label="Accounts"
          value={activeCount}
          suffix={`/ ${totalAccounts}`}
          detail={`${providerCount} providers đang quản lý`}
          icon="solar:users-group-rounded-line-duotone"
          tone="emerald"
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          label="Providers"
          value={providerCount}
          detail="Kiro, Codex hoặc provider khác tách riêng"
          icon="solar:widget-5-line-duotone"
          tone="blue"
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          label="Requests"
          value={totalRequests.toLocaleString()}
          detail="Tổng request qua API keys"
          icon="solar:server-path-line-duotone"
          tone="purple"
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          label="Tokens"
          value={totalTokens.toLocaleString()}
          suffix={`${activeApiKeysCount}/${totalApiKeys} keys`}
          detail="Tổng token đã ghi nhận"
          icon="solar:key-minimalistic-line-duotone"
          tone="amber"
        />
      </Col>
    </Row>
  );
}
