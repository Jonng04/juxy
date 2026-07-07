import { Card, Tag } from 'antd';
import { Icon } from '@iconify/react';

type DashboardRoutingProps = {
  groupCounts: Record<string, number>;
  totalAccounts: number;
};

export function DashboardRouting({ groupCounts, totalAccounts }: DashboardRoutingProps) {
  return (
    <Card
      className="border-slate-200 h-full"
      title={
        <div className="flex items-center gap-2">
          <Icon icon="solar:diagram-line-duotone" className="text-lg text-emerald-650" />
          <span className="font-bold text-slate-800">Phân Phối Nhóm Định Tuyến (Routing Groups)</span>
        </div>
      }
    >
      {Object.keys(groupCounts).length === 0 ? (
        <div className="text-center py-6 text-slate-400 text-xs italic">Chưa cấu hình nhóm định tuyến nào</div>
      ) : (
        <div className="space-y-3">
          {Object.entries(groupCounts).map(([group, count]) => {
            const countNum = count as number;
            const pct = totalAccounts > 0 ? Math.round((countNum / totalAccounts) * 100) : 0;
            return (
              <div key={group} className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Tag color={group === 'default' ? 'default' : 'purple'} className="m-0 text-xs font-semibold px-2 py-0.5 border-0">
                    {group}
                  </Tag>
                  <span className="text-xs text-slate-400 font-semibold">{countNum} tài khoản</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-slate-700">{pct}%</span>
                  <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
