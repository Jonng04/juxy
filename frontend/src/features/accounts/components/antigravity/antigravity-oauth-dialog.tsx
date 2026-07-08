import { useEffect, useRef, useState, useCallback } from 'react';
import { Modal } from 'antd';
import { Icon } from '@iconify/react';
import { API_URL } from '../../../../lib/api';

interface AntigravityOAuthDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AntigravityOAuthDialog({ open, onClose, onSuccess }: AntigravityOAuthDialogProps) {
  const [loading, setLoading] = useState(false);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [manualCallbackUrl, setManualCallbackUrl] = useState('');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const successHandledRef = useRef(false);

  const clearPoll = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  };

  const startPolling = useCallback((flow_id: string) => {
    clearPoll();
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/antigravity/oauth/status?flowId=${flow_id}`);
        const data = await res.json();
        if (data.status === 'success') {
          clearPoll();
          if (!successHandledRef.current) {
            successHandledRef.current = true;
            setStatus('success');
            onSuccess();
          }
        } else if (data.status === 'error') {
          clearPoll();
          setErrorMsg(data.error_message || 'Đăng nhập thất bại.');
          setStatus('error');
        }
      } catch {
        // Ignore API failures and keep polling
      }
    }, 2000);
  }, [onSuccess]);

  const handleStart = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    setManualCallbackUrl('');
    try {
      const res = await fetch(`${API_URL}/antigravity/oauth/start`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Không thể khởi tạo phiên đăng nhập Google');
      const data = await res.json();
      setAuthUrl(data.authorization_url);
      setStatus('pending');
      window.open(data.authorization_url, '_blank');
      startPolling(data.flow_id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi kết nối API');
      setStatus('error');
    } finally {
      setLoading(false);
    }
  }, [startPolling]);

  const handleManualCallback = async () => {
    const callbackUrl = manualCallbackUrl.trim();
    if (!callbackUrl) {
      setErrorMsg('Vui lòng dán callback URL sau khi Google redirect.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_URL}/antigravity/oauth/manual-callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callback_url: callbackUrl }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.error_message || 'Callback URL không hợp lệ');
      }
      clearPoll();
      setStatus('success');
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể xử lý callback URL');
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => () => clearPoll(), []);

  useEffect(() => {
    if (open) {
      setAuthUrl(null);
      setErrorMsg('');
      setStatus('idle');
      setManualCallbackUrl('');
      successHandledRef.current = false;
      handleStart();
    } else {
      clearPoll();
    }
  }, [open, handleStart]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={460}
      className="custom-modal"
      title={null}
      closable={true}
    >
      <div className="py-4">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 ring-1 ring-slate-200">
            <img src="/brand/antigravity.png" alt="Antigravity" className="h-6 w-6 object-contain" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800 m-0">Đăng nhập tài khoản Antigravity</h3>
            <p className="text-xs text-slate-400 m-0">Đăng nhập tài khoản Google để thêm vào Pool</p>
          </div>
        </div>

        {/* Content Stages */}
        {status === 'idle' && loading && (
          <div className="flex flex-col items-center justify-center py-8 text-slate-400 gap-3">
            <Icon icon="svg-spinners:ring-resize" className="text-2xl text-blue-600" />
            <span className="text-sm">Đang kết nối tới Google OAuth...</span>
          </div>
        )}

        {status === 'pending' && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 p-4">
              <div className="flex gap-3">
                <Icon icon="solar:info-circle-line-duotone" className="text-blue-600 text-2xl shrink-0" />
                <div className="text-xs text-slate-600 leading-relaxed">
                  Một cửa sổ trình duyệt đã được mở để đăng nhập Google. Hãy hoàn thành các bước đồng ý quyền (Cloud Code Assist) và chờ hệ thống tự động nhận diện.
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center py-4 text-slate-400 gap-3">
              <Icon icon="svg-spinners:ring-resize" className="text-2xl text-blue-500" />
              <span className="text-sm text-slate-500 font-semibold">Đang đợi xác thực từ Google callback...</span>
            </div>

            {authUrl && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => window.open(authUrl, '_blank')}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white hover:bg-blue-700 transition-colors duration-200"
                >
                  <Icon icon="solar:arrow-right-up-linear" />
                  Mở lại liên kết đăng nhập
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Icon icon="solar:link-circle-line-duotone" className="text-lg text-slate-500" />
                Dán callback URL thủ công nếu trình duyệt không tự nhận
              </div>
              <textarea
                value={manualCallbackUrl}
                onChange={(event) => setManualCallbackUrl(event.target.value)}
                placeholder="Dán URL bắt đầu bằng http://localhost:51121/oauth-callback?..."
                className="min-h-20 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs text-slate-700 outline-none transition-colors focus:border-blue-300"
              />
              {errorMsg && <div className="text-xs font-medium text-rose-500">{errorMsg}</div>}
              <button
                type="button"
                onClick={handleManualCallback}
                disabled={loading || !manualCallbackUrl.trim()}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon icon={loading ? 'svg-spinners:180-ring' : 'solar:check-read-linear'} />
                Xác nhận callback URL
              </button>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="text-center py-6">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 border-2 border-dashed border-emerald-200 mb-4">
              <Icon icon="solar:check-circle-line-duotone" className="text-4xl animate-bounce" />
            </div>
            <h4 className="text-base font-bold text-slate-800 mb-1">Đăng nhập thành công!</h4>
            <p className="text-xs text-slate-400 mb-5">Tài khoản Google đã được kích hoạt và thêm vào Pool.</p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-5 text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Đóng cửa sổ
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="text-center py-6">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-500 border-2 border-dashed border-rose-200 mb-4">
              <Icon icon="solar:close-circle-line-duotone" className="text-4xl" />
            </div>
            <h4 className="text-base font-bold text-slate-800 mb-1">Lỗi đăng nhập</h4>
            <p className="text-xs text-rose-500 px-4 mb-5 leading-relaxed">{errorMsg}</p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Huỷ bỏ
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex h-9 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-700"
              >
                Thử lại
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
