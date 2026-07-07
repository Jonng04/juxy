import { Spin } from 'antd';
import { Icon } from '@iconify/react';
import type { FlowData, Method, Stage } from './codex-oauth-types';

type CodexOAuthFooterProps = {
  stage: Stage;
  loading: boolean;
  selectedMethod: Method;
  flowData: FlowData | null;
  onClose: () => void;
  onStart: () => void;
  onBack: () => void;
};

export function CodexOAuthFooter({ stage, loading, selectedMethod, flowData, onClose, onStart, onBack }: CodexOAuthFooterProps) {
    if (stage === 'intro') {
      return (
        <div className="mt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-dashed border-slate-200 pt-3">
          <button type="button" onClick={onClose} className="inline-flex w-full sm:w-auto h-10 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900">
            Cancel
          </button>
          <button type="button" disabled={loading || !selectedMethod} onClick={onStart} className="inline-flex w-full sm:w-auto h-10 items-center justify-center rounded-xl border border-dashed border-primary-800 bg-primary-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">
            {loading ? <Spin size="small" /> : 'Continue →'}
          </button>
        </div>
      );
    }
    if (stage === 'browser') {
      return (
        <div className="mt-3 flex flex-col sm:flex-row sm:justify-between gap-2 border-t border-dashed border-slate-200 pt-3">
          <button type="button" onClick={() => flowData?.authorization_url && window.open(flowData.authorization_url, '_blank')} className="inline-flex w-full sm:w-auto h-10 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900">
            <Icon icon="solar:refresh-line-duotone" />
            <span>Open again</span>
          </button>
          <button type="button" onClick={onBack} className="inline-flex w-full sm:w-auto h-10 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900">
            Cancel
          </button>
        </div>
      );
    }
    if (stage === 'success') {
      return (
        <div className="mt-3 flex flex-col sm:flex-row sm:justify-end border-t border-dashed border-slate-200 pt-3">
          <button type="button" onClick={onClose} className="inline-flex w-full sm:w-auto h-10 items-center justify-center rounded-xl border border-dashed border-primary-800 bg-primary-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-700">
            Done
          </button>
        </div>
      );
    }
    if (stage === 'error') {
      return (
        <div className="mt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-dashed border-slate-200 pt-3">
          <button type="button" onClick={onBack} className="inline-flex w-full sm:w-auto h-10 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900">
            Try again
          </button>
          <button type="button" onClick={onClose} className="inline-flex w-full sm:w-auto h-10 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900">
            Close
          </button>
        </div>
      );
    }
    return null;
}