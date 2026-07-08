import { Form, Input, Select, Button, Tooltip, Typography, Modal } from 'antd';
import { Icon } from '@iconify/react';
import { providerLabel } from '../utils/formatters';

const { Text } = Typography;

interface ModelModalProps {
  open: boolean;
  form: any;
  submitting: boolean;
  testingId: string | null;
  targetModelOptions: any[];
  providerWatch: string;
  modelIdWatch: string;
  targetWatch: string;
  onCancel: () => void;
  onFinish: (values: any) => void;
  onTargetInputChange: (value: string) => void;
  onTargetBlur: () => void;
  onQuickTargetSelect: (target: string, provider?: string) => void;
  onQuickTest: () => void;
}

export function ModelModal({
  open,
  form,
  submitting,
  testingId,
  targetModelOptions,
  providerWatch,
  modelIdWatch,
  targetWatch,
  onCancel,
  onFinish,
  onTargetInputChange,
  onTargetBlur,
  onQuickTargetSelect,
  onQuickTest,
}: ModelModalProps) {
  return (
    <Modal
      title={
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
             <Icon icon="solar:route-line-duotone" className="text-lg" />
          </div>
          <div>
            <span className="block font-semibold text-slate-800 text-md">Tạo model route</span>
          </div>
        </div>
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnHidden
      width={680}
      className="rounded-2xl"
    >
      <div className="mt-4 max-h-[72vh] overflow-y-auto pr-2 scrollbar-hide">
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          initialValues={{ provider: 'kiro', active: true, source: 'custom' }}
          className="space-y-4"
        >
          <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-900">
              <Icon icon="solar:tag-line-duotone" className="text-lg text-amber-500" />
              1. Model public client sẽ gọi
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Form.Item
                name="id"
                label={<span className="font-semibold text-slate-700">Public Model ID</span>}
                rules={[{ required: true, message: 'Nhập Public Model ID!' }]}
                className="mb-0"
              >
                <Input className="rounded-lg border-amber-200 bg-white" placeholder="VD: claude-opus-4-7" />
              </Form.Item>
              <Form.Item
                name="displayName"
                label={<span className="font-semibold text-slate-700">Tên hiển thị</span>}
                rules={[{ required: true, message: 'Nhập tên hiển thị!' }]}
                className="mb-0"
              >
                <Input className="rounded-lg border-amber-200 bg-white" placeholder="VD: Claude Opus 4.7" />
              </Form.Item>
            </div>
            <Text className="mt-2 block text-[11px] leading-tight text-amber-700/80">
              Đây là model client gửi vào API. Không nhất thiết phải tồn tại ở provider.
            </Text>
          </div>

          <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/70 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <Icon icon="solar:route-line-duotone" className="text-lg text-emerald-500" />
              2. Route thật backend sẽ gửi
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Form.Item
                name="provider"
                label={<span className="font-semibold text-slate-700">Provider thật</span>}
                rules={[{ required: true, message: 'Chọn Provider!' }]}
                className="mb-0"
              >
                <Select
                  className="[&_.ant-select-selector]:rounded-lg!"
                  onChange={() => form.setFieldsValue({ targetModelId: undefined })}
                  options={[
                    { value: 'kiro', label: 'Kiro' },
                    { value: 'codex', label: 'Codex' },
                    { value: 'antigravity', label: 'Antigravity' },
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="targetModelId"
                label={<span className="font-semibold text-slate-700">Real Target Model ID</span>}
                rules={[{ required: true, message: 'Nhập Real Target Model ID!' }]}
                className="mb-0"
              >
                <Input
                  className="rounded-lg border-emerald-200 bg-white"
                  placeholder="VD: gpt-5.4-mini"
                  onChange={(event) => onTargetInputChange(event.target.value)}
                  onBlur={onTargetBlur}
                />
              </Form.Item>
            </div>
            <div className="mt-3 flex gap-2">
              <Select
                className="flex-1 [&_.ant-select-selector]:rounded-lg!"
                showSearch
                allowClear
                value={undefined}
                options={targetModelOptions}
                placeholder={`Chọn nhanh model ${providerLabel(providerWatch)} đã sync...`}
                notFoundContent={`Không có model ${providerLabel(providerWatch)} đã sync`}
                onChange={(val, option) => {
                  const selected = (Array.isArray(option) ? option[0] : option) as any;
                  onQuickTargetSelect(val, selected?.provider);
                }}
              />
              <Tooltip title="Test provider + real target hiện tại">
                <Button
                  icon={<Icon icon="solar:test-tube-minimalistic-linear" className="text-xl" />}
                  loading={testingId === 'quick-test'}
                  onClick={onQuickTest}
                  className="flex items-center justify-center border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-100 rounded-lg"
                />
              </Tooltip>
            </div>
            <Text className="mt-2 block text-[11px] leading-tight text-emerald-700/80">
              Đây là model thật provider nhận. Có thể chọn nhanh từ danh sách đã sync hoặc nhập tay.
            </Text>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 text-sm font-semibold text-slate-800">Preview route</div>
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between gap-3">
                <span>Client calls:</span>
                <span className="font-mono font-medium rounded bg-slate-900 px-2 py-0.5 text-white">{modelIdWatch || 'chưa nhập'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Backend routes to:</span>
                <span className="font-mono font-medium rounded border border-slate-200 bg-white px-2 py-0.5 text-slate-700">{providerLabel(providerWatch)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Provider receives:</span>
                <span className="font-mono font-medium rounded border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-emerald-700">{targetWatch || 'chưa nhập'}</span>
              </div>
            </div>
          </div>

          <Form.Item className="mb-0 pt-4 border-t border-slate-100 mt-6!">
            <div className="flex gap-3 justify-end">
               <Button className="rounded-lg font-medium" onClick={onCancel}>
                 Hủy bỏ
               </Button>
               <Button type="primary" htmlType="submit" loading={submitting} className="rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 border-0 px-6">
                 Lưu Route
               </Button>
            </div>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
