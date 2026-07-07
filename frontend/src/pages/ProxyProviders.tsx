import { useMemo, useState, type Key } from 'react';
import { Form } from 'antd';
import { useAccountStore } from '../lib/stores/useAccountStore';
import { ProxyProviderModal } from '../features/proxy-providers/components/proxy-provider-modal';
import { ProxyProviderStats } from '../features/proxy-providers/components/proxy-provider-stats';
import { ProxyProviderTable } from '../features/proxy-providers/components/proxy-provider-table';

export default function ProxyProviders() {
  const [form] = Form.useForm();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState('');
  const [selectedProxyIds, setSelectedProxyIds] = useState<string[]>([]);

  const {
    proxyProviders,
    accounts,
    loadingProxyProviders,
    createProxyProvider,
    updateProxyProvider,
    deleteProxyProvider,
    rotateProxyProvider,
  } = useAccountStore();

  const providerUsage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const account of accounts) {
      const id = account.proxyProviderId;
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
    }
    return counts;
  }, [accounts]);

  const linkedAccountsCount = useMemo(() => accounts.filter((item) => item.proxyProviderId).length, [accounts]);

  const handleOpenCreate = () => {
    setEditingProvider(null);
    form.resetFields();
    form.setFieldsValue({
      active: true,
      name: '',
      proxyURL: '',
      note: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (provider: any) => {
    setEditingProvider(provider);
    form.setFieldsValue({
      name: provider.name,
      proxyURL: provider.proxyURL || provider.currentProxyURL,
      note: provider.note,
      active: provider.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (values: any) => {
    setSaving(true);
    try {
      const payload = {
        ...values,
        name: String(values.name || '').trim(),
        proxyURL: String(values.proxyURL || '').trim(),
        note: String(values.note || '').trim(),
      };

      const result = editingProvider
        ? await updateProxyProvider(editingProvider.id, payload)
        : await createProxyProvider(payload);

      if (result.success) {
        setModalOpen(false);
        setEditingProvider(null);
        form.resetFields();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (providerId: string) => {
    setTestingId(providerId);
    try {
      await rotateProxyProvider(providerId);
    } finally {
      setTestingId('');
    }
  };

  const handleBulkTest = async () => {
    for (const providerId of selectedProxyIds) {
      await handleTest(providerId);
    }
  };

  const handleBulkDelete = async () => {
    for (const providerId of selectedProxyIds) {
      await deleteProxyProvider(providerId);
    }
    setSelectedProxyIds([]);
  };

  const rowSelection = {
    selectedRowKeys: selectedProxyIds,
    onChange: (keys: Key[]) => setSelectedProxyIds(keys.map(String)),
  };

  return (
    <div className="space-y-6">
      <ProxyProviderStats providers={proxyProviders} linkedAccountsCount={linkedAccountsCount} />

      <ProxyProviderTable
        providers={proxyProviders}
        providerUsage={providerUsage}
        loading={loadingProxyProviders}
        testingId={testingId}
        selectedCount={selectedProxyIds.length}
        rowSelection={rowSelection}
        onCreate={handleOpenCreate}
        onEdit={handleOpenEdit}
        onTest={handleTest}
        onBulkTest={handleBulkTest}
        onDelete={deleteProxyProvider}
        onBulkDelete={handleBulkDelete}
      />

      <ProxyProviderModal
        form={form}
        open={modalOpen}
        editingProvider={editingProvider}
        saving={saving}
        onCancel={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
