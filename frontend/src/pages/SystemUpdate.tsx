import { useCallback, useEffect, useState } from 'react';
import { message, Card, Col, Row, Tag } from 'antd';
import { Icon } from '@iconify/react';
import { API_URL } from '../lib/api';

type VersionInfo = {
  success?: boolean;
  current?: string;
  latest?: string;
  hasUpdate?: boolean;
  remoteUrl?: string;
  error?: string;
  remote?: {
    version?: string;
    releasedAt?: string;
    changelog?: string[] | string;
  } | null;
};

function VersionStat({ icon, label, value, tone }: { icon: string; label: string; value?: string; tone: 'blue' | 'emerald' | 'amber' }) {
  const toneMap = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
  };

  return (
    <Card className="rounded-2xl border-2 border-dashed border-slate-200 bg-white" styles={{ body: { padding: 18 } }}>
      <div className="flex items-center gap-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${toneMap[tone]}`}>
          <Icon icon={icon} className="text-2xl" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wide text-slate-400">{label}</div>
          <div className="mt-1 truncate font-mono text-xl font-black text-slate-900">{value || '-'}</div>
        </div>
      </div>
    </Card>
  );
}

export default function SystemUpdate() {
  const [messageApi, contextHolder] = message.useMessage();
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [log, setLog] = useState('');
  const [checking, setChecking] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [loadingLog, setLoadingLog] = useState(false);

  const checkVersion = useCallback(async (showToast = true) => {
    setChecking(true);
    try {
      const res = await fetch(`${API_URL}/api/system/version`);
      const data = await res.json();
      setVersionInfo(data);
      if (showToast) {
        if (data.hasUpdate) messageApi.success(`Có bản cập nhật ${data.latest}`);
        else if (data.success) messageApi.success('Đang là phiên bản mới nhất');
        else messageApi.warning(data.error || 'Không kiểm tra được phiên bản remote');
      }
    } catch (err: any) {
      if (showToast) messageApi.error(err.message || 'Không kiểm tra được cập nhật');
    } finally {
      setChecking(false);
    }
  }, [messageApi]);

  const loadLog = useCallback(async () => {
    setLoadingLog(true);
    try {
      const res = await fetch(`${API_URL}/api/system/update/log?lines=500`);
      const data = await res.json();
      setLog(data.log || '');
    } catch (err: any) {
      messageApi.error(err.message || 'Không đọc được update log');
    } finally {
      setLoadingLog(false);
    }
  }, [messageApi]);

  useEffect(() => {
    checkVersion(false);
    loadLog();
  }, [checkVersion, loadLog]);

  const startUpdate = async () => {
    if (!versionInfo?.hasUpdate) {
      messageApi.warning(versionInfo ? 'Đang là phiên bản mới nhất, không cần cập nhật' : 'Hãy kiểm tra cập nhật trước');
      return;
    }
    const ok = window.confirm('Hệ thống sẽ pull code mới, build lại Docker và restart container. Trang web có thể mất kết nối 10-60 giây. Tiếp tục?');
    if (!ok) return;
    setUpdating(true);
    try {
      const res = await fetch(`${API_URL}/api/system/update`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.detail || data.error || 'Không bắt đầu update được');
      messageApi.success(`Đã bắt đầu cập nhật ${data.current || ''} -> ${data.latest || ''}`);
      await loadLog();
    } catch (err: any) {
      messageApi.error(err.message || 'Không bắt đầu update được');
    } finally {
      setUpdating(false);
    }
  };

  const rawChangelog = versionInfo?.remote?.changelog;
  const changelog = Array.isArray(rawChangelog)
    ? rawChangelog
    : typeof rawChangelog === 'string'
      ? rawChangelog.split('\n').map(item => item.trim()).filter(Boolean)
      : [];

  const hasUpdate = Boolean(versionInfo?.hasUpdate);

  return (
    <>
      {contextHolder}
      <div className="space-y-6 w-full">
      <div className="relative overflow-hidden rounded-3xl border-2 border-dashed border-slate-200 bg-white p-5 md:p-6">
        <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-blue-50 blur-2xl" />
        <div className="absolute bottom-0 left-1/3 h-28 w-28 rounded-full bg-emerald-50 blur-2xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
              <Icon icon="solar:download-square-line-duotone" className="text-3xl" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="m-0 text-2xl font-bold text-slate-900">Cập nhật hệ thống</h2>
                <Tag color={hasUpdate ? 'warning' : 'success'} className="m-0 rounded-full font-semibold">
                  {hasUpdate ? 'Có bản mới' : 'Mới nhất'}
                </Tag>
              </div>
              <p className="m-0 mt-1 text-sm text-slate-500">Quản lý version, changelog và rebuild Docker trên VPS.</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => checkVersion(true)}
              disabled={checking || updating}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon icon={checking ? 'svg-spinners:ring-resize' : 'solar:refresh-circle-line-duotone'} className="text-lg" />
              Kiểm tra cập nhật
            </button>
            <button
              type="button"
              onClick={startUpdate}
              disabled={updating || checking || !hasUpdate}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-600 bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:border-blue-700 hover:bg-blue-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <Icon icon={updating ? 'svg-spinners:ring-resize' : 'solar:bolt-circle-line-duotone'} className="text-lg" />
              Cập nhật ngay
            </button>
          </div>
        </div>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <VersionStat icon="solar:box-line-duotone" label="Phiên bản hiện tại" value={versionInfo?.current} tone="blue" />
        </Col>
        <Col xs={24} md={8}>
          <VersionStat icon="solar:cloud-download-line-duotone" label="Phiên bản mới nhất" value={versionInfo?.latest} tone="emerald" />
        </Col>
        <Col xs={24} md={8}>
          <VersionStat icon={hasUpdate ? 'solar:danger-triangle-line-duotone' : 'solar:check-circle-line-duotone'} label="Trạng thái" value={hasUpdate ? 'Có bản cập nhật' : 'Version mới nhất'} tone={hasUpdate ? 'amber' : 'emerald'} />
        </Col>
      </Row>

      {versionInfo?.error && (
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
          {versionInfo.error}
        </div>
      )}

      <Row gutter={[20, 20]} align="stretch">
        <Col xs={24} xl={10}>
          <Card className="h-full rounded-2xl border-2 border-dashed border-slate-200 bg-white" styles={{ body: { padding: 20 } }}>
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <Icon icon="solar:document-add-line-duotone" className="text-xl text-purple-500" />
                  Changelog
                </h3>
                <p className="m-0 mt-1 text-xs text-slate-400">Nội dung từ remote version.json.</p>
              </div>
              <span className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1 font-mono text-xs font-bold text-slate-600">
                {versionInfo?.remote?.version || versionInfo?.latest || '-'}
              </span>
            </div>

            {versionInfo?.remote?.releasedAt && (
              <div className="mb-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
                Released: {versionInfo.remote.releasedAt}
              </div>
            )}

            {changelog.length > 0 ? (
              <div className="space-y-2">
                {changelog.map((item, index) => (
                  <div key={`${item}-${index}`} className="flex gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
                    <Icon icon="solar:check-circle-bold-duotone" className="mt-0.5 shrink-0 text-lg text-emerald-500" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-400">
                Remote version.json chưa có changelog.
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} xl={14}>
          <Card className="h-full rounded-2xl border-2 border-dashed border-slate-200 bg-white" styles={{ body: { padding: 20 } }}>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <Icon icon="solar:terminal-line-duotone" className="text-xl text-slate-600" />
                  Update Log
                </h3>
                <p className="m-0 mt-1 text-xs text-slate-400">Log từ data/update.log trên VPS.</p>
              </div>
              <button
                type="button"
                onClick={loadLog}
                disabled={loadingLog}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Icon icon={loadingLog ? 'svg-spinners:ring-resize' : 'solar:document-text-line-duotone'} className="text-lg" />
                Làm mới log
              </button>
            </div>
            <pre className="min-h-[360px] max-h-[520px] overflow-auto rounded-2xl border border-slate-800 bg-slate-950 p-4 text-[12px] leading-relaxed text-slate-200 shadow-inner">
              {log || 'Chưa có log update.'}
            </pre>
          </Card>
        </Col>
      </Row>
      </div>
    </>
  );
}
