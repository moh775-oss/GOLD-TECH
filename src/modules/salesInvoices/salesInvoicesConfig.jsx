import { Dropdown, Button, Tooltip } from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  DeleteOutlined,
  MoreOutlined,
  PrinterOutlined,
  RollbackOutlined,
  CheckCircleOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import { RiyalIcon } from 'riyal/react'
import { confirmDelete } from '../../lib/confirmDelete.jsx'

export const STATUS_MAP = {
  draft:     { label: 'مسودة',  color: 'default' },
  posted:    { label: 'مرحّلة', color: 'green' },
  cancelled: { label: 'ملغاة',  color: 'red' },
}

export const fmtMoney = (v) =>
  v != null ? Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'

export const fmtWeight = (v) => (v != null ? Number(v).toFixed(3) : '0.000')

export const fmtDate = (v) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime())
    ? '—'
    : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export const renderMoneyWithRiyal = (v, color = '#389e0d', bold = false) => (
  <span style={{ color, fontWeight: bold ? 800 : 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
    {fmtMoney(v)}
    <RiyalIcon width={14} height={14} />
  </span>
)

export function resolveReturnPath(row) {
  const gType = row?.gold_type
  if (gType === 'pure') return `/sales-return-net/new?invoice_id=${row.id}`
  if (gType === 'gold' || gType === 'scrap') return `/sales-return-gold/new?invoice_id=${row.id}`
  return `/sales-return-jewelry/new?invoice_id=${row.id}`
}

export function getReturnState(row = {}) {
  const returnedAmount = Number(row?.returned_amount ?? 0)
  const returnedWeight = Number(row?.returned_weight ?? 0)
  const returnedQty = Number(row?.returned_quantity ?? 0)
  const returnsCount = Number(row?.returns_count ?? 0)

  const totalAmount = Number(row?.total_amount ?? 0)
  const totalWeight = Number(row?.total_weight ?? 0)
  const totalQty = Number(row?.total_quantity ?? 0)

  const isReturned = Boolean(
    row?.is_returned ||
    returnsCount > 0 ||
    returnedWeight > 0 ||
    returnedQty > 0 ||
    returnedAmount > 0
  )

  const isFullReturn = Boolean(
    row?.is_full_return ||
    (isReturned && (
      (totalWeight > 0 && returnedWeight >= totalWeight - 0.0001) ||
      (totalQty > 0 && returnedQty >= totalQty - 0.0001) ||
      (totalAmount > 0 && returnedAmount >= totalAmount - 0.01)
    ))
  )

  return { isReturned, isFullReturn }
}

export function buildSalesColumns({ docName = 'فاتورة مبيعات', showMaking = true, onEdit, onDelete, onView, onPrint, onReturn }) {
  const cols = [
    {
      key: 'actions',
      label: 'إجراءات',
      width: 90,
      sortable: false,
      fixed: 'start',
      align: 'center',
      render: (_, row) => {
        const { isReturned } = getReturnState(row)

        const handleDelete = () =>
          confirmDelete({ name: `${docName} رقم ${row.doc_no}`, onOk: () => onDelete(row) })

        const returnMenuItem = isReturned
          ? {
              key: 'returned',
              disabled: true,
              icon: <CheckCircleOutlined style={{ color: '#16a34a', fontSize: 15 }} />,
              label: <span style={{ color: '#16a34a', fontWeight: 700 }}>تم الإرجاع</span>,
            }
          : {
              key: 'return',
              icon: <RollbackOutlined style={{ color: '#b91c1c', fontSize: 15 }} />,
              label: <span style={{ color: '#b91c1c', fontWeight: 700 }}>مرتجع</span>,
              onClick: () => {
                if (onReturn) {
                  onReturn(row)
                } else if (row?.id) {
                  window.location.assign(resolveReturnPath(row))
                }
              },
            }

        const menuItems = [
          {
            key: 'edit',
            icon: <EditOutlined style={{ color: '#197fdd', fontSize: 15 }} />,
            label: <span style={{ color: '#197fdd', fontWeight: 600 }}>تعديل</span>,
            onClick: () => onEdit?.(row),
          },
          {
            key: 'view',
            icon: <EyeOutlined style={{ color: '#d4a017', fontSize: 15 }} />,
            label: <span style={{ color: '#b8860b', fontWeight: 600 }}>عرض</span>,
            onClick: () => onView?.(row),
          },
          returnMenuItem,
          {
            key: 'print',
            icon: <PrinterOutlined style={{ color: '#6b7280', fontSize: 15 }} />,
            label: <span style={{ fontWeight: 600 }}>طباعة</span>,
            onClick: () => onPrint?.(row),
          },
          { type: 'divider' },
          {
            key: 'delete',
            icon: <DeleteOutlined style={{ color: '#ff4d4f', fontSize: 15 }} />,
            label: <span style={{ color: '#ff4d4f', fontWeight: 600 }}>حذف</span>,
            danger: true,
            onClick: handleDelete,
          },
        ]

        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
            <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottom">
              <Button
                type="text"
                icon={<MoreOutlined style={{ fontSize: 18, color: '#6b7280' }} />}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#fafafa',
                  border: '1px solid #f0f0f0',
                  padding: 0,
                }}
              />
            </Dropdown>
          </div>
        )
      },
    },
    {
      key: 'doc_no',
      label: 'رقم المستند',
      width: 125,
      align: 'center',
      sortable: true,
      render: (v, row) => {
        const { isFullReturn } = getReturnState(row)
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
            <code style={{ color: '#b8860b', fontWeight: 700, fontSize: 12 }}>{v}</code>
            {isFullReturn && (
              <Tooltip title="مرتجع كامل">
                <SyncOutlined style={{ color: '#dc2626', fontSize: 13 }} />
              </Tooltip>
            )}
          </span>
        )
      },
    },
    {
      key: 'doc_date',
      label: 'التاريخ',
      width: 110,
      align: 'center',
      render: (v) => fmtDate(v),
    },
    {
      key: 'contact',
      label: 'العميل',
      width: 175,
      align: 'right',
      render: (_, row) => <span style={{ fontWeight: 700 }}>{row.contact?.name || '—'}</span>,
    },
    {
      key: 'store',
      label: 'المخزن',
      width: 135,
      align: 'center',
      render: (_, row) => <span style={{ fontWeight: 600, color: '#374151' }}>{row.store?.name || '—'}</span>,
    },
    {
      key: 'total_weight',
      label: 'الوزن الصافي',
      width: 125,
      align: 'center',
      render: (v) => <span style={{ color: '#b8860b', fontWeight: 700 }}>{`${fmtWeight(v)} جم`}</span>,
    },
    {
      key: 'total_gross_weight',
      label: 'الوزن المعاير',
      width: 125,
      align: 'center',
      render: (v) => <span style={{ color: '#8f6200', fontWeight: 700 }}>{`${fmtWeight(v)} جم`}</span>,
    },
  ]

  if (showMaking) {
    cols.push({
      key: 'total_making',
      label: 'إجمالي الأجور',
      width: 135,
      align: 'center',
      render: (v) => renderMoneyWithRiyal(v, '#8f6200', false),
    })
  }

  cols.push(
    {
      key: 'total_amount',
      label: 'الإجمالي',
      width: 145,
      align: 'center',
      render: (v) => renderMoneyWithRiyal(v, '#389e0d', true),
    },
  )

  return cols
}
