import { Card, Typography } from 'antd';
import { Icon } from '@iconify/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const { Text } = Typography;

type DashboardChartProps = {
  analyticsData: any[];
  loadingAnalytics: boolean;
  timeRange: string;
  onTimeRangeChange: (val: string) => void;
};

const CustomTooltip = ({ active, payload, timeRange }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const dateObj = new Date(data.time);
    
    // Format tooltip depending on range
    const timeLabel = timeRange === '24h' 
      ? dateObj.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
      : dateObj.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

    return (
      <div className="bg-slate-900 text-white rounded-xl shadow-xl p-3 text-xs border border-slate-800">
        <div className="font-bold text-[11px] text-slate-400 mb-1">
          {timeLabel}
        </div>
        <div className="space-y-1">
          <div className="flex justify-between gap-4">
            <span>Yêu cầu:</span>
            <span className="font-bold">{data.requests}</span>
          </div>
          <div className="flex justify-between gap-4 text-emerald-400">
            <span>Thành công:</span>
            <span className="font-bold">{data.success}</span>
          </div>
          <div className="flex justify-between gap-4 text-rose-400">
            <span>Lỗi:</span>
            <span className="font-bold">{data.error}</span>
          </div>
          <div className="flex justify-between gap-4 text-indigo-300">
            <span>Độ trễ TB:</span>
            <span className="font-bold">{data.latency} ms</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export function DashboardChart({ analyticsData, loadingAnalytics, timeRange, onTimeRangeChange }: DashboardChartProps) {
  const totalRequests = analyticsData.reduce((acc, d) => acc + d.requests, 0);
  const totalSuccess = analyticsData.reduce((acc, d) => acc + d.success, 0);
  const totalError = analyticsData.reduce((acc, d) => acc + d.error, 0);
  const successRate = totalRequests > 0 ? ((totalSuccess / totalRequests) * 100).toFixed(1) : "100.0";
  const avgLatency = totalRequests > 0 ? Math.round(analyticsData.reduce((acc, d) => acc + (d.latency * d.requests), 0) / totalRequests) : 0;

  // Format data for Recharts XAxis
  const chartData = analyticsData.map(d => {
    const dt = new Date(d.time);
    return {
      ...d,
      timeFormatted: timeRange === '24h' ? `${dt.getHours()}h` : `${dt.getDate()}/${dt.getMonth() + 1}`
    };
  });

  return (
    <Card 
      className="border-slate-200"
      title={
        <div className="flex items-center justify-between w-full flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <Icon icon="solar:graph-up-line-duotone" className="text-xl text-primary-600" />
            <span className="font-bold text-slate-800 text-base">Biểu Đồ Lưu Lượng & Yêu Cầu</span>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-500"></span>
                <span>Thành công</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-rose-500"></span>
                <span>Lỗi</span>
              </div>
            </div>
            <div className="flex bg-slate-100/80 p-1 rounded-lg border border-slate-200/50">
              {['24h', '7d', '30d'].map(range => (
                <button
                  key={range}
                  onClick={() => onTimeRangeChange(range)}
                  className={`px-3.5 py-1 text-xs font-semibold rounded-md transition-all duration-200 ${
                    timeRange === range
                      ? 'bg-white text-emerald-600 shadow-sm border border-slate-200/60'
                      : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/40 border border-transparent'
                  }`}
                >
                  {range === '24h' ? '24 Giờ' : range === '7d' ? '7 Ngày' : '30 Ngày'}
                </button>
              ))}
            </div>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6 border-b border-slate-100 pb-4">
        <div>
          <Text className="text-slate-400 text-xs block font-semibold uppercase tracking-wider">Tổng requests ({timeRange})</Text>
          <Text className="text-xl font-bold text-slate-800">{totalRequests.toLocaleString()}</Text>
        </div>
        <div>
          <Text className="text-slate-400 text-xs block font-semibold uppercase tracking-wider">Thành công / Lỗi</Text>
          <Text className="text-xl font-bold text-emerald-600">
            {totalSuccess.toLocaleString()} <span className="text-slate-400 text-sm font-normal">/</span> <span className="text-rose-500">{totalError.toLocaleString()}</span>
          </Text>
        </div>
        <div>
          <Text className="text-slate-400 text-xs block font-semibold uppercase tracking-wider">Tỷ lệ thành công</Text>
          <Text className={`text-xl font-bold ${parseFloat(successRate) >= 95 ? 'text-emerald-600' : 'text-amber-500'}`}>{successRate}%</Text>
        </div>
        <div>
          <Text className="text-slate-400 text-xs block font-semibold uppercase tracking-wider">Độ trễ trung bình</Text>
          <Text className="text-xl font-bold text-indigo-650">{avgLatency} ms</Text>
        </div>
      </div>

      {loadingAnalytics ? (
        <div className="h-44 flex flex-col justify-center items-center gap-2 text-slate-400">
          <Icon icon="svg-spinners:ring-resize" className="text-2xl text-primary-500 animate-spin" />
          <span className="text-xs">Đang tải dữ liệu lưu lượng...</span>
        </div>
      ) : chartData.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-slate-400 text-xs italic">
          Chưa có dữ liệu thống kê lưu lượng cho thời gian này
        </div>
      ) : (
        <div className="h-[200px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorRequests" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="timeFormatted" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
                tickMargin={10}
                interval="preserveStartEnd"
                minTickGap={20}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
              />
              <Tooltip content={<CustomTooltip timeRange={timeRange} />} cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '3 3' }} />
              <Area 
                type="monotone" 
                dataKey="requests" 
                stroke="#10b981" 
                strokeWidth={2.5}
                fillOpacity={1} 
                fill="url(#colorRequests)" 
                activeDot={{ r: 6, fill: '#059669', stroke: '#fff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
