import { useState, useEffect, useCallback, type ReactNode } from "react";
import { Card, Form, Input, InputNumber, Switch, Select, message, Row, Col } from "antd";
import type { FormProps } from "antd";
import { Icon } from "@iconify/react";
import { API_URL } from "../lib/api";

interface SettingsData {
  host?: string;
  port?: number;
  proxyURL?: string;
  requestTimeout?: number;
  maxRetries?: number;
  logMaxEntries?: number;
  logRetentionDays?: number;
  autoRefreshInterval?: number;
  autoCheckIntervalMinutes?: number;
  codexUsageRefreshEnabled?: boolean;
  codexUsageRefreshIntervalSeconds?: number;
  codexUsageFetchTimeoutSeconds?: number;
  codexUsageFetchMaxRetries?: number;
  allowOverUsage?: boolean;
  preferredKiroEndpoint?: string;
  endpointFallbackEnabled?: boolean;
  thinkingSuffix?: string;
  thinkingOutputFormat?: string;
  requireApiKey?: boolean;
}

interface SettingCardProps {
  icon: string;
  title: string;
  desc: string;
  tone: "slate" | "emerald" | "blue" | "purple" | "amber" | "rose" | "cyan";
  children: ReactNode;
}

const toneMap = {
  slate: "bg-slate-50 text-slate-600 border-slate-100",
  emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
  blue: "bg-blue-50 text-blue-600 border-blue-100",
  purple: "bg-purple-50 text-purple-600 border-purple-100",
  amber: "bg-amber-50 text-amber-600 border-amber-100",
  rose: "bg-rose-50 text-rose-600 border-rose-100",
  cyan: "bg-cyan-50 text-cyan-600 border-cyan-100",
};

