import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Form, message, Typography } from 'antd';
import { Icon } from '@iconify/react';
import { useModelStore } from '../../../lib/stores/useModelStore';
import { providerLabel, toDisplayName } from '../utils/formatters';
import { ModelCard } from './model-card';
import { ModelModal } from './model-modal';
import { ModelsHeader } from './models-header';

const { Title, Text } = Typography;

export default function ModelsPage() {
  const navigate = useNavigate();
  const location = useLocation();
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

  useEffect(() => {
    if (location.pathname === '/models' || location.pathname === '/models/') {
      navigate('/models/kiro', { replace: true });
    }
  }, [location.pathname, navigate]);

  const activeKey = location.pathname.split('/')[2] || 'kiro';

  const filteredModels = useMemo(() => {
    if (activeKey === 'custom') {
      return models.filter(model => model.source === 'custom');
    }
    return models.filter(model => (model.provider || 'kiro') === activeKey && model.source !== 'custom');
  }, [models, activeKey]);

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

  const tabItems = [
    {
      key: 'kiro',
      label: (
        <>
          <img src="/brand/kiro.svg" alt="Kiro" className="w-5 h-5 object-contain" />
          Kiro
        </>
      ),
    },
    {
      key: 'codex',
      label: (
        <>
          <img src="/brand/codex.png" alt="Codex" className="w-5 h-5 object-contain rounded" />
          Codex
        </>
      ),
    },
    {
      key: 'antigravity',
      label: (
        <>
            <img src="/brand/antigravity.png" alt="Antigravity" className="w-3.5 h-3.5 object-contain" />
          Antigravity
        </>
      ),
    },
    {
      key: 'custom',
      label: (
        <>
          <Icon icon="solar:route-line-duotone" className="text-amber-500 text-lg" />
          Khác (Custom)
        </>
      ),
    },
  ];

  const handleTabChange = (key: string) => {
    navigate(`/models/${key}`);
  };

  return (
    <div className="space-y-6 w-full">
      <ModelsHeader 
        loading={loading}
        onSync={handleSync}
        onReset={handleReset}
        onAdd={() => setIsModalOpen(true)}
      />

      <div className="flex flex-wrap items-center gap-2">
        {tabItems.map(item => {
          const isActive = activeKey === item.key;
          return (
            <button
              key={item.key}
              onClick={() => handleTabChange(item.key)}
              className={`
                flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 border
                ${isActive 
                  ? 'bg-white border-slate-200 text-slate-800' 
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100/50'}
              `}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredModels.map(model => (
          <ModelCard 
            key={model.id}
            model={model}
            testingId={testingId}
            onTest={handleTest}
            onToggleActive={toggleModelActive}
            onDelete={deleteModel}
          />
        ))}
      </div>
      
      {filteredModels.length === 0 && !loading && (
         <div className="text-center py-20 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
            <Icon icon="solar:ghost-smile-linear" className="text-6xl text-slate-300 mx-auto mb-4" />
            <Title level={4} className="text-slate-500 font-bold mb-2">Chưa có Model {activeKey} nào</Title>
            <Text className="text-slate-400">Hãy đồng bộ từ các Providers hoặc thêm model route thủ công.</Text>
         </div>
      )}

      <ModelModal 
        open={isModalOpen}
        form={form}
        submitting={submitting}
        testingId={testingId}
        targetModelOptions={targetModelOptions}
        providerWatch={providerWatch}
        modelIdWatch={modelIdWatch}
        targetWatch={targetWatch}
        onCancel={resetModal}
        onFinish={handleFinish}
        onTargetInputChange={handleTargetInputChange}
        onTargetBlur={handleTargetBlur}
        onQuickTargetSelect={handleQuickTargetSelect}
        onQuickTest={handleQuickTest}
      />
    </div>
  );
}
