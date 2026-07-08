import { Button, Input, Spin } from 'antd';
import { Icon } from '@iconify/react';
import { InlineBanner, MethodCard } from './codex-oauth-parts';
import type { FlowData, Method, Stage } from './codex-oauth-types';

type CodexOAuthContentProps = {
  stage: Stage;
  selectedMethod: Method;
  setSelectedMethod: (method: Method) => void;
  loading: boolean;
  flowData: FlowData | null;
  countdown: number;
  manualUrl: string;
  setManualUrl: (value: string) => void;
  manualLoading: boolean;
  errorMsg: string;
  onManualCallback: () => void;
};

function formatCountdown(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}:${sec.toString().padStart(2, '0')}` : `${sec}s`;
}

export function CodexOAuthContent({ stage, selectedMethod, setSelectedMethod, loading, flowData, countdown, manualUrl, setManualUrl, manualLoading, errorMsg, onManualCallback }: CodexOAuthContentProps) {
  if (stage === 'intro') {
    return (
      <div className="flex flex-col gap-3 py-0.5">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-slate-700">Chọn cách đăng nhập tài khoản OpenAI Codex.</p>
          <p className="text-xs text-slate-500">Trình duyệt sẽ mở tab đăng nhập OpenAI. Nếu callback không tự chạy, có thể dán URL thủ công.</p>
        </div>
        <div className="flex flex-col gap-3">
          <MethodCard
            selected={selectedMethod === 'browser'}
            onSelect={() => setSelectedMethod('browser')}
            icon={<Icon icon="solar:global-line-duotone" className="text-2xl" />}
            title="Browser"
            description="Mở trang đăng nhập OpenAI trong tab mới. Có thể dán callback URL nếu cần."
            recommended
          />
          <MethodCard
            selected={selectedMethod === 'device'}
            onSelect={() => setSelectedMethod('device')}
            icon={<Icon icon="solar:password-minimalistic-input-line-duotone" className="text-2xl" />}
            title="Device code"
            description="Nhập mã xác nhận trên trang OpenAI để cấp quyền và thêm tài khoản Codex."
          />
        </div>
        {loading && (
          <div className="flex items-center justify-center gap-2 text-sm text-slate-500 mt-2">
            <Spin size="small" /> Generating sign-in flow...
          </div>
        )}
      </div>
    );
  }

  if (stage === 'browser' && flowData) {
    return (
      <div className="flex flex-col gap-3 py-0.5">
        <InlineBanner color="green">
          <Spin size="small" />
          <span className="flex-1 font-medium">Đang chờ xác nhận từ trình duyệt...</span>
          {countdown > 0 && <span className="font-mono text-sm font-bold tabular-nums">{formatCountdown(countdown)}</span>}
        </InlineBanner>
        <p className="text-sm leading-relaxed text-slate-600">
          Một tab đăng nhập OpenAI đã được mở. Sau khi xác nhận xong, tài khoản sẽ tự thêm vào hệ thống.
        </p>
        <details className="group rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 transition-colors open:bg-white">
          <summary className="flex list-none cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700 outline-none hover:text-slate-900">
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-transform group-open:rotate-90">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M3 2L7 5L3 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            Dán callback URL nếu trình duyệt không tự quay lại
          </summary>
          <div className="mt-4 flex flex-col gap-3">
            <p className="text-xs leading-relaxed text-slate-500">
              Nếu tab không tự đóng, hãy copy toàn bộ URL hiện tại rồi dán vào đây. URL cần bắt đầu bằng <code className="rounded bg-slate-100 px-1">{flowData.callback_url}</code>.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="http://localhost:1455/auth/callback?code=..."
                className="w-full"
                styles={{ input: { borderRadius: 12, borderStyle: 'dashed', fontFamily: 'monospace', fontSize: 12, paddingBlock: 8 } }}
              />
              <Button
                type="primary"
                loading={manualLoading}
                disabled={!manualUrl.trim()}
                onClick={onManualCallback}
                className="w-full sm:w-auto rounded-xl border-dashed border-primary-800 bg-primary-900 shadow-none hover:bg-primary-700!"
              >
                Gửi
              </Button>
            </div>
          </div>
        </details>
      </div>
    );
  }

  if (stage === 'device' && flowData) {
    return (
      <div className="flex flex-col gap-4 py-0.5">
        <InlineBanner color="green">
          <Spin size="small" />
          <span className="flex-1 font-medium">Đang chờ bạn nhập mã trên OpenAI...</span>
          {countdown > 0 && <span className="font-mono text-sm font-bold tabular-nums">{formatCountdown(countdown)}</span>}
        </InlineBanner>
        <div className="rounded-2xl border border-dashed border-primary-200 bg-primary-50/50 p-4 text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Mã xác nhận</div>
          <div className="mt-2 select-all font-mono text-3xl font-black tracking-[0.25em] text-slate-900">{flowData.user_code}</div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">Nếu tab OpenAI không tự mở, bấm nút bên dưới rồi nhập mã này để cấp quyền Codex.</p>
        </div>
        {flowData.verification_url && (
          <Button
            type="primary"
            onClick={() => window.open(flowData.verification_url, '_blank')}
            className="h-10 rounded-xl border-dashed border-primary-800 bg-primary-900 font-bold shadow-none hover:bg-primary-700!"
          >
            Mở trang nhập mã
          </Button>
        )}
      </div>
    );
  }

  if (stage === 'success') {
    return (
      <div className="flex flex-col items-center gap-4 py-5 text-center animate-fade-in-up">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-emerald-200 bg-emerald-50 text-emerald-600">
          <Icon icon="solar:check-circle-line-duotone" className="text-3xl" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">Thêm tài khoản thành công</h3>
          <p className="mt-1 text-sm text-slate-500">Tài khoản OpenAI Codex đã được thêm vào pool.</p>
        </div>
      </div>
    );
  }

  if (stage === 'error') {
    return (
      <div className="flex flex-col items-center gap-4 py-5 text-center animate-fade-in-up">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-rose-200 bg-rose-50 text-rose-600">
          <Icon icon="solar:close-circle-line-duotone" className="text-3xl" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">Thêm tài khoản thất bại</h3>
          <p className="mt-1 max-w-sm wrap-break-words text-sm text-slate-500">{errorMsg || 'Có lỗi xảy ra trong quá trình đăng nhập.'}</p>
        </div>
      </div>
    );
  }

  return null;
}