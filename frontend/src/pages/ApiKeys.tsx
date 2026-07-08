import { Button, Space, Tooltip, Modal, Form, Input, InputNumber, Switch, message, DatePicker, Select } from 'antd';
import { Icon } from '@iconify/react';
import { useState, useEffect, useMemo } from 'react';
import dayjs from 'dayjs';
import { useApiKeyStore } from '../lib/stores/useApiKeyStore';
import { useModelStore } from '../lib/stores/useModelStore';
import DataTable from '../components/common/DataTable';

// const { Text } = Typography;

export default function ApiKeys() {
  const { apiKeys, loadingKeys, createApiKey, updateApiKey, deleteApiKey } = useApiKeyStore();
  const { models, loadModels } = useModelStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingKey, setEditingKey] = useState(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const groupedModelOptions = useMemo(() => {
    const groups: Record<string, any[]> = {};
    for (const m of models) {
      const p = m.provider || 'kiro';
      if (!groups[p]) groups[p] = [];
      groups[p].push({ value: m.id, label: m.displayName || m.id });
    }
    return Object.keys(groups).sort().map(provider => ({
      label: <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">{provider}</span>,
      options: groups[provider].sort((a, b) => a.label.localeCompare(b.label)),
    }));
  }, [models]);

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    message.success('Đã copy API Token');
  };

  const handleOpenEdit = (record) => {
    setEditingKey(record);
    let expiresObj = null;
    if (record.expiresAt) {
      expiresObj = dayjs(record.expiresAt);
    }
    form.setFieldsValue({
      name: record.name || '',
      active: record.active !== false,
      routingGroup: record.routingGroup || 'default',
      limitRequests: record.limitRequests || null,
      limitTokens: record.limitTokens || null,
      rateLimitRPM: record.rateLimitRPM || null,
      dailyTokenLimit: record.dailyTokenLimit || null,
      allowedModels: record.allowedModels || [],
      expiresAt: expiresObj,
    });
    setModalOpen(true);
  };

  const handleOpenCreate = () => {
    setEditingKey(null);
    form.resetFields();
    form.setFieldsValue({
      name: '',
      active: true,
      routingGroup: 'default',
      limitRequests: null,
      limitTokens: null,
      rateLimitRPM: null,
      dailyTokenLimit: null,
      allowedModels: [],
      expiresAt: null,
    });
    setModalOpen(true);
  };

  const handleSave = async (values) => {
    let expiresISO = null;
    if (values.expiresAt) {
      expiresISO = values.expiresAt.toISOString();
    }
    const payload = {
      ...values,
      expiresAt: expiresISO,
    };

    if (editingKey) {
      const success = await updateApiKey(editingKey.id, payload);
      if (success) setModalOpen(false);
    } else {
      await createApiKey(payload);
      setModalOpen(false);
    }
  };

  const apiKeyColumns = [
    {
      title: 'API Token',
      key: 'token',
      render: (_, record) => (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800 text-sm">
              {record.name || 'Không tên'}
            </span>
            <span className="text-[10px] text-slate-400 font-medium">
              ({new Date(record.createdAt).toLocaleDateString('vi-VN')})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`font-mono text-xs text-slate-500 select-all tracking-tight ${record.active === false ? 'line-through text-slate-350' : ''}`}>
              {record.token}
            </span>
            <Tooltip title="Copy Token">
              <button 
                onClick={() => handleCopy(record.token)}
                className="text-slate-400 hover:text-primary-600 transition-colors p-0.5 hover:bg-slate-50 rounded"
              >
                <Icon icon="solar:copy-line-duotone" className="text-sm block" />
              </button>
            </Tooltip>
          </div>
        </div>
      )
    },
    {
      title: 'Nhóm định tuyến',
      dataIndex: 'routingGroup',
      key: 'routingGroup',
      render: (group) => (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${group === 'default' ? 'bg-slate-50 text-slate-600 border border-slate-200' : 'bg-primary-50 text-primary-700 border border-primary-100'}`}>
          {group || 'default'}
        </span>
      )
    },
    {
      title: 'Hạn mức & Sử dụng',
      key: 'limits',
      render: (_, record) => {
        return (
          <div className="flex flex-col gap-1 text-xs">
            <div className="flex items-center gap-1 text-slate-600">
              <Icon icon="solar:database-line-duotone" className="text-slate-400 text-sm shrink-0" />
              <span>Tokens (Tổng):</span>
              <span className="font-semibold text-slate-800">{(record.usedTokens || 0).toLocaleString()}</span>
              <span className="text-slate-400 font-normal">/ {record.limitTokens ? record.limitTokens.toLocaleString() : '∞'}</span>
            </div>
            <div className="flex items-center gap-1 text-slate-600">
              <Icon icon="solar:calendar-date-line-duotone" className="text-blue-400 text-sm shrink-0" />
              <span>Daily Tokens:</span>
              <span className="font-semibold text-slate-800">{(record.dailyUsedTokens || 0).toLocaleString()}</span>
              <span className="text-slate-400 font-normal">/ {record.dailyTokenLimit ? record.dailyTokenLimit.toLocaleString() : '∞'}</span>
            </div>
            <div className="flex items-center gap-1 text-slate-600">
              <Icon icon="solar:plain-line-duotone" className="text-slate-400 text-sm shrink-0" />
              <span>Requests:</span>
              <span className="font-semibold text-slate-800">{record.usedRequests || 0}</span>
              <span className="text-slate-400 font-normal">/ {record.limitRequests ? record.limitRequests : '∞'}</span>
            </div>
          </div>
        );
      }
    },
    {
      title: 'Quyền Models',
      key: 'models',
      render: (_, record) => (
        <div className="max-w-[150px]">
          {record.allowedModels && record.allowedModels.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {record.allowedModels.slice(0, 2).map((m) => (
                <span key={m} className="bg-purple-50 border border-purple-100 text-purple-600 text-[10px] px-1.5 py-0.5 rounded truncate max-w-full">
                  {m}
                </span>
              ))}
              {record.allowedModels.length > 2 && (
                <span className="bg-slate-50 border border-slate-200 text-slate-500 text-[10px] px-1.5 py-0.5 rounded">
                  +{record.allowedModels.length - 2}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
              Tất cả (All Models)
            </span>
          )}
        </div>
      )
    },
    {
      title: 'Trạng thái',
      key: 'status',
      render: (_, record) => {
        const isExpired = record.expiresAt && new Date(record.expiresAt) < new Date();
        const active = record.active !== false && !isExpired;
        return (
          <div className="flex flex-col gap-1 text-xs">
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-emerald-500 animate-pulse' : 'bg-slate-450'}`} />
              <span className={`font-semibold whitespace-nowrap ${active ? 'text-emerald-700' : 'text-slate-500'}`}>
                {active ? 'Hoạt động' : isExpired ? 'Hết hạn' : 'Ngưng'}
              </span>
            </div>
            {record.expiresAt && (
              <span className="text-[10px] text-slate-400 font-medium">
                Hạn: {new Date(record.expiresAt).toLocaleDateString('vi-VN')}
              </span>
            )}
          </div>
        );
      }
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, record) => (
        <Space size={6}>
          <button
            onClick={() => handleOpenEdit(record)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-primary-600 hover:border-primary-200 transition-colors cursor-pointer"
          >
            <Icon icon="solar:pen-new-square-line-duotone" className="text-sm" />
            Sửa
          </button>
          <button
            onClick={() => deleteApiKey(record.id)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-dashed border-red-300 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 hover:border-red-400 transition-colors cursor-pointer"
          >
            <Icon icon="solar:trash-bin-trash-line-duotone" className="text-sm" />
            Xóa
          </button>
        </Space>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <DataTable
        title={
          <div className="flex items-center gap-2 py-1">
            <Icon icon="solar:key-square-line-duotone" className="text-2xl text-primary-600" />
            <span className="font-bold text-slate-800 text-base">API Keys</span>
          </div>
        }
        extraActions={
          <Button
            type="dashed"
            className="border-primary-400 text-primary-700 hover:border-primary-600 font-semibold h-10 px-4 rounded-xl shadow-sm"
            icon={<Icon icon="solar:magic-stick-line-duotone" className="align-middle inline-block mr-1 text-lg" />}
            onClick={handleOpenCreate}
          >
            Tạo API Key
          </Button>
        }
        dataSource={apiKeys}
        columns={apiKeyColumns}
        rowKey="id"
        loading={loadingKeys}
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
      />

      <Modal
        title={
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
               <Icon icon="solar:key-line-duotone" className="text-lg" />
            </div>
            <span className="font-bold text-slate-800 text-md">
              {editingKey ? 'Cấu hình API Key' : 'Tạo mới API Key'}
            </span>
          </div>
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText="Lưu"
        cancelText="Hủy"
        width={550}
        className="rounded-2xl"
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-4 space-y-4">
          <Form.Item name="active" label={<span className="text-xs font-semibold text-slate-600">Trạng thái kích hoạt</span>} valuePropName="checked" className="mb-0">
            <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
          </Form.Item>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Form.Item name="name" label={<span className="text-xs font-semibold text-slate-600">Tên gợi nhớ</span>} className="mb-0">
              <Input placeholder="Tên key..." className="rounded-lg h-9" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="routingGroup" label={<span className="text-xs font-semibold text-slate-600">Nhóm định tuyến (Mặc định: default)</span>} className="mb-0">
              <Input placeholder="Ví dụ: default" className="rounded-lg h-9" style={{ width: '100%' }} />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Form.Item name="limitTokens" label={<span className="text-xs font-semibold text-slate-600">Hạn mức Tokens (Tổng trọn đời)</span>} className="mb-0">
              <InputNumber min={1} placeholder="Không giới hạn" className="rounded-lg" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="dailyTokenLimit" label={<span className="text-xs font-semibold text-blue-600">Giới hạn Tokens / Ngày</span>} className="mb-0">
              <InputNumber min={1} placeholder="Không giới hạn (Daily Quota)" className="rounded-lg border-blue-200" style={{ width: '100%' }} />
            </Form.Item>
          </div>

          <Form.Item name="allowedModels" label={<span className="text-xs font-semibold text-purple-600">Models được phép truy cập (RBAC)</span>} className="mb-0">
            <Select 
              mode="tags" 
              placeholder="Để trống = Cho phép xài tất cả models" 
              className="rounded-lg"
              options={groupedModelOptions}
            />
          </Form.Item>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Form.Item name="limitRequests" label={<span className="text-xs font-semibold text-slate-600">Giới hạn Requests</span>} className="mb-0">
              <InputNumber min={1} placeholder="Không giới hạn" className="rounded-lg" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="rateLimitRPM" label={<span className="text-xs font-semibold text-slate-600">Giới hạn RPM</span>} className="mb-0">
              <InputNumber min={1} placeholder="Requests/phút" className="rounded-lg" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="expiresAt" label={<span className="text-xs font-semibold text-slate-600">Thời gian hết hạn</span>} className="mb-0">
              <DatePicker showTime format="YYYY-MM-DD HH:mm" className="rounded-lg h-9" style={{ width: '100%' }} placeholder="Vĩnh viễn" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
