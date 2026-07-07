import { Card } from 'antd';
import { Icon } from '@iconify/react';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from 'recharts';

type DistributionItem = { name: string; value: number };

type DashboardDistributionProps = {
  providerDist: DistributionItem[];
  modelDist: DistributionItem[];
  loading: boolean;
};

const PROVIDER_COLORS: Record<string, string> = {
  kiro: '#10b981', // emerald-500
  codex: '#3b82f6', // blue-500
  antigravity: '#8b5cf6', // indigo-500
  anthropic: '#f59e0b', // amber-500
  unknown: '#94a3b8' // slate-400
};

// A fallback color palette for models
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658', '#f4a261', '#e76f51', '#2a9d8f'];

export function DashboardDistribution({ providerDist, modelDist, loading }: DashboardDistributionProps) {
  
  const hasProviderData = providerDist && providerDist.length > 0;
  const hasModelData = modelDist && modelDist.length > 0;

  return (
    <Card 
      className="border-slate-200 h-full"
      title={
        <div className="flex items-center gap-2">
          <Icon icon="solar:pie-chart-2-line-duotone" className="text-xl text-primary-600" />
          <span className="font-bold text-slate-800 text-base">Phân Bổ Tỷ Trọng</span>
        </div>
      }
      loading={loading}
    >
      <div className="flex flex-col gap-6">
        {/* Provider Distribution */}
        <div>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Theo Provider</div>
          {!hasProviderData ? (
            <div className="h-[140px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50">
              Chưa có dữ liệu
            </div>
          ) : (
            <div className="h-[140px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={providerDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={60}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {providerDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PROVIDER_COLORS[entry.name.toLowerCase()] || COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                  />
                  <Legend verticalAlign="middle" align="right" layout="vertical" iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: '500' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Model Distribution */}
        <div className="border-t border-slate-100 pt-4">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Top Models</div>
          {!hasModelData ? (
            <div className="h-[180px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50">
              Chưa có dữ liệu
            </div>
          ) : (
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={modelDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={1}
                    dataKey="value"
                  >
                    {modelDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                    formatter={(value: number) => [`${value} reqs`, 'Requests']}
                  />
                  <Legend 
                    verticalAlign="middle" 
                    align="right" 
                    layout="vertical" 
                    iconType="circle" 
                    wrapperStyle={{ fontSize: '10px', fontWeight: '500', maxWidth: '120px' }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
