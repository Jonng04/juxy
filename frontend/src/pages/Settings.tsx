import { useState, useEffect, useCallback, type ReactNode } from "react";
import { Card, Form, Input, InputNumber, Switch, message, Row, Col } from "antd";
import type { FormProps } from "antd";
import { Icon } from "@iconify/react";
import { API_URL } from "../lib/api";

interface SettingsData {
  autoCheckIntervalMinutes?: number;
  codexUsageRefreshEnabled?: boolean;
  codexUsageRefreshIntervalSeconds?: number;
  codexUsageFetchTimeoutSeconds?: number;
  codexUsageFetchMaxRetries?: number;
  requireApiKey?: boolean;
  telegramNotificationsEnabled?: boolean;
  telegramBotToken?: string;
  telegramChatId?: string;
  telegramNotifyErrors?: boolean;
  telegramNotifyQuota?: boolean;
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

  const handleTestTelegram = async () => {
    setSaving(true);
    try {
      await form.validateFields(["telegramBotToken", "telegramChatId"]);
      await fetch(`${API_URL}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form.getFieldsValue()),
      });
      const res = await fetch(`${API_URL}/api/settings/telegram/test`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || data.message || "Test Telegram thất bại");
      message.success(data.message || "Đã gửi Telegram test");
    } catch (err: any) {
      message.error(err.message || "Test Telegram thất bại");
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
              <p className="m-0 mt-1 text-sm text-slate-500">Auto check, Codex usage, bảo mật và thông báo Telegram.</p>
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
        <Row gutter={[20, 20]} align="stretch">
          <Col xs={24} md={12}>
            <SettingCard icon="solar:refresh-line-duotone" title="Dashboard & nền" desc="Chu kỳ quét tài khoản nền đang dùng thật." tone="amber">
              <Form.Item name="autoCheckIntervalMinutes" label={label("Quét tài khoản (phút)")}>
                <InputNumber min={0} max={1440} style={{ width: "100%" }} placeholder="0 = tắt" />
              </Form.Item>
            </SettingCard>
          </Col>

          <Col xs={24} md={12}>
            <SettingCard icon="solar:code-square-line-duotone" title="Codex usage" desc="Tự cập nhật reset/quota 5h và retry khi fetch usage." tone="cyan">
              <div className="space-y-3">
                <SwitchField name="codexUsageRefreshEnabled" title="Tự refresh Codex" desc="Cập nhật usage nền theo chu kỳ." />
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="codexUsageRefreshIntervalSeconds" label={label("Chu kỳ (giây)")}>
                      <InputNumber min={15} max={3600} style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="codexUsageFetchTimeoutSeconds" label={label("Fetch timeout")}>
                      <InputNumber min={3} max={120} style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="codexUsageFetchMaxRetries" label={label("Fetch retry")}>
                      <InputNumber min={0} max={10} style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                </Row>
              </div>
            </SettingCard>
          </Col>
          <Col xs={24} md={12}>
            <SettingCard icon="solar:shield-keyhole-line-duotone" title="Bảo mật" desc="Bật xác thực API Key cho proxy pool." tone="rose">
              <SwitchField name="requireApiKey" title="Bắt buộc API Key" desc="Chỉ request có key hợp lệ mới được dùng." />
            </SettingCard>
          </Col>


          <Col xs={24} md={12}>
            <SettingCard icon="solar:bell-bing-line-duotone" title="Telegram alerts" desc="Gửi thông báo khi lỗi, quota hoặc sự cố hệ thống." tone="blue">
              <div className="space-y-3">
                <SwitchField name="telegramNotificationsEnabled" title="Bật Telegram" desc="Cho phép backend gửi thông báo qua bot Telegram." />
                <Row gutter={12}>
                  <Col span={24}>
                    <Form.Item name="telegramBotToken" label={label("Bot token")}>
                      <Input.Password style={{ width: "100%" }} className="font-mono text-sm" placeholder="123456:ABC-DEF..." />
                    </Form.Item>
                  </Col>
                  <Col span={24}>
                    <Form.Item name="telegramChatId" label={label("Chat ID")}>
                      <Input style={{ width: "100%" }} className="font-mono text-sm" placeholder="VD: 123456789 hoặc -100xxxxxxxxxx" />
                    </Form.Item>
                  </Col>
                </Row>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SwitchField name="telegramNotifyErrors" title="Báo lỗi request" desc="Thông báo khi proxy/provider phát sinh lỗi." />
                  <SwitchField name="telegramNotifyQuota" title="Báo quota" desc="Thông báo khi account có dấu hiệu hết quota." />
                </div>
                <button
                  type="button"
                  onClick={handleTestTelegram}
                  disabled={saving || loading}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Icon icon={saving ? "svg-spinners:ring-resize" : "solar:plain-line-duotone"} className="text-lg" />
                  Gửi test Telegram
                </button>
              </div>
            </SettingCard>
          </Col>
        </Row>
      </Form>
    </div>
  );
}
