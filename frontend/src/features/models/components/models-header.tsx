import { Typography, Popconfirm } from 'antd';
import { Icon } from '@iconify/react';

const { Title, Paragraph } = Typography;

interface ModelsHeaderProps {
  loading: boolean;
  onSync: () => void;
  onReset: () => void;
  onAdd: () => void;
}

export function ModelsHeader({ loading, onSync, onReset, onAdd }: ModelsHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <Title level={2} className="m-0! flex items-center gap-2 text-slate-800 font-bold tracking-tight">
          <Icon icon="solar:ghost-smile-line-duotone" className="text-emerald-600 text-4xl" />
          AI Models
        </Title>
        <Paragraph className="text-slate-500 mt-1 mb-0! text-base">
          Quản lý model public và định tuyến sang target model thực tế của provider.
        </Paragraph>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSync}
          disabled={loading}
          className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-dashed border-indigo-300 hover:border-indigo-400 font-semibold px-2.5 py-1 text-sm rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Icon icon="solar:refresh-line-duotone" className={`text-base ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ Providers</span>
        </button>
        
        <Popconfirm
          title="Khôi phục lại mảng Fallback và đồng bộ mới?"
          onConfirm={onReset}
          okText="Khôi phục"
          cancelText="Hủy"
        >
          <button
            type="button"
            className="flex items-center gap-1.5 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-dashed border-slate-300 hover:border-rose-300 font-semibold px-2.5 py-1 text-sm rounded-lg transition-colors"
          >
            <Icon icon="solar:restart-square-line-duotone" className="text-base" />
            <span>Reset</span>
          </button>
        </Popconfirm>
        
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border border-dashed border-emerald-400 font-semibold px-2.5 py-1 text-sm rounded-lg shadow-sm hover:shadow-md transition-all"
        >
          <Icon icon="solar:document-add-line-duotone" className="text-base" />
          <span>Thêm Model</span>
        </button>
      </div>
    </div>
  );
}
