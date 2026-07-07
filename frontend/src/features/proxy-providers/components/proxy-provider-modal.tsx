import { Form, Input, Modal, Switch } from 'antd';
import { Icon } from '@iconify/react';

export function ProxyProviderModal({
  form,
  open,
  editingProvider,
  saving,
  onCancel,
  onSave,
}: {
  form: any;
  open: boolean;
  editingProvider: any;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: any) => void;
}) {
  return (
    <Modal
      title={
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <Icon icon="solar:shield-network-line-duotone" className="text-lg" />
          </div>
          <span className="font-bold text-slate-800 text-md">
            {editingProvider ? 'Cấu hình Proxy' : 'Thêm Proxy'}
          </span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText={editingProvider ? 'Lưu thay đổi' : 'Thêm proxy'}
      cancelText="Hủy"
      confirmLoading={saving}
      width={560}
      centered
      className="rounded-2xl"
    >
      <div className="mt-4 max-h-[70vh] overflow-y-auto pr-2 scrollbar-hide">
        <Form form={form} layout="vertical" onFinish={onSave} className="space-y-4">
          <div className="mb-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 flex gap-2 items-start">
            <Icon icon="solar:info-circle-bold-duotone" className="text-emerald-500 text-[18px] shrink-0 mt-0.5" />
            <span className="text-xs font-medium text-emerald-800 pt-0.5">Nhập 1 proxy hoặc nhiều proxy, mỗi dòng một proxy. Nếu không đặt tên, hệ thống tự đặt Proxy 1, Proxy 2, Proxy 3...</span>
          </div>

          <Form.Item name="active" label={<span className="text-xs font-semibold text-slate-600">Trạng thái kích hoạt</span>} valuePropName="checked" className="mb-0">
            <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
          </Form.Item>

          <Form.Item name="name" label={<span className="text-xs font-semibold text-slate-600">Tên hiển thị</span>} className="mb-0">
            <Input placeholder="Ví dụ: Proxy US 01" className="rounded-lg h-9" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="proxyURL"
            label={<span className="text-xs font-semibold text-slate-600">Proxy URL(s)</span>}
            rules={[{ required: true, message: 'Nhập proxy URL' }]}
            className="mb-0"
          >
            <Input.TextArea rows={5} placeholder="Một hoặc nhiều dòng:\nuser:pass@host:port\nhost:port:user:pass\nhost:port" className="rounded-lg font-mono" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="note" label={<span className="text-xs font-semibold text-slate-600">Ghi chú</span>} className="mb-0">
            <Input.TextArea rows={4} placeholder="Ghi chú nội bộ cho proxy này" className="rounded-lg" style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