function SettingCard({ icon, title, desc, tone, children }: SettingCardProps) {
  return (
    <Card className="h-full rounded-2xl border-2 border-dashed border-slate-200 bg-white" styles={{ body: { padding: 20 } }}>
      <div className="mb-5 flex items-start gap-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${toneMap[tone]}`}>
          <Icon icon={icon} className="text-2xl" />
        </div>
        <div className="min-w-0">
          <h3 className="m-0 text-sm font-bold text-slate-800">{title}</h3>
          <p className="m-0 mt-1 text-xs leading-relaxed text-slate-400">{desc}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

function SwitchField({ name, title, desc }: { name: keyof SettingsData; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-slate-700">{title}</div>
          <div className="mt-1 text-xs text-slate-400">{desc}</div>
        </div>
        <Form.Item name={name} valuePropName="checked" className="m-0">
          <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
        </Form.Item>
      </div>
    </div>
  );
}

const label = (text: string) => <span className="text-xs font-semibold text-slate-600">{text}</span>;

export default function Settings() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/settings`);
      const data = await res.json();
      if (data.success) {
        form.setFieldsValue(data.settings);
      }
    } catch {
      message.error("Không tải được cài đặt hệ thống");
    } finally {
      setLoading(false);
    }
  }, [form]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave: FormProps<SettingsData>["onFinish"] = async (values) => {
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (data.success) {
        message.success("Đã lưu cài đặt hệ thống thành công");
      } else {
        message.error("Lưu cài đặt thất bại");
      }
    } catch {
      message.error("Lưu cài đặt thất bại do lỗi kết nối");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="relative overflow-hidden rounded-3xl border-2 border-dashed border-slate-200 bg-white p-5 md:p-6">
        <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-blue-50 blur-2xl" />
        <div className="absolute bottom-0 left-1/3 h-28 w-28 rounded-full bg-purple-50 blur-2xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
              <Icon icon="solar:settings-line-duotone" className="text-3xl" />
            </div>
            <div>
              <h2 className="m-0 text-2xl font-bold text-slate-900">Cài đặt hệ thống</h2>
              <p className="m-0 mt-1 text-sm text-slate-500">Proxy, request, Codex, routing, thinking và bảo mật.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => form.submit()}
            disabled={saving || loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-600 px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Icon icon={saving ? "svg-spinners:ring-resize" : "solar:diskette-line-duotone"} className="text-lg" />
            Lưu cài đặt
          </button>
        </div>
      </div>

      <Form form={form} layout="vertical" onFinish={handleSave} disabled={loading}>
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <SettingCard icon="solar:server-square-cloud-line-duotone" title="Server" desc="Host và port backend." tone="slate">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="host" label={label("Host")}>
                    <Input className="font-mono text-sm" placeholder="0.0.0.0" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="port" label={label("Port")}>
                    <InputNumber min={1} max={65535} className="w-full" />
                  </Form.Item>
                </Col>
              </Row>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:planet-line-duotone" title="Proxy mặc định" desc="Proxy dùng chung khi tài khoản không có proxy riêng." tone="emerald">
              <Form.Item name="proxyURL" label={label("Proxy URL mặc định")}>
                <Input placeholder="socks5://127.0.0.1:1080 hoặc http://user:pass@host:port" className="font-mono text-sm" />
              </Form.Item>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:clock-circle-line-duotone" title="Requests" desc="Timeout và số lần thử lại khi request lỗi." tone="blue">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="requestTimeout" label={label("Timeout (giây)")}>
                    <InputNumber min={10} max={300} className="w-full" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="maxRetries" label={label("Thử lại")}>
                    <InputNumber min={0} max={10} className="w-full" />
                  </Form.Item>
                </Col>
              </Row>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:clipboard-list-line-duotone" title="Logs" desc="Dung lượng và thời gian giữ log hệ thống." tone="purple">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="logMaxEntries" label={label("Log tối đa")}>
                    <InputNumber min={100} max={10000} step={100} className="w-full" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="logRetentionDays" label={label("Giữ log (ngày)")}>
                    <InputNumber min={1} max={90} className="w-full" />
                  </Form.Item>
                </Col>
              </Row>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:refresh-line-duotone" title="Dashboard & nền" desc="Chu kỳ tải lại và quét lỗi nền." tone="amber">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="autoRefreshInterval" label={label("Tải lại (giây)")}>
                    <InputNumber min={5} max={300} className="w-full" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="autoCheckIntervalMinutes" label={label("Quét lỗi (phút)")}>
                    <InputNumber min={0} max={1440} className="w-full" placeholder="0 = tắt" />
                  </Form.Item>
                </Col>
              </Row>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:code-square-line-duotone" title="Codex usage" desc="Tự cập nhật reset/quota 5h và retry khi fetch usage." tone="cyan">
              <div className="space-y-3">
                <SwitchField name="codexUsageRefreshEnabled" title="Tự refresh Codex" desc="Cập nhật usage nền theo chu kỳ." />
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="codexUsageRefreshIntervalSeconds" label={label("Chu kỳ (giây)")}>
                      <InputNumber min={15} max={3600} className="w-full" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="codexUsageFetchTimeoutSeconds" label={label("Fetch timeout")}>
                      <InputNumber min={3} max={120} className="w-full" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="codexUsageFetchMaxRetries" label={label("Fetch retry")}>
                      <InputNumber min={0} max={10} className="w-full" />
                    </Form.Item>
                  </Col>
                </Row>
              </div>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:routing-3-line-duotone" title="Routing & usage" desc="Chính sách chọn endpoint và dùng quota." tone="emerald">
              <div className="space-y-3">
                <SwitchField name="allowOverUsage" title="Cho phép vượt quota" desc="Lưu cấu hình; enforcement làm ở proxy/provider." />
                <SwitchField name="endpointFallbackEnabled" title="Fallback endpoint" desc="Tự chuyển endpoint khi endpoint chính lỗi." />
                <Form.Item name="preferredKiroEndpoint" label={label("Kiro endpoint") }>
                  <Select
                    options={[
                      { label: "Auto", value: "auto" },
                      { label: "Bedrock", value: "bedrock" },
                      { label: "Runtime", value: "runtime" },
                    ]}
                  />
                </Form.Item>
              </div>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:magic-stick-3-line-duotone" title="Thinking mode" desc="Cách bật thinking và định dạng output." tone="purple">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="thinkingSuffix" label={label("Suffix") }>
                    <Input className="font-mono text-sm" placeholder="-thinking" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="thinkingOutputFormat" label={label("Output") }>
                    <Select
                      options={[
                        { label: "Tagged", value: "tagged" },
                        { label: "Plain", value: "plain" },
                        { label: "Hidden", value: "hidden" },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:shield-keyhole-line-duotone" title="Bảo mật" desc="Bật xác thực API Key cho proxy pool." tone="rose">
              <SwitchField name="requireApiKey" title="Bắt buộc API Key" desc="Chỉ request có key hợp lệ mới được dùng." />
            </SettingCard>
          </Col>
        </Row>
      </Form>
    </div>
  );
}
