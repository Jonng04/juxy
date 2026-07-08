import { Space, Switch, Popconfirm } from 'antd';
import { Icon } from '@iconify/react';
import { providerLabel } from '../utils/formatters';

interface ModelCardProps {
  model: any;
  testingId: string | null;
  onTest: (model: any) => void;
  onToggleActive: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ModelCard({ model, testingId, onTest, onToggleActive, onDelete }: ModelCardProps) {
  const isCustom = model.source === 'custom';
  const isActive = model.active !== false;

  return (
    <div className={`rounded-2xl border bg-white overflow-hidden transition-all duration-300 group flex flex-col h-full ${isActive ? 'border-emerald-200 hover:border-emerald-400' : 'border-slate-200 opacity-75 grayscale-30'}`}>
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
             <div className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-colors ${isActive ? 'bg-emerald-50/50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                <Icon icon={isCustom ? 'solar:mask-happly-line-duotone' : 'solar:ghost-smile-line-duotone'} className="text-3xl" />
             </div>
             <div>
                <span className="font-semibold text-slate-800 block text-lg truncate max-w-[160px]" title={model.displayName}>{model.displayName}</span>
                <span className="font-mono text-xs text-slate-500 truncate max-w-[160px] block" title={model.id}>{model.id}</span>
             </div>
          </div>
          <Switch size="small" checked={isActive} onChange={() => onToggleActive(model.id)} />
        </div>

        <div className="space-y-3 flex-1 flex flex-col justify-end">
           <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-100/80">
             <div className="flex items-center justify-between mb-1.5">
               <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Provider receives</span>
               <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${isCustom ? 'bg-amber-100 text-amber-700 border border-amber-200/50' : 'bg-emerald-100 text-emerald-700 border border-emerald-200/50'}`}>
                 {isCustom ? 'Custom route' : 'Live'}
               </span>
             </div>
             <span className={`font-mono text-sm font-semibold block truncate ${isActive ? 'text-emerald-700' : 'text-slate-600'}`} title={model.targetModelId}>{model.targetModelId}</span>
           </div>
           
           <div className="flex items-center justify-between px-1">
              <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5"><Icon icon="solar:route-line-duotone" /> Provider</span>
              <span className={`inline-flex items-center justify-center text-[10px] tracking-wider font-bold uppercase px-2 py-0.5 rounded-md border ${
                model.provider === 'codex' ? 'bg-blue-50 text-blue-700 border-blue-200' : 
                model.provider === 'antigravity' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 
                'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                {providerLabel(model.provider)}
              </span>
           </div>
        </div>
      </div>

      <div className="bg-slate-50/50 border-t border-slate-100/80 px-5 py-3 flex items-center justify-between">
        <Space>
           <button
             type="button"
             onClick={() => onTest(model)}
             disabled={testingId === model.id}
             className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-dashed border-emerald-300 hover:border-emerald-400 font-semibold px-3 py-1 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
           >
             <Icon icon={testingId === model.id ? 'solar:refresh-line-duotone' : 'solar:test-tube-line-duotone'} className={`text-base ${testingId === model.id ? 'animate-spin' : ''}`} />
             <span className="text-xs">Test target</span>
           </button>
        </Space>
        
        <Popconfirm title="Xóa model này vĩnh viễn?" onConfirm={() => onDelete(model.id)} okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }}>
          <button
            type="button"
            className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-dashed border-rose-300 hover:border-rose-400 font-semibold px-2.5 py-1 rounded-lg flex items-center justify-center transition-colors"
          >
            <Icon icon="solar:trash-bin-trash-line-duotone" className="text-base" />
          </button>
        </Popconfirm>
      </div>
    </div>
  );
}
