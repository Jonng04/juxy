import { Popconfirm, Space, Tag, Typography } from 'antd';
import { Icon } from '@iconify/react';
import DataTable from '../../../components/common/DataTable';
import { formatDate, maskProxyURL, proxyHealth } from '../utils/proxy-provider-formatters';

const { Text } = Typography;

export function ProxyProviderTable({
  providers,
  providerUsage,
  loading,
  testingId,
  selectedCount,
  rowSelection,
  onCreate,
  onEdit,
  onTest,
  onBulkTest,
  onDelete,
  onBulkDelete,
}: {
  providers: any[];
  providerUsage: Record<string, number>;
  loading: boolean;
  testingId: string;
  selectedCount: number;
  rowSelection: any;
  onCreate: () => void;
  onEdit: (provider: any) => void;
  onTest: (providerId: string) => void;
  onBulkTest: () => void;
  onDelete: (providerId: string) => void;
  onBulkDelete: () => void;
}) {
  const columns = [
    {
      title: 'Proxy',
      key: 'proxy',
      render: (_: any, record: any) => {
        const health = proxyHealth(record);
        return (
          <div className="min-w-[240px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-800 text-sm">{record.name}</span>
              <span className="text-[10px] text-slate-400 font-medium uppercase tracking-[0.16em]">manual</span>
              {!record.active && <Tag className="m-0" color="default">Tắt</Tag>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <span className={`h-1.5 w-1.5 rounded-full ${health.dot}`} />
                <span className="font-semibold text-slate-700">{health.label}</span>
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-slate-500">{providerUsage[record.id] || 0} account dùng</span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Proxy URL',
      key: 'proxyURL',
      render: (_: any, record: any) => (
        <div className="min-w-[260px]">
          <div className="font-mono text-xs text-slate-700 break-all">{maskProxyURL(record.proxyURL || record.currentProxyURL)}</div>
          <div className="mt-1 text-[11px] text-slate-400">
            Public IP: <span className="font-medium text-slate-600">{record.lastPublicIP || '-'}</span>
            {(record.lastCountry || record.lastCountryCode) && (
              <span className="ml-2 font-medium text-slate-600">{record.lastCountryCode ? `${record.lastCountryCode} • ` : ''}{record.lastCountry}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Test gần nhất',
      key: 'test',
      render: (_: any, record: any) => (
        <div className="flex flex-col gap-1 text-xs min-w-[170px]">
          <div className="text-slate-600">Latency: <span className="font-semibold text-slate-800">{record.lastLatencyMs ? `${record.lastLatencyMs}ms` : '-'}</span></div>
          <div className="text-slate-400">Lúc: {formatDate(record.lastTestAt)}</div>
          {record.lastError && <div className="break-all text-rose-500">{record.lastError}</div>}
        </div>
      ),
    },
    {
      title: 'Cập nhật',
      key: 'updated',
      render: (_: any, record: any) => <span className="text-xs font-semibold text-slate-700">{formatDate(record.updatedAt)}</span>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_: any, record: any) => (
        <Space size={6} wrap>
          <button onClick={() => onEdit(record)} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-primary-600 hover:border-primary-200 transition-colors cursor-pointer">
            <Icon icon="solar:pen-new-square-line-duotone" className="text-sm" />
            Sửa
          </button>
          <button onClick={() => onTest(record.id)} disabled={testingId === record.id} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 hover:border-emerald-300 transition-colors cursor-pointer disabled:opacity-50">
            <Icon icon="solar:bolt-circle-line-duotone" className={`text-sm ${testingId === record.id ? 'animate-spin' : ''}`} />
            Test
          </button>
          <Popconfirm title="Xóa proxy này?" description="Account đang liên kết sẽ không còn dùng proxy này." okText="Xóa" cancelText="Hủy" onConfirm={() => onDelete(record.id)}>
            <button className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-dashed border-red-300 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 hover:border-red-400 transition-colors cursor-pointer">
              <Icon icon="solar:trash-bin-trash-line-duotone" className="text-sm" />
              Xóa
            </button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const expandedRowRender = (record: any) => (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Proxy URL</div>
        <div className="mt-2 break-all font-mono text-xs text-slate-700">{maskProxyURL(record.proxyURL || record.currentProxyURL)}</div>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Proxy ID</div>
          <Text copyable className="mt-2 block font-mono text-xs text-slate-600">{record.id}</Text>
        </div>
        {record.note && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Ghi chú</div>
            <div className="mt-2 text-xs leading-6 text-slate-600">{record.note}</div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <DataTable
      title={
        <div className="flex items-center gap-2 py-1">
          <Icon icon="solar:shield-network-line-duotone" className="text-2xl text-primary-600" />
          <span className="font-bold text-slate-800 text-base">Proxy nhập tay</span>
        </div>
      }
      extraActions={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {selectedCount > 0 && (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1 shrink-0 overflow-x-auto">
              <Tag color="indigo" className="m-0 border-0 font-bold px-2 py-0.5 text-xs">Chọn {selectedCount}</Tag>
              <div className="h-4 w-px bg-slate-200 mx-1" />
              <button
                type="button"
                onClick={onBulkTest}
                className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-650 transition-colors duration-200 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
              >
                <Icon icon="solar:bolt-circle-line-duotone" className="text-base" />
                Test
              </button>
              <div className="h-4 w-px bg-slate-200 mx-1" />
              <Popconfirm title={`Xóa ${selectedCount} proxy đã chọn?`} okText="Xóa" cancelText="Hủy" onConfirm={onBulkDelete}>
                <button
                  type="button"
                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-rose-600 transition-colors duration-200 hover:bg-rose-50 cursor-pointer"
                >
                  <Icon icon="solar:trash-bin-trash-line-duotone" className="text-base" />
                  Xóa
                </button>
              </Popconfirm>
            </div>
          )}
          <button
            type="button"
            className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-dashed border-primary-800 bg-primary-900 px-5 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-primary-700 cursor-pointer"
            onClick={onCreate}
          >
            <Icon icon="solar:add-circle-bold-duotone" className="text-[20px]" />
            <span>Thêm Proxy</span>
          </button>
        </div>
      }
      cardExtra={<span className="text-xs text-slate-400 font-medium">Nhập proxy riêng rồi bấm Test để kiểm tra public IP và latency</span>}
      dataSource={providers}
      columns={columns}
      rowKey="id"
      loading={loading}
      rowSelection={rowSelection}
      pagination={{ pageSize: 10, hideOnSinglePage: true }}
      expandable={{ expandedRowRender }}
      locale={{ emptyText: 'Chưa có proxy nào' }}
    />
  );
}
