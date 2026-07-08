import { useState, useEffect, useCallback } from "react";
import { Card, Button, Select, Typography, Row, Col, message, Tooltip } from "antd";
import { Icon } from "@iconify/react";
import { API_URL } from "../lib/api";
import DataTable from "../components/common/DataTable";

const { Text } = Typography;

const STATUS_CONFIG = {
  success: { color: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500", label: "Thành công" },
  error:   { color: "bg-rose-50 text-rose-700 border-rose-200",     dot: "bg-rose-500",     label: "Lỗi" },
  started: { color: "bg-slate-100 text-slate-600 border-slate-200", dot: "bg-slate-400",    label: "Bắt đầu" },
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.started;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.color}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function formatTime(iso) {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    return d.toLocaleString("vi-VN", { hour12: false, dateStyle: "short", timeStyle: "medium" });
  } catch { return iso; }
}

export default function Logs() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterModel, setFilterModel] = useState<string | undefined>(undefined);
  const [filterAccount, setFilterAccount] = useState<string | undefined>(undefined);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (filterStatus !== "all") params.set("status", filterStatus);
      if (filterModel) params.set("model", filterModel);
      if (filterAccount) params.set("account", filterAccount);
      const res = await fetch(`${API_URL}/api/logs?${params}`);
      const data = await res.json();
      if (data.success) {
        setLogs((data.logs || []).map((l, i) => ({ ...l, __key: `${l.time}-${i}` })));
        setTotal(data.total || 0);
      }
    } catch {
      message.error("Không thể tải nhật ký logs");
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterModel, filterAccount]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(loadLogs, 5000);
    return () => clearInterval(t);
  }, [autoRefresh, loadLogs]);

  const handleClearLogs = async () => {
    try {
      await fetch(`${API_URL}/api/logs`, { method: "DELETE" });
      setLogs([]);
      setTotal(0);
      message.success("Đã xóa toàn bộ nhật ký logs");
    } catch { message.error("Xóa nhật ký logs thất bại"); }
  };

  const successCount = logs.filter(l => l.status === "success").length;
  const errorCount   = logs.filter(l => l.status === "error").length;
  const durLogs = logs.filter(l => (l.duration || 0) > 0);
  const avgDuration = durLogs.length > 0
    ? Math.round(durLogs.reduce((s, l) => s + l.duration, 0) / durLogs.length)
    : 0;

  const totalTokens = logs.reduce((s, l) => s + (typeof l.tokens === 'number' ? l.tokens : 0) + (typeof l.output_tokens === 'number' ? l.output_tokens : 0), 0);

  const uniqueModels = Array.from(new Set(logs.map(l => l.model).filter(Boolean))).sort();
  const uniqueAccounts = Array.from(new Set(logs.map(l => l.account).filter(Boolean))).sort();


  const columns = [
    {
      title: "Thời gian",
      dataIndex: "time",
      width: 160,
      render: (v) => <span className="text-sm text-slate-650 whitespace-nowrap">{formatTime(v)}</span>,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 120,
      render: (v) => <StatusBadge status={v} />,
    },
    {
      title: "Endpoint",
      dataIndex: "endpoint",
      width: 180,
      render: (v) => <Text className="text-sm font-mono text-slate-700 whitespace-nowrap">{v || "-"}</Text>,
    },
    {
      title: "Model",
      dataIndex: "model",
      width: 220,
      render: (v) => v ? <span className="text-sm font-mono bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-100 whitespace-nowrap">{v}</span> : "-",
    },
    {
      title: "API Key",
      dataIndex: "userId",
      width: 150,
      render: (v) => v ? <span className="text-sm font-semibold text-slate-700 whitespace-nowrap bg-slate-100 px-2 py-0.5 rounded">{v}</span> : <span className="text-xs text-slate-400 italic">ẩn danh</span>,
    },
    {
      title: "Tài khoản",
      dataIndex: "account",
      width: 200,
      render: (v) => <span className="text-sm text-slate-700 whitespace-nowrap" title={v}>{v || "-"}</span>,
    },
    {
      title: "Tokens",
      dataIndex: "tokens",
      width: 100,
      render: (v) => <span className="text-sm font-semibold tabular-nums text-slate-600">{v ? v.toLocaleString() : "-"}</span>,
    },
    {
      title: "Duration",
      dataIndex: "duration",
      width: 110,
      render: (v) => v > 0 ? (
        <span className={`text-sm font-semibold tabular-nums ${v > 5000 ? "text-rose-600" : v > 2000 ? "text-amber-600" : "text-emerald-600"}`}>{v.toLocaleString()}ms</span>
      ) : "-",
    },
    {
      title: "Chi tiết / Lỗi",
      dataIndex: "error",
      render: (v, row) => v ? (
        <Tooltip title={v} overlayStyle={{ maxWidth: 400 }}>
          <span className="text-sm text-rose-600 cursor-help truncate max-w-[240px] block">{v}</span>
        </Tooltip>
      ) : row.targetModel && row.targetModel !== row.model ? (
        <span className="text-sm text-slate-450">to {row.targetModel}</span>
      ) : "-",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Icon icon="solar:clipboard-list-line-duotone" className="text-indigo-600 text-3xl" />
            Request Logs
          </h2>
          <p className="text-slate-500 text-sm mt-0.5">Lịch sử request qua proxy — tổng {total.toLocaleString()} entries</p>
        </div>
      </div>

      <Row gutter={[16, 16]}>
        {[
          { label: "Tổng Request", value: total.toLocaleString(), subLabel: `${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(totalTokens)} tokens`, icon: "solar:server-square-update-line-duotone", color: "text-slate-700" },
          { label: "Thành công", value: successCount.toLocaleString(), icon: "solar:check-circle-line-duotone", color: "text-emerald-600" },
          { label: "Lỗi", value: errorCount.toLocaleString(), icon: "solar:close-circle-line-duotone", color: "text-rose-600" },
          { label: "Avg latency", value: `${avgDuration}ms`, icon: "solar:clock-circle-line-duotone", color: "text-indigo-600" },
        ].map(s => (
          <Col key={s.label} xs={12} sm={6}>
            <Card className="border border-slate-200 shadow-none rounded-xl" styles={{ body: { padding: "14px 16px" } }}>
              <div className="flex items-center gap-3">
                <Icon icon={s.icon} className={`text-2xl ${s.color}`} />
                <div>
                  <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-slate-400">
                    {s.label}
                    {s.subLabel && <span className="ml-1 text-[10px] bg-slate-100 px-1 py-0.5 rounded text-slate-500 font-medium">{s.subLabel}</span>}
                  </div>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <DataTable
        title={
          <div className="flex items-center gap-2">
            <Icon icon="solar:list-down-line-duotone" className="text-indigo-600 text-lg" />
            <span className="font-bold text-slate-800 text-base">Danh sách Request</span>
          </div>
        }
        extraFilters={
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-xs text-slate-500 mb-1 font-semibold">Trạng thái</div>
              <Select
                value={filterStatus}
                onChange={setFilterStatus}
                style={{ width: 140 }}
                options={[
                  { value: "all", label: <span className="flex items-center gap-1.5 font-medium text-slate-705"><Icon icon="solar:filter-linear" className="text-slate-400" /> Tất cả</span> },
                  { value: "success", label: <span className="flex items-center gap-1.5 font-medium text-slate-705"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Thành công</span> },
                  { value: "error", label: <span className="flex items-center gap-1.5 font-medium text-slate-705"><span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Lỗi</span> }
                ]}
              />
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1 font-semibold">Model</div>
              <Select
                value={filterModel}
                onChange={setFilterModel}
                placeholder="Lọc model..."
                style={{ width: 190 }}
                allowClear
                showSearch
                options={uniqueModels.map(m => ({ value: m, label: m }))}
              />
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1 font-semibold">Tài khoản</div>
              <Select
                value={filterAccount}
                onChange={setFilterAccount}
                placeholder="Lọc tài khoản..."
                style={{ width: 190 }}
                allowClear
                showSearch
                options={uniqueAccounts.map(a => ({ value: a, label: a }))}
              />
            </div>
          </div>
        }
        extraActions={
          <div className="flex gap-2 flex-wrap items-end self-end pt-5">
            <Button loading={loading} onClick={loadLogs} icon={<Icon icon="solar:refresh-line-duotone" className="text-base" />} className="font-semibold">Tải lại</Button>
            <Button
              className={autoRefresh ? "bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold" : "font-semibold"}
              icon={<Icon icon={autoRefresh ? "solar:pause-line-duotone" : "solar:play-line-duotone"} className="text-base" />}
              onClick={() => setAutoRefresh(v => !v)}
            >
              {autoRefresh ? "Dừng auto" : "Auto (5s)"}
            </Button>
            <Button danger icon={<Icon icon="solar:trash-bin-trash-line-duotone" className="text-base" />} onClick={handleClearLogs} className="font-semibold">Xóa logs</Button>
          </div>
        }
        dataSource={logs}
        columns={columns}
        rowKey={(r) => r.__key}
        loading={loading}
        size="middle"
        pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: [25, 50, 100, 200] }}
        rowClassName={r => r.status === "error" ? "bg-rose-50/40" : ""}
      />
    </div>
  );
}
