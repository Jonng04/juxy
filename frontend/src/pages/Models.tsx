import { useEffect, useState } from 'react';
import { Button, Form, Input, Select, Switch, Space, message, Typography, Popconfirm, Tooltip, Modal } from 'antd';
import { Icon } from '@iconify/react';
import { useModelStore } from '../lib/stores/useModelStore';

const { Title, Text, Paragraph } = Typography;

const toDisplayName = (value = '') => {
  const normalized = value.trim();
  if (!normalized) return '';

  const pretty = normalized
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

  return pretty
    .replace(/Claude Sonnet/g, 'Claude Sonnet')
    .replace(/Claude Opus/g, 'Claude Opus')
    .replace(/Claude Haiku/g, 'Claude Haiku')
    .replace(/Deepseek/g, 'DeepSeek')
    .replace(/Glm/g, 'GLM')
    .replace(/Qwen3/g, 'Qwen3')
    .replace(/Minimax/g, 'MiniMax');
};

const providerLabel = (provider = 'kiro') => {
  if (provider === 'codex') return 'Codex';
  if (provider === 'antigravity') return 'Antigravity';
  return 'Kiro';
};

export default function Models() {
  const { models, loading, submitting, loadModels, addOrUpdateModel, deleteModel, toggleModelActive, resetModels, syncModels, testModel } = useModelStore();
  const [form] = Form.useForm();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const modelIdWatch = Form.useWatch('id', form);
  const displayNameWatch = Form.useWatch('displayName', form);
  const targetWatch = Form.useWatch('targetModelId', form);
  const providerWatch = Form.useWatch('provider', form) || 'kiro';

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const resetModal = () => {
    setIsModalOpen(false);
    form.resetFields();
  };

  const handleFinish = async (values: any) => {
    const publicId = (values.id || '').trim();
    const finalTarget = (values.targetModelId || '').trim();

    if (!publicId) {
      message.warning('Nhập Public Model ID trước đã.');
      return;
    }
    if (!finalTarget) {
      message.warning('Nhập Real Target Model ID trước đã.');
      return;
    }

    const res = await addOrUpdateModel({
      ...values,
      id: publicId,
      displayName: (values.displayName || publicId).trim(),
      targetModelId: finalTarget,
      source: 'custom',
      active: values.active !== false,
    });

    if (res.success) {
      message.success('Đã lưu model route!');
      resetModal();
    } else {
      message.error(`Thêm thất bại: ${res.error}`);
    }
  };

  const handleTest = async (record: any) => {
    setTestingId(record.id);
    try {
      const res = await testModel(record.provider || 'kiro', record.targetModelId);
      if (res.success) {
        message.success(`${record.displayName}: ${res.message || 'Kết nối thành công!'}`);
      } else {
        message.error(`${record.displayName}: ${res.error || 'Lỗi kết nối!'}`);
      }
    } catch {
      message.error('Lỗi kiểm tra kết nối.');
    } finally {
      setTestingId(null);
    }
  };

  const handleQuickTargetSelect = (target: string, provider?: string) => {
    form.setFieldsValue({ targetModelId: target, provider: provider || providerWatch || 'kiro' });
    if (!modelIdWatch) form.setFieldsValue({ id: target });
    if (!displayNameWatch) form.setFieldsValue({ displayName: toDisplayName(target) });
  };

  const handleTargetInputChange = (value: string) => {
    form.setFieldsValue({ targetModelId: value });
  };

  const handleTargetBlur = () => {
    const target = (form.getFieldValue('targetModelId') || '').trim();
    if (!target) return;
    if (!form.getFieldValue('id')) form.setFieldsValue({ id: target });
    if (!form.getFieldValue('displayName')) form.setFieldsValue({ displayName: toDisplayName(target) });
  };

  const handleQuickTest = async () => {
    const target = (form.getFieldValue('targetModelId') || '').trim();
    if (!target) {
      message.warning('Nhập Real Target Model ID trước khi test!');
      return;
    }
    setTestingId('quick-test');
    try {
      const provider = form.getFieldValue('provider') || 'kiro';
      const res = await testModel(provider, target);
      if (res.success) {
        message.success(`Target chạy được: ${providerLabel(provider)} / ${target}`);
      } else {
        message.error(`Target chưa chạy được: ${res.error || 'Unknown error'}`);
      }
    } catch {
      message.error('Lỗi kiểm tra target.');
    } finally {
      setTestingId(null);
    }
  };

  const handleReset = async () => {
    const res = await resetModels();
    if (res.success) {
      message.success('Đã khôi phục và đồng bộ lại model từ các Providers!');
    } else {
      message.error('Khôi phục thất bại.');
    }
  };

  const handleSync = async () => {
    const res = await syncModels();
    if (res.success) {
      message.success(`Đã đồng bộ ${res.models?.length || 0} model thực tế từ các Providers.`);
    } else {
      message.error(`Đồng bộ thất bại: ${res.error || 'Unknown error'}`);
    }
  };

  const targetModelOptions = models
    .filter((model) => (model.targetModelId || model.id) && (model.provider || 'kiro') === providerWatch)
    .map((model) => {
      const value = model.targetModelId || model.id;
      return {
        value,
        provider: model.provider || 'kiro',
        label: `${value} (${model.displayName || model.id})`,
      };
    })
    .filter((option, index, arr) => arr.findIndex((item) => item.value === option.value) === index);

  const renderModelCard = (model: any) => {
    const isCustom = model.source === 'custom';
    const isActive = model.active !== false;

    return (
      <div key={model.id} className={`rounded-2xl border bg-white overflow-hidden transition-all duration-300 group flex flex-col h-full ${isActive ? 'border-emerald-200 hover:border-emerald-400' : 'border-slate-200 opacity-75 grayscale-30'}`}>
        <div className="p-5 flex-1 flex flex-col">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
               <div className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-colors ${isActive ? 'bg-emerald-50/50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                  <Icon icon={isCustom ? 'solar:mask-happly-bold-duotone' : 'solar:ghost-smile-line-duotone'} className="text-3xl" />
               </div>
               <div>
                  <span className="font-semibold text-slate-800 block text-lg truncate max-w-[160px]" title={model.displayName}>{model.displayName}</span>
                  <span className="font-mono text-xs text-slate-500 truncate max-w-[160px] block" title={model.id}>{model.id}</span>
               </div>
            </div>
            <Switch size="small" checked={isActive} onChange={() => toggleModelActive(model.id)} />
          </div>

          <div className="space-y-3 flex-1 flex flex-col justify-end">
             <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-100/80">
               <div className="flex items-center justify-between mb-1.5">
                 <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Provider receives</span>
                 <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${isCustom ? 'bg-amber-100 text-amber-700 border border-amber-200/50' : 'bg-emerald-100 text-emerald-700 border border-emerald-200/50'}`}>
                   {isCustom ? 'Custom route' : 'Live'}
                 </span>
               </div>
               <span className={`font-mono text-sm font-semibold block truncate ${isActive ? 'text-emerald-700' : 'text-slate-600'}`} title={model.targetModelId}>{model.targetModelId}</span>
             </div>
             
             <div className="flex items-center justify-between px-1">
                <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5"><Icon icon="solar:route-line-duotone" /> Provider</span>
                <span className={`inline-flex items-center justify-center text-[10px] tracking-wider font-bold uppercase px-2 py-0.5 rounded-md border ${
                  model.provider === 'codex' ? 'bg-blue-50 text-blue-700 border-blue-200' : 
                  model.provider === 'antigravity' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 
                  'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  {providerLabel(model.provider)}
                </span>
             </div>
          </div>
        </div>

        <div className="bg-slate-50/50 border-t border-slate-100/80 px-5 py-3 flex items-center justify-between">
          <Space>
             <button
               type="button"
               onClick={() => handleTest(model)}
               disabled={testingId === model.id}
               className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-dashed border-emerald-300 hover:border-emerald-400 font-semibold px-3 py-1 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
             >
               <Icon icon={testingId === model.id ? 'solar:refresh-line-duotone' : 'solar:test-tube-line-duotone'} className={`text-base ${testingId === model.id ? 'animate-spin' : ''}`} />
               <span className="text-xs">Test target</span>
             </button>
          </Space>
          
          <Popconfirm title="Xóa model này vĩnh viễn?" onConfirm={() => deleteModel(model.id)} okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }}>
            <button
              type="button"
              className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-dashed border-rose-300 hover:border-rose-400 font-semibold px-2.5 py-1 rounded-lg flex items-center justify-center transition-colors"
            >
              <Icon icon="solar:trash-bin-trash-bold-duotone" className="text-base" />
            </button>
          </Popconfirm>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Title level={2} className="m-0! flex items-center gap-2 text-slate-800 font-bold tracking-tight">
            <Icon icon="solar:ghost-smile-bold-duotone" className="text-emerald-600 text-4xl" />
            AI Models
          </Title>
          <Paragraph className="text-slate-500 mt-1 mb-0! text-base">
            Quản lý model public và định tuyến sang target model thực tế của provider.
          </Paragraph>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSync}
            disabled={loading}
            className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-dashed border-indigo-300 hover:border-indigo-400 font-semibold px-2.5 py-1 text-sm rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon icon="solar:refresh-line-duotone" className={`text-base ${loading ? 'animate-spin' : ''}`} />
            <span>Đồng bộ Providers</span>
          </button>
          
          <Popconfirm
            title="Khôi phục lại mảng Fallback và đồng bộ mới?"
            onConfirm={handleReset}
            okText="Khôi phục"
            cancelText="Hủy"
          >
            <button
              type="button"
              className="flex items-center gap-1.5 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-dashed border-slate-300 hover:border-rose-300 font-semibold px-2.5 py-1 text-sm rounded-lg transition-colors"
            >
              <Icon icon="solar:restart-square-line-duotone" className="text-base" />
              <span>Reset</span>
            </button>
          </Popconfirm>
          
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border border-dashed border-emerald-400 font-semibold px-2.5 py-1 text-sm rounded-lg shadow-sm hover:shadow-md transition-all"
          >
            <Icon icon="solar:document-add-line-duotone" className="text-base" />
            <span>Thêm Model</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {models.map(renderModelCard)}
      </div>
      
      {models.length === 0 && !loading && (
         <div className="text-center py-20 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
            <Icon icon="solar:ghost-smile-linear" className="text-6xl text-slate-300 mx-auto mb-4" />
            <Title level={4} className="text-slate-500 font-bold mb-2">Chưa có Model nào</Title>
            <Text className="text-slate-400">Hãy đồng bộ từ các Providers hoặc thêm model route thủ công.</Text>
         </div>
      )}

      <Modal
        title={
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
               <Icon icon="solar:route-bold-duotone" className="text-lg" />
            </div>
            <div>
              <span className="block font-semibold text-slate-800 text-md">Tạo model route</span>
            </div>
          </div>
        }
        open={isModalOpen}
        onCancel={resetModal}
        footer={null}
        destroyOnHidden
        width={680}
        className="rounded-2xl"
      >
        <div className="mt-4 max-h-[72vh] overflow-y-auto pr-2 scrollbar-hide">
          <Form
            form={form}
            layout="vertical"
            onFinish={handleFinish}
            initialValues={{ provider: 'kiro', active: true, source: 'custom' }}
            className="space-y-4"
          >
            <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-900">
                <Icon icon="solar:tag-bold-duotone" className="text-lg text-amber-500" />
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
                <Icon icon="solar:route-bold-duotone" className="text-lg text-emerald-500" />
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
                    onChange={(event) => handleTargetInputChange(event.target.value)}
                    onBlur={handleTargetBlur}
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
                    handleQuickTargetSelect(val, selected?.provider);
                  }}
                />
                <Tooltip title="Test provider + real target hiện tại">
                  <Button
                    icon={<Icon icon="solar:test-tube-minimalistic-linear" className="text-xl" />}
                    loading={testingId === 'quick-test'}
                    onClick={handleQuickTest}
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
                 <Button className="rounded-lg font-medium" onClick={resetModal}>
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
    </div>
  );
}
