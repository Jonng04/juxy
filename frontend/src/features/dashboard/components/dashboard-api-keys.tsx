import { Card, Typography } from 'antd';
import { Icon } from '@iconify/react';

const { Paragraph } = Typography;

type DashboardApiKeysProps = {
  totalApiKeyRequests: number;
  totalApiKeyTokens: number;
};

export function DashboardApiKeys({ totalApiKeyRequests, totalApiKeyTokens }: DashboardApiKeysProps) {
  return (
    <Card
      className="border-slate-200 h-full"
      title={
        <div className="flex items-center gap-2">
          <Icon icon="solar:activity-line-duotone" className="text-lg text-purple-650" />
          <span className="font-bold text-slate-800">Thống Kê API Keys</span>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-4 py-2">
        <div className="bg-slate-50 rounded-xl border border-slate-100 p-4 text-center">
          <div className="text-2xl font-bold text-purple-700">{totalApiKeyRequests.toLocaleString()}</div>
          <div className="text-xs font-semibold text-slate-500 mt-1">Tổng Requests qua Pool</div>
        </div>
        <div className="bg-slate-50 rounded-xl border border-slate-100 p-4 text-center">
          <div className="text-2xl font-bold text-purple-700">{totalApiKeyTokens.toLocaleString()}</div>
          <div className="text-xs font-semibold text-slate-500 mt-1">Tổng Tokens đã xử lý</div>
        </div>
      </div>
      
      <div className="mt-4 bg-purple-50/40 rounded-xl border border-purple-100/50 p-4">
        <h4 className="text-[11px] font-semibold text-purple-700 uppercase tracking-wider mb-2">Thông tin bảo mật</h4>
        <Paragraph className="text-xs text-slate-500 m-0 leading-relaxed">
          Tất cả request được chuyển tiếp qua các API keys được phân quyền và kiểm soát lưu lượng tự động nhằm bảo vệ hạn mức của pool tài khoản.
        </Paragraph>
      </div>
    </Card>
  );
}
