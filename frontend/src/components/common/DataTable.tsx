import React from 'react';
import { Card, Table, Input } from 'antd';
import { Icon } from '@iconify/react';

import type { TableProps } from 'antd';

export interface DataTableProps<RecordType = any> extends Omit<TableProps<RecordType>, 'title'> {
  title?: React.ReactNode;
  searchPlaceholder?: string;
  searchText?: string;
  onSearchChange?: (val: string) => void;
  extraFilters?: React.ReactNode;
  extraActions?: React.ReactNode;
  cardExtra?: React.ReactNode;
  defaultPageSize?: number;
  tableClassName?: string;
}

export default function DataTable<RecordType extends object = any>({
  title,
  searchPlaceholder = 'Tìm kiếm...',
  searchText,
  onSearchChange,
  extraFilters,
  extraActions,
  cardExtra,
  defaultPageSize = 15,
  columns,
  dataSource,
  loading,
  rowKey = 'id',
  rowSelection,
  pagination,
  scroll = { x: 'max-content' },
  className,
  tableClassName,
  ...restProps
}: DataTableProps<RecordType>) {
  
  // Build clean default pagination
  const mergedPagination = pagination !== false ? {
    pageSize: defaultPageSize,
    showSizeChanger: true,
    pageSizeOptions: ['10', '15', '30', '50', '100'],
    size: 'default' as any,
    showTotal: (total: number, range: number[]) => `${range[0]}-${range[1]} / ${total} bản ghi`,
    responsive: true,
    ...((typeof pagination === 'object' && pagination !== null) ? pagination : {}),
  } : false;

  const showToolbar = !!(onSearchChange || extraFilters || extraActions);

  return (
    <Card 
      title={title} 
      extra={cardExtra}
      className={`border border-slate-200 shadow-sm rounded-xl overflow-hidden ${className || ''}`} 
      styles={{ body: { padding: '16px' } }}
    >
      {showToolbar && (
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-5">
          {/* Filters Area (Left) */}
          <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3">
            {onSearchChange && (
              <div className="w-full sm:w-72 shrink-0">
                <Input
                  placeholder={searchPlaceholder}
                  value={searchText}
                  onChange={(e) => onSearchChange(e.target.value)}
                  prefix={<Icon icon="solar:magnifer-linear" className="text-slate-400 text-lg mr-1" />}
                  allowClear
                  className="rounded-lg py-1.5"
                />
              </div>
            )}
            {extraFilters && (
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                {extraFilters}
              </div>
            )}
          </div>

          {/* Actions Area (Right) */}
          {extraActions && (
            <div className="flex items-center gap-3 justify-end shrink-0 w-full md:w-auto">
              {extraActions}
            </div>
          )}
        </div>
      )}

      <Table
        columns={columns}
        dataSource={dataSource}
        rowKey={rowKey}
        loading={loading}
        rowSelection={rowSelection}
        pagination={mergedPagination}
        scroll={scroll}
        size="middle"
        className={`premium-table ${tableClassName || ''}`}
        {...restProps}
      />
    </Card>
  );
}
