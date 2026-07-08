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
  const [manualTargetInput, setManualTargetInput] = useState('');
  
  // Watch fields for dynamic preview
  const modelIdWatch = Form.useWatch('id', form);
  const targetWatch = Form.useWatch('targetModelId', form);
  const providerWatch = Form.useWatch('provider', form);
  const modelKindWatch = Form.useWatch('modelKind', form) || 'fake';

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const handleFinish = async (values: any) => {
    const finalTarget = (values.targetModelId || '').trim();
    const modelKind = values.modelKind || 'fake';
    if (!finalTarget) {
      message.warning('Chọn hoặc nhập Target Model ID trước đã.');
      return;
    }

    if (modelKind === 'real') {
      const testRes = await testModel(values.provider || 'kiro', finalTarget);
      if (!testRes.success) {
        message.error(`Real model chưa test được: ${testRes.error || 'Unknown error'}`);
        return;
      }
    }

    const payload = { ...values };
    delete payload.modelKind;
    const res = await addOrUpdateModel({
      ...payload,
      targetModelId: finalTarget,
      source: values.source || 'custom',
    });
    if (res.success) {
      message.success(modelKind === 'real' ? 'Đã lưu real custom model!' : 'Đã lưu fake model alias!');
      form.resetFields();
      setManualTargetInput('');
      setIsModalOpen(false);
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

  const handleQuickTest = async () => {
    const target = (form.getFieldValue('targetModelId') || '').trim();
    if (!target) {
      message.warning('Vui lòng chọn hoặc điền Target Model ID trước khi test!');
      return;
    }
    setTestingId('quick-test');
    try {
      const selectedModel = models.find(m => m.targetModelId === target);
      const provider = form.getFieldValue('provider') || (selectedModel ? selectedModel.provider : 'kiro');
      const res = await testModel(provider, target);
      if (res.success) {
        message.success(`Test thành công với target: ${target}`);
      } else {
        message.error(`Lỗi test: ${res.error}`);
      }
    } catch {
      message.error('Lỗi kiểm tra kết nối.');
    } finally {
      setTestingId(null);
    }
  };

  const handleUseManualTarget = () => {
    const value = manualTargetInput.trim();
    if (!value) {
      message.warning('Nhập Target Model ID custom trước đã.');
      return;
    }

    const nextValues: any = { targetModelId: value };
    const currentModelId = (form.getFieldValue('id') || '').trim();
    const currentDisplayName = (form.getFieldValue('displayName') || '').trim();
    const suggestedDisplayName = toDisplayName(value);

    if (!currentModelId) {
      nextValues.id = value;
    }
    if (!currentDisplayName) {
      nextValues.displayName = suggestedDisplayName;
    }

    form.setFieldsValue(nextValues);
    message.success(`Đã chọn target custom: ${value}`);
  };

  const handleManualTargetTest = async () => {
    const target = manualTargetInput.trim();
    if (!target) {
      message.warning('Vui lòng nhập Target Model ID trước khi test!');
      return;
    }
    setTestingId('manual-target-test');
    try {
      const provider = form.getFieldValue('provider') || 'kiro';
      const res = await testModel(provider, target);
      if (res.success) {
        message.success(`Custom model chạy được: ${target}`);
      } else {
        message.error(`Custom model chưa dùng được: ${res.error || 'Unknown error'}`);
      }
    } catch {
      message.error('Lỗi kiểm tra custom model.');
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
    .filter((model) => model.provider === 'kiro' || model.provider === 'codex' || model.provider === 'antigravity')
    .map((model) => ({
      value: model.targetModelId,
      provider: model.provider || 'kiro',
      label: `${model.targetModelId} · ${providerLabel(model.provider)} (${model.displayName})`
    }))
    .filter((option, index, arr) => arr.findIndex((item) => item.value === option.value && item.provider === option.provider) === index);

  const renderModelCard = (model: any) => {
    const isCustom = model.source === 'custom';
    const isActive = model.active !== false;

    return (
      <div key={model.id} className={`rounded-2xl border bg-white overflow-hidden transition-all duration-300 group flex flex-col h-full ${isActive ? 'border-emerald-200 hover:border-emerald-400' : 'border-slate-200 opacity-75 grayscale-30'}`}>
        <div className="p-5 flex-1 flex flex-col">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
               <div className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-colors ${isActive ? 'bg-emerald-50/50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                  <Icon icon={isCustom ? "solar:box-minimalistic-line-duotone" : "solar:ghost-smile-line-duotone"} className="text-3xl" />
               </div>
               <div>
                  <span className="font-bold text-slate-800 block text-lg truncate max-w-[160px]" title={model.displayName}>{model.displayName}</span>
                  <span className="font-mono text-xs text-slate-500 truncate max-w-[160px] block" title={model.id}>{model.id}</span>
               </div>
            </div>
            <Switch size="small" checked={isActive} onChange={() => toggleModelActive(model.id)} />
          </div>

          <div className="space-y-3 flex-1 flex flex-col justify-end">
             <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-100/80">
               <div className="flex items-center justify-between mb-1.5">
                 <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wide">Target Backend</span>
                 <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${isCustom ? 'bg-amber-100 text-amber-700 border border-amber-200/50' : 'bg-emerald-100 text-emerald-700 border border-emerald-200/50'}`}>
                   {isCustom ? 'Custom' : 'Live'}
                 </span>
               </div>
               <span className={`font-mono text-sm font-bold block truncate ${isActive ? 'text-emerald-700' : 'text-slate-600'}`} title={model.targetModelId}>{model.targetModelId}</span>
             </div>
             
             <div className="flex items-center justify-between px-1">
                <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5"><Icon icon="solar:route-line-duotone" /> Provider</span>
                <span className={`inline-flex items-center justify-center text-[10px] tracking-wider font-bold uppercase px-2 py-0.5 rounded-md border ${
                  model.provider === 'codex' ? 'bg-blue-50 text-blue-700 border-blue-200' : 
                  model.provider === 'anthropic' ? 'bg-orange-50 text-orange-700 border-orange-200' : 
                  model.provider === 'antigravity' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 
                  'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  {model.provider || 'kiro'}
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
               <Icon icon={testingId === model.id ? "solar:refresh-line-duotone" : "solar:test-tube-line-duotone"} className={`text-base ${testingId === model.id ? 'animate-spin' : ''}`} />
               <span className="text-xs">Test API</span>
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
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Title level={2} className="m-0! flex items-center gap-2 text-slate-800 font-bold tracking-tight">
            <Icon icon="solar:ghost-smile-bold-duotone" className="text-emerald-600 text-4xl" />
            AI Models
          </Title>
          <Paragraph className="text-slate-500 mt-1 mb-0! text-base">
            Quản lý và cấu hình các mô hình AI có sẵn hoặc thêm Custom Model mới vào mạng lưới.
          </Paragraph>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSync}
            disabled={loading}
            className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-dashed border-indigo-300 hover:border-indigo-400 font-semibold px-2.5 py-1 text-sm rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon icon={loading ? "solar:refresh-line-duotone" : "solar:refresh-line-duotone"} className={`text-base ${loading ? 'animate-spin' : ''}`} />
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

      {/* Grid Layout for Models */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {models.map(renderModelCard)}
      </div>
      
      {models.length === 0 && !loading && (
         <div className="text-center py-20 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
            <Icon icon="solar:ghost-smile-linear" className="text-6xl text-slate-300 mx-auto mb-4" />
            <Title level={4} className="text-slate-500 font-bold mb-2">Chưa có Model nào</Title>
            <Text className="text-slate-400">Hãy đồng bộ từ các Providers hoặc thêm thủ công.</Text>
         </div>
      )}

      {/* Modal Add Model */}
      <Modal
        title={
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
               <Icon icon="solar:document-add-linear" className="text-lg" />
            </div>
            <span className="font-bold text-slate-800 text-md">Thêm / Sửa Custom Model</span>
          </div>
        }
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); form.resetFields(); setManualTargetInput(''); }}
        footer={null}
        destroyOnHidden
        width={600}
        className="rounded-2xl"
      >
        <div className="mt-4 max-h-[70vh] overflow-y-auto pr-2 scrollbar-hide">
          <Form
            form={form}
            layout="vertical"
            onFinish={handleFinish}
            initialValues={{ provider: 'kiro', modelKind: 'fake', targetModelId: 'auto', active: true, source: 'custom' }}
            className="space-y-3"
          >
            <Form.Item name="modelKind" hidden>
              <Input />
            </Form.Item>

            <div className="mb-4">
              <div className="mb-2 text-sm font-semibold text-slate-700">Loại cấu hình</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    value: 'fake',
                    title: 'Fake alias',
                    icon: 'solar:magic-stick-3-bold-duotone',
                    text: 'Tạo tên model giả hoặc đổi tên hiển thị. Lưu không cần test.',
                    color: 'amber',
                  },
                  {
                    value: 'real',
                    title: 'Real custom',
                    icon: 'solar:verified-check-bold-duotone',
                    text: 'Target chạy thật nhưng provider không trả trong danh sách. Lưu sẽ test trước.',
                    color: 'emerald',
                  },
                ].map((item) => {
                  const active = modelKindWatch === item.value;
                  const activeClass = item.color === 'emerald'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-sm shadow-emerald-100'
                    : 'border-amber-300 bg-amber-50 text-amber-800 shadow-sm shadow-amber-100';
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => form.setFieldsValue({ modelKind: item.value })}
                      className={`group rounded-2xl border border-dashed p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${active ? activeClass : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                    >
                      <div className="flex items-start gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${active ? 'border-white/70 bg-white/70' : 'border-slate-100 bg-slate-50'}`}>
                          <Icon icon={item.icon} className="text-2xl" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-900">{item.title}</span>
                          <span className="mt-1 block text-xs leading-relaxed opacity-80">{item.text}</span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 mb-4">
              <Form.Item
                name="provider"
                label={<span className="font-semibold text-slate-700">Provider</span>}
                rules={[{ required: true, message: 'Chọn Provider!' }]}
                className="mb-0"
              >
                <Select
                  className="[&_.ant-select-selector]:rounded-lg!"
                  options={[
                    { value: 'kiro', label: 'Kiro' },
                    { value: 'codex', label: 'Codex' },
                    { value: 'antigravity', label: 'Antigravity' },
                  ]}
                />
              </Form.Item>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
               <Form.Item
                 name="id"
                 label={<span className="font-semibold text-slate-700">Model ID</span>}
                 rules={[{ required: true, message: 'Nhập Model ID!' }]}
                 className="mb-0"
               >
                 <Input className="rounded-lg border-slate-300 bg-slate-50 hover:bg-white focus:bg-white transition-colors" placeholder="e.g. claude-3-7-sonnet" />
               </Form.Item>
   
               <Form.Item
                 name="displayName"
                 label={<span className="font-semibold text-slate-700">Tên hiển thị</span>}
                 rules={[{ required: true, message: 'Nhập tên hiển thị!' }]}
                 className="mb-0"
               >
                 <Input className="rounded-lg border-slate-300 bg-slate-50 hover:bg-white focus:bg-white transition-colors" placeholder="e.g. Claude 3.7 Sonnet" />
               </Form.Item>
            </div>

            <Form.Item
              name="targetModelId"
              label={<span className="font-semibold text-slate-700">Target Model ID (Providers)</span>}
              rules={[{ required: true, message: 'Chọn hoặc nhập Target Model ID!' }]}
              className="mb-0"
            >
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Select
                    className="flex-1 [&_.ant-select-selector]:rounded-lg!"
                    showSearch
                    allowClear
                    options={targetModelOptions}
                    placeholder="Chọn target model thực tế từ các Providers..."
                    onChange={(val, option) => {
                      const selected = (Array.isArray(option) ? option[0] : option) as any;
                      form.setFieldsValue({
                        targetModelId: val,
                        provider: selected?.provider || form.getFieldValue('provider') || 'kiro',
                      });
                    }}
                  />
                  <Tooltip title="Test target đang chọn / đang nhập">
                    <Button
                      icon={<Icon icon="solar:test-tube-minimalistic-linear" className="text-xl" />}
                      loading={testingId === 'quick-test'}
                      onClick={handleQuickTest}
                      className="flex items-center justify-center border-slate-200 text-slate-500 hover:text-emerald-600 rounded-lg"
                    />
                  </Tooltip>
                </div>

                <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50 p-3 space-y-2">
                  <div className="text-sm font-bold text-amber-800 flex items-center gap-2">
                     <Icon icon="solar:pen-new-square-bold-duotone" className="text-amber-500 text-lg" />
                     Nhập Custom Backend Model
                  </div>
                  <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                    <Input
                      className="rounded-lg border-amber-200 bg-white min-w-[150px]"
                      value={manualTargetInput}
                      onChange={(e) => setManualTargetInput(e.target.value)}
                      placeholder="Chọn target từ danh sách API hoặc nhập custom"
                    />
                    <div className="flex gap-2 shrink-0">
                      <Tooltip title="Test kết nối">
                        <Button
                          icon={<Icon icon="solar:test-tube-minimalistic-linear" className="text-lg" />}
                          loading={testingId === 'manual-target-test'}
                          onClick={handleManualTargetTest}
                          className="border-amber-200 text-amber-700 bg-amber-100 hover:bg-amber-200 rounded-lg"
                        />
                      </Tooltip>
                      <Button onClick={handleUseManualTarget} className="border-amber-200 text-amber-800 font-semibold bg-amber-100/50 hover:bg-amber-200 rounded-lg">
                        Dùng ID này
                      </Button>
                    </div>
                  </div>
                  <Text className="text-[11px] text-amber-700/80 block leading-tight">
                    Nhập ID thủ công nếu model bạn cần không có trong danh sách trên. Bấm "Dùng ID này" để tự điền form.
                  </Text>
                </div>
              </div>
            </Form.Item>

            {/* Dynamic details note */}
            <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3 mt-1">
              <div className="text-sm font-bold text-slate-700 mb-2 border-b border-slate-200/50 pb-2">Tóm tắt cấu hình định tuyến</div>
              <div className="text-xs text-slate-600 space-y-2">
                <div className="flex justify-between items-center">
                  <span>Provider:</span>
                  <span className="font-mono font-bold px-2 py-0.5 bg-white rounded border border-slate-200">
                    {providerWatch === 'codex' ? 'Codex (OpenAI)' : 
                     providerWatch === 'anthropic' ? 'Anthropic API' : 
                     providerWatch === 'antigravity' ? 'Antigravity (Google)' : 'Kiro (AWS)'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Sent to provider as:</span>
                  <span className="font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-100">{targetWatch || 'auto'}</span>
                </div>
                {modelIdWatch && (
                  <div className="flex justify-between items-center">
                    <span>Model ID:</span>
                    <span className="font-mono font-bold px-2 py-0.5 bg-slate-800 text-white rounded">{modelIdWatch}</span>
                  </div>
                )}
              </div>
            </div>
            <Form.Item className="mb-0 pt-4 border-t border-slate-100 mt-6!">
              <div className="flex gap-3 justify-end">
                 <Button className="rounded-lg font-medium" onClick={() => setIsModalOpen(false)}>
                   Hủy bỏ
                 </Button>
                 <Button type="primary" htmlType="submit" loading={submitting} className="rounded-lg font-bold bg-emerald-600 hover:bg-emerald-500 border-0 px-6">
                   Lưu Cấu Hình
                 </Button>
              </div>
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </div>
  );
}
