import { Input } from 'antd';
import { Icon } from '@iconify/react';

type CodexToolbarProps = {
  keyword: string;
  checkingAll: boolean;
  accountCount: number;
  onKeywordChange: (value: string) => void;
  onCheckAll: () => void;
  onOpenOauth: () => void;
};

export function CodexToolbar({ keyword, checkingAll, accountCount, onKeywordChange, onCheckAll, onOpenOauth }: CodexToolbarProps) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-5">
      <div className="flex items-center gap-3 py-1">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 ring-1 ring-slate-200">
          <img src="/brand/codex.png" alt="Codex" className="h-6 w-6 shrink-0 rounded-md object-contain" />
        </div>
        <div>
          <span className="block font-bold text-slate-800 text-base">OpenAI Codex Accounts</span>
          <span className="block text-xs text-slate-400">Quản lý tài khoản và kiểm tra quota gói Codex</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3 lg:justify-center">
        <div className="w-full sm:w-72 shrink-0">
          <Input
            placeholder="Tìm email / ID..."
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            allowClear
            prefix={<Icon icon="solar:magnifer-linear" className="text-slate-400 text-lg mr-1" />}
            className="rounded-lg py-1.5"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
        <button
          type="button"
          className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-dashed border-primary-800 bg-white px-4 text-[13px] font-semibold text-primary-800 transition-colors duration-200 hover:border-primary-400 hover:bg-primary-50 hover:text-primary-900 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onCheckAll}
          disabled={accountCount === 0 || checkingAll}
        >
          <Icon icon="solar:refresh-circle-line-duotone" className={checkingAll ? 'animate-spin text-[20px]' : 'text-[20px]'} />
          <span>Check plans</span>
        </button>
        <button
          type="button"
          className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-dashed border-primary-800 bg-primary-900 px-5 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-primary-700"
          onClick={onOpenOauth}
        >
          <Icon icon="solar:add-circle-line-duotone" className="text-[20px]" />
          <span>Thêm tài khoản</span>
        </button>
      </div>
    </div>
  );
}
