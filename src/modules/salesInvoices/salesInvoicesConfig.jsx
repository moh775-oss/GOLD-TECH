import { Tag, Dropdown, Button } from 'antd'
import { EditOutlined, EyeOutlined, DeleteOutlined, MoreOutlined, PrinterOutlined } from '@ant-design/icons'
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

export function buildSalesColumns({ docName = 'فاتورة مبيعات', showMaking = true, onEdit, onDelete, onView, onPrint }) {
  const cols = [
    {
      key: 'actions',
      label: 'إجراءات',
      width: 90,
      sortable: false,
      fixed: 'start',
      align: 'center',
      render: (_, row) => {
        const handleDelete = () =>
          confirmDelete({ name: `${docName} رقم ${row.doc_no}`, onOk: () => onDelete(row) })

        const menuItems = [
          {
            key: 'edit',
            icon: <EditOutlined style={{ color: '#197fdd', fontSize: 15 }} />,
            label: <span style={{ color: '#197fdd', fontWeight: 600 }}>تعديل</span>,
            onClick: () => onEdit(row),
          },
          {
            key: 'view',
            icon: <EyeOutlined style={{ color: '#d4a017', fontSize: 15 }} />,
            label: <span style={{ color: '#b8860b', fontWeight: 600 }}>عرض</span>,
            onClick: () => onView(row),
          },
          {
            key: 'print',
            icon: <PrinterOutlined style={{ color: '#6b7280', fontSize: 15 }} />,
            label: <span style={{ fontWeight: 600 }}>طباعة</span>,
            onClick: () => onPrint(row),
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
      width: 110,
      align: 'center',
      sortable: true,
      render: (v) => <code style={{ color: '#b8860b', fontWeight: 700, fontSize: 12 }}>{v}</code>,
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
    // {
    //   key: 'status',
    //   label: 'الحالة',
    //   width: 100,
    //   align: 'center',
    //   render: (v) => {
    //     const st = STATUS_MAP[v] || { label: v || '—', color: 'default' }
    //     return <Tag color={st.color} style={{ fontWeight: 700 }}>{st.label}</Tag>
    //   },
    // }
  )

  return cols
}