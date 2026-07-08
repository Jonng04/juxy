import { useEffect, useRef, useState } from 'react';
import { Modal } from 'antd';
import { API_URL } from '../../../../lib/api';
import { CodexOAuthContent } from './codex-oauth-content';
import { CodexOAuthFooter } from './codex-oauth-footer';
import type { FlowData, Method, Stage } from './codex-oauth-types';

interface CodexOAuthDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export default function CodexOAuthDialog({ open, onClose, onSuccess }: CodexOAuthDialogProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [selectedMethod, setSelectedMethod] = useState<Method>(null);
  const [loading, setLoading] = useState(false);
  const [flowData, setFlowData] = useState<FlowData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearIntervals = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    pollRef.current = null;
    countdownRef.current = null;
  };

  useEffect(() => () => clearIntervals(), []);

  useEffect(() => {
    if (open) {
      setStage('intro');
      setSelectedMethod(null);
      setFlowData(null);
      setErrorMsg('');
      setManualUrl('');
    } else {
      clearIntervals();
    }
  }, [open]);

  const startPolling = (flow_id: string, intervalSec: number = 3) => {
    clearIntervals();
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/codex/oauth/status?flowId=${flow_id}`);
        const data = await res.json();
        if (data.status === 'success') {
          clearIntervals();
          setStage('success');
          onSuccess();
        } else if (data.status === 'error') {
          clearIntervals();
          setErrorMsg(data.error_message || 'Unknown error');
          setStage('error');
        }
      } catch { /* keep polling */ }
    }, intervalSec * 1000);
  };

  const startCountdown = (seconds: number) => {
    setCountdown(seconds);
    countdownRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleStart = async () => {
    if (!selectedMethod) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/codex/oauth/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: selectedMethod }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Start OAuth failed');
      setFlowData(data);
      setStage(data.method === 'device' ? 'device' : 'browser');
      if (data.authorization_url) window.open(data.authorization_url, '_blank');
      if (data.verification_url) window.open(data.verification_url, '_blank');
      startPolling(data.flow_id, data.interval_seconds || 2);
      startCountdown(data.expires_in_seconds || 900);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err));
      setStage('error');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCallback = async () => {
    if (!manualUrl.trim() || !flowData) return;
    setManualLoading(true);
    try {
      const res = await fetch(`${API_URL}/codex/oauth/manual-callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callback_url: manualUrl.trim(), flow_id: flowData.flow_id }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        clearIntervals();
        setStage('success');
        onSuccess();
      } else {
        setErrorMsg(data.error_message || 'Manual callback failed');
        setStage('error');
      }
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err));
      setStage('error');
    } finally {
      setManualLoading(false);
    }
  };

  const handleClose = () => { clearIntervals(); onClose(); };
  const handleBack = () => { clearIntervals(); setStage('intro'); };



  return (
    <Modal
      open={open}
      onCancel={handleClose}
      footer={null}
      width={520}
      centered
      title={
        <div className="flex items-center gap-2.5 pb-0.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50">
            <img src="/brand/codex.png" alt="Codex" className="h-5 w-5 object-contain" />
          </div>
          <div>
            <span className="block text-base font-bold text-slate-900">
              {stage === 'success' ? 'Account added' : stage === 'error' ? 'Authorization failed' : 'Add OpenAI Codex account'}
            </span>
            <span className="block text-xs text-slate-400">
              Kết nối tài khoản Codex vào hệ thống
            </span>
          </div>
        </div>
      }
      destroyOnHidden
      className="dashed-modal"
      styles={{
        header: { borderBottom: '1px dashed #e2e8f0', padding: '10px 8px 8px', marginBottom: 0 },
        body: { padding: '8px' },
      }}
    >
      <CodexOAuthContent
        stage={stage}
        selectedMethod={selectedMethod}
        setSelectedMethod={setSelectedMethod}
        loading={loading}
        flowData={flowData}
        countdown={countdown}
        manualUrl={manualUrl}
        setManualUrl={setManualUrl}
        manualLoading={manualLoading}
        errorMsg={errorMsg}
        onManualCallback={handleManualCallback}
      />
      <CodexOAuthFooter
        stage={stage}
        loading={loading}
        selectedMethod={selectedMethod}
        flowData={flowData}
        onClose={handleClose}
        onStart={handleStart}
        onBack={handleBack}
      />
    </Modal>
  );
}
