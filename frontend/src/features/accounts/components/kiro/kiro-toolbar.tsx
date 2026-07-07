import { Button, Input, Select, Tag } from 'antd';
import { Icon } from '@iconify/react';

type KiroToolbarProps = {
  keyword: string;
  status: string;
  selectedCount: number;
  onKeywordChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onBatchAction: (action: string) => void;
  onOpenAuth: () => void;
};

export function KiroToolbar({ keyword, status, selectedCount, onKeywordChange, onStatusChange, onBatchAction, onOpenAuth }: KiroToolbarProps) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-5">
      <div className="flex items-center gap-3 py-1">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 ring-1 ring-slate-200">
          <img src="/brand/kiro.svg" alt="Kiro" className="h-[22px] w-[22px] shrink-0 object-contain" />
        </div>
        <div>
          <span className="block font-bold text-slate-800 text-base">Tài khoản Kiro (AWS)</span>
          <span className="block text-xs text-slate-400">Quản lý tài khoản CodeWhisperer</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3 lg:justify-center">
        <div className="w-full sm:w-64 shrink-0">
          <Input
            placeholder="Tìm email / ID..."
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            allowClear
            prefix={<Icon icon="solar:magnifer-linear" className="text-slate-400 text-lg mr-1" />}
            className="rounded-lg py-1.5"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Select
            value={status}
            onChange={onStatusChange}
            style={{ width: 130 }}
            options={[
              { value: 'all', label: <span className="flex items-center gap-1.5 font-medium text-slate-700"><Icon icon="solar:filter-linear" className="text-slate-400" /> Tất cả</span> },
              { value: 'enabled', label: <span className="flex items-center gap-1.5 font-medium text-slate-700"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Enabled</span> },
              { value: 'disabled', label: <span className="flex items-center gap-1.5 font-medium text-slate-700"><span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> Disabled</span> },
              { value: 'banned', label: <span className="flex items-center gap-1.5 font-medium text-slate-700"><span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Banned</span> },
            ]}
          />
        </div>
        {selectedCount > 0 && (
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1 shrink-0 overflow-x-auto">
            <Tag color="indigo" className="m-0 border-0 font-bold px-2 py-0.5 text-xs">Chọn {selectedCount}</Tag>
            <div className="h-4 w-px bg-slate-200 mx-1" />
            <Button size="small" type="text" className="text-xs font-medium text-slate-650 hover:text-indigo-600 px-2" onClick={() => onBatchAction('enable')}>Enable</Button>
            <Button size="small" type="text" className="text-xs font-medium text-slate-650 hover:text-indigo-600 px-2" onClick={() => onBatchAction('disable')}>Disable</Button>
            <Button size="small" type="text" className="text-xs font-medium text-slate-650 hover:text-indigo-600 px-2" onClick={() => onBatchAction('refresh')}>Refresh</Button>
            <div className="h-4 w-px bg-slate-200 mx-1" />
            <Button size="small" type="text" danger className="text-xs font-medium px-2 hover:bg-rose-50 rounded" onClick={() => onBatchAction('delete')}>Xóa</Button>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0 shrink-0">
        <button
          type="button"
          className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-dashed border-primary-800 bg-primary-900 px-5 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-primary-700"
          onClick={onOpenAuth}
        >
          <Icon icon="solar:add-circle-bold-duotone" className="text-[20px]" />
          <span>Thêm tài khoản</span>
        </button>
      </div>
    </div>
  );
}
