import { useState, useEffect, useCallback } from 'react'
import { Card, Row, Col, DatePicker, Select, Button, Table } from 'antd'
import { FileExcelOutlined, PrinterOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx'
import DataTable from '../../../components/ReportGenerator.jsx'
import notify from '../../../lib/notify'
import { useAuth } from '../../../contexts/AuthContext.jsx'
import { accountBalancesApi } from './accountBalancesApi'
import AccountBalancesPrint from './accountBalancesPrint.jsx'

const fmtMoney = (v) =>
  Number(v || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

const fmtWeight = (v) => Number(v || 0).toFixed(3)

const ALL_TYPES = ['revenue', 'expense', 'banks', 'customers', 'suppliers', 'cash', 'employees']

const summaryCellStyle = {
  background: 'linear-gradient(180deg, #fbf3d5 0%, #f3e2a7 100%)',
  borderTop: '2px solid #c99716',
  borderBottom: '2px solid #c99716',
  fontWeight: 800,
}

export default function AccountBalancesPage() {
  const { session } = useAuth()
  const [data, setData] = useState([])
  const [totals, setTotals] = useState({
    debit: 0,
    credit: 0,
    gold_debit: 0,
    gold_credit: 0,
  })
  const [loading, setLoading] = useState(false)
  const [branches, setBranches] = useState([])
  const [mainAccountsList, setMainAccountsList] = useState([])
  const [subAccountsList, setSubAccountsList] = useState([])

  const [printOpen, setPrintOpen] = useState(false)
  const [printing, setPrinting] = useState(null)
  const today = dayjs()

  const [filters, setFilters] = useState({
    branch_id: undefined,
    main_accounts: [],
    sub_accounts: [],
    balance_type: 'all',
    types: [...ALL_TYPES],
    hide_zero: true,
    hide_previous: false,
    search: '',
    from: today.startOf('month').format('YYYY-MM-DD'),
    to: today.format('YYYY-MM-DD'),
  })

  useEffect(() => {
    accountBalancesApi
      .getOptions()
      .then((res) => {
        if (res.data?.success) {
          setBranches(res.data.branches || [])
          setMainAccountsList(res.data.main_accounts || [])
          setSubAccountsList(res.data.sub_accounts || [])
        }
      })
      .catch(() => {})
  }, [])

  const handleTypeChange = (type, checked) => {
    let newTypes = [...filters.types]
    if (checked) newTypes.push(type)
    else newTypes = newTypes.filter((t) => t !== type)
    setFilters({ ...filters, types: newTypes })
  }

  const allChecked = filters.types.length === ALL_TYPES.length
  const someChecked = filters.types.length > 0 && filters.types.length < ALL_TYPES.length

  const toggleAll = (checked) => {
    setFilters({ ...filters, types: checked ? [...ALL_TYPES] : [] })
  }

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      if (params.from) params.from = dayjs(params.from).format('YYYY-MM-DD')
      if (params.to) params.to = dayjs(params.to).format('YYYY-MM-DD')
      Object.keys(params).forEach(
        (k) => (params[k] == null || params[k] === '') && delete params[k]
      )

      const res = await accountBalancesApi.getBalances(params)
      if (res.data?.success) {
        setData(res.data.data || [])
        setTotals(
          res.data.totals || { debit: 0, credit: 0, gold_debit: 0, gold_credit: 0 }
        )
      } else {
        notify.error(res.data?.message || 'فشل جلب الأرصدة')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل جلب الأرصدة')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const exportExcel = () => {
    if (!data.length) return notify.error('لا توجد بيانات للتصدير')

    const exportData = data.map((r) => ({
      'رقم الحساب': r.acc_no,
      'اسم الحساب': r.name,
      'إجمالي مدين': r.total_debit,
      'إجمالي دائن': r.total_credit,
      الرصيد: Math.abs(r.balance),
      الحالة:
        Number(r.total_debit) > Number(r.total_credit)
          ? 'مدين'
          : Number(r.total_credit) > Number(r.total_debit)
          ? 'دائن'
          : 'متزن',
      'ذهب مدين': r.total_gold_debit,
      'ذهب دائن': r.total_gold_credit,
      'رصيد الذهب': r.gold_balance,
    }))

    exportData.push({
      'رقم الحساب': '',
      'اسم الحساب': 'الإجمالي',
      'إجمالي مدين': totals.debit,
      'إجمالي دائن': totals.credit,
      الرصيد: '',
      الحالة: '',
      'ذهب مدين': totals.gold_debit,
      'ذهب دائن': totals.gold_credit,
      'رصيد الذهب': '',
    })

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'أرصدة الحسابات')
    XLSX.writeFile(wb, `Account_Balances_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`)
  }

  const openPrint = () => {
    if (!data.length) return notify.error('لا توجد بيانات للطباعة')
    setPrinting({
      data,
      totals,
      filters,
      printed_by: session?.name || session?.user?.name || session?.user_name || '—',
      print_at: new Date(),
    })
    setPrintOpen(true)
  }

  const columns = [
    {
      key: 'acc_no',
      label: 'رقم الحساب',
      width: 120,
      align: 'center',
      render: (v) => (
        <code style={{ color: '#b8860b', fontWeight: 700, fontSize: 12 }}>{v}</code>
      ),
    },
    {
      key: 'name',
      label: 'اسم الحساب',
      align: 'right',
      render: (_, row) => (
        <span style={{ fontWeight: 600, color: 'inherit' }}>{row.name}</span>
      ),
    },
    ...(filters.balance_type !== 'gold'
      ? [
          {
            key: 'total_debit',
            label: 'إجمالي مدين',
            width: 130,
            align: 'center',
            render: (v) =>
              v !== 0 ? (
                <span style={{ color: '#1890ff', fontWeight: 700 }}>{fmtMoney(v)}</span>
              ) : (
                ''
              ),
          },
          {
            key: 'total_credit',
            label: 'إجمالي دائن',
            width: 130,
            align: 'center',
            render: (v) =>
              v !== 0 ? (
                <span style={{ color: '#faad14', fontWeight: 700 }}>{fmtMoney(v)}</span>
              ) : (
                ''
              ),
          },
          {
            key: 'balance',
            label: 'الرصيد',
            width: 140,
            align: 'center',
            render: (v) =>
              v !== 0 ? (
                <span style={{ fontWeight: 800, color: '#389e0d' }}>
                  {fmtMoney(Math.abs(v))}
                </span>
              ) : (
                ''
              ),
          },
        ]
      : []),
    ...(filters.balance_type !== 'cash'
      ? [
          {
            key: 'total_gold_debit',
            label: 'ذهب مدين',
            width: 110,
            align: 'center',
            render: (v) =>
              v !== 0 ? (
                <span style={{ color: '#b8860b', fontWeight: 700 }}>{`${fmtWeight(v)} جم`}</span>
              ) : (
                ''
              ),
          },
          {
            key: 'total_gold_credit',
            label: 'ذهب دائن',
            width: 110,
            align: 'center',
            render: (v) =>
              v !== 0 ? (
                <span style={{ color: '#b8860b', fontWeight: 700 }}>{`${fmtWeight(v)} جم`}</span>
              ) : (
                ''
              ),
          },
          {
            key: 'gold_balance',
            label: 'رصيد الذهب',
            width: 110,
            align: 'center',
            render: (v) =>
              v !== 0 ? (
                <span style={{ color: '#8f6200', fontWeight: 700 }}>{`${fmtWeight(v)} جم`}</span>
              ) : (
                ''
              ),
          },
        ]
      : []),
    {
      key: 'type',
      label: 'النوع',
      width: 100,
      align: 'center',
      render: (v) => <span style={{ fontWeight: 700, color: '#555' }}>{v || '—'}</span>,
    },
    {
      key: 'status',
      label: 'حالة',
      width: 100,
      align: 'center',
      render: (_, row) => {
        if (Number(row.total_debit) === Number(row.total_credit))
          return <span style={{ color: '#52c41a', fontWeight: 'bold' }}>متزن</span>
        if (Number(row.total_debit) > Number(row.total_credit))
          return <span style={{ color: '#1890ff', fontWeight: 'bold' }}>مدين</span>
        return <span style={{ color: '#faad14', fontWeight: 'bold' }}>دائن</span>
      },
    },
  ]

  const tableSummary = () => {
    return (
      <Table.Summary fixed="bottom">
        <Table.Summary.Row className="ant-table-summary-row">
          {columns.map((col, index) => {
            if (index === 0) {
              return (
                <Table.Summary.Cell
                  key={col.key}
                  index={index}
                  align="center"
                  style={summaryCellStyle}
                >
                  <strong style={{ fontSize: 13.5, color: '#5c4500' }}>الإجمالي</strong>
                </Table.Summary.Cell>
              )
            }
            if (col.key === 'total_debit') {
              return (
                <Table.Summary.Cell
                  key={col.key}
                  index={index}
                  align="center"
                  style={summaryCellStyle}
                >
                  <strong style={{ color: '#0958d9', fontSize: 13.5 }}>
                    {fmtMoney(totals.debit)}
                  </strong>
                </Table.Summary.Cell>
              )
            }
            if (col.key === 'total_credit') {
              return (
                <Table.Summary.Cell
                  key={col.key}
                  index={index}
                  align="center"
                  style={summaryCellStyle}
                >
                  <strong style={{ color: '#b26a00', fontSize: 13.5 }}>
                    {fmtMoney(totals.credit)}
                  </strong>
                </Table.Summary.Cell>
              )
            }
            if (col.key === 'total_gold_debit') {
              return (
                <Table.Summary.Cell
                  key={col.key}
                  index={index}
                  align="center"
                  style={summaryCellStyle}
                >
                  <strong style={{ color: '#7c5800', fontSize: 13.5 }}>
                    {`${fmtWeight(totals.gold_debit)} جم`}
                  </strong>
                </Table.Summary.Cell>
              )
            }
            if (col.key === 'total_gold_credit') {
              return (
                <Table.Summary.Cell
                  key={col.key}
                  index={index}
                  align="center"
                  style={summaryCellStyle}
                >
                  <strong style={{ color: '#7c5800', fontSize: 13.5 }}>
                    {`${fmtWeight(totals.gold_credit)} جم`}
                  </strong>
                </Table.Summary.Cell>
              )
            }
            return (
              <Table.Summary.Cell
                key={col.key}
                index={index}
                align="center"
                style={summaryCellStyle}
              />
            )
          })}
        </Table.Summary.Row>
      </Table.Summary>
    )
  }
  const printSummaryRow = {
  acc_no: 'الإجمالي',
  name: '',
  total_debit: fmtMoney(totals.debit),
  total_credit: fmtMoney(totals.credit),
  balance: '',
  total_gold_debit: `${fmtWeight(totals.gold_debit)} جم`,
  total_gold_credit: `${fmtWeight(totals.gold_credit)} جم`,
  gold_balance: '',
  type: '',
  status: '',
}

  return (
    <div className="page-container-pad" dir="rtl">
      <Card>
        <div className="page-header-banner">أرصدة الحسابات</div>
        <div
          style={{
            background: '#fff',
            padding: 20,
            borderRadius: 8,
            border: '1px solid #e0e0e0',
            marginBottom: 16,
          }}
        >
          <Row gutter={[16, 16]} align="top" style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} md={4}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>الفرع:</div>
              <Select
                showSearch
                optionFilterProp="label"
                allowClear
                placeholder="كل الفروع"
                style={{ width: '100%' }}
                value={filters.branch_id}
                onChange={(v) => setFilters({ ...filters, branch_id: v })}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
              />
            </Col>
            <Col xs={24} sm={12} md={4}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>
                الحساب الرئيسي:
              </div>
              <Select
                showSearch
                optionFilterProp="label"
                mode="multiple"
                allowClear
                placeholder="كل الحسابات"
                style={{ width: '100%' }}
                value={filters.main_accounts}
                onChange={(v) => setFilters({ ...filters, main_accounts: v })}
                maxTagCount="responsive"
                options={mainAccountsList.map((a) => ({ value: a.acc_no, label: a.name }))}
              />
            </Col>
            <Col xs={24} sm={12} md={4}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>
                الحساب الفرعي:
              </div>
              <Select
                showSearch
                optionFilterProp="label"
                mode="multiple"
                allowClear
                placeholder="كل الحسابات الفرعية"
                style={{ width: '100%' }}
                value={filters.sub_accounts}
                onChange={(v) => setFilters({ ...filters, sub_accounts: v })}
                maxTagCount="responsive"
                options={subAccountsList.map((a) => ({ value: a.acc_no, label: a.name }))}
              />
            </Col>
            <Col xs={24} sm={12} md={4}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>من تاريخ:</div>
              <DatePicker
                style={{ width: '100%' }}
                value={filters.from ? dayjs(filters.from) : null}
                onChange={(d) =>
                  setFilters({ ...filters, from: d ? d.format('YYYY-MM-DD') : undefined })
                }
                format="DD-MM-YYYY"
              />
            </Col>
            <Col xs={24} sm={12} md={4}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>إلى تاريخ:</div>
              <DatePicker
                style={{ width: '100%' }}
                value={filters.to ? dayjs(filters.to) : null}
                onChange={(d) =>
                  setFilters({ ...filters, to: d ? d.format('YYYY-MM-DD') : undefined })
                }
                format="DD-MM-YYYY"
              />
            </Col>
            <Col xs={24} sm={12} md={4}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>
                نوع الأرصدة:
              </div>
              <Select
                style={{ width: '100%' }}
                value={filters.balance_type}
                onChange={(v) => setFilters({ ...filters, balance_type: v })}
              >
                <Select.Option value="all">الكل (ريال وذهب)</Select.Option>
                <Select.Option value="cash">ريال</Select.Option>
                <Select.Option value="gold">ذهب</Select.Option>
              </Select>
            </Col>
          </Row>

          <div
            style={{
              background: '#f8f9fa',
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid #e5e7eb',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <label
              style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', margin: 0 }}
            >
              <input
                type="checkbox"
                className="rg-native-check"
                checked={allChecked}
                ref={(el) => {
                  if (el) el.indeterminate = someChecked
                }}
                onChange={(e) => toggleAll(e.target.checked)}
              />
              <span
                className="rg-native-check-text"
                style={{ marginRight: 6, marginLeft: 4 }}
              >
                <strong>تحديد الكل</strong>
              </span>
            </label>
            <div style={{ width: '1px', height: '20px', background: '#ccc' }} />
            {[
              { key: 'revenue', label: 'الإيرادات' },
              { key: 'expense', label: 'المصروفات' },
              { key: 'banks', label: 'البنوك' },
              { key: 'customers', label: 'العملاء' },
              { key: 'suppliers', label: 'الموردين' },
              { key: 'cash', label: 'الصناديق' },
              { key: 'employees', label: 'الموظفين' },
            ].map((item) => (
              <label
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                  margin: 0,
                }}
              >
                <input
                  type="checkbox"
                  className="rg-native-check"
                  checked={filters.types.includes(item.key)}
                  onChange={(e) => handleTypeChange(item.key, e.target.checked)}
                />
                <span
                  className="rg-native-check-text"
                  style={{ marginRight: 6, marginLeft: 4 }}
                >
                  {item.label}
                </span>
              </label>
            ))}
            <div style={{ width: '1px', height: '20px', background: '#ccc' }} />
            <label
              style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', margin: 0 }}
            >
              <input
                type="checkbox"
                className="rg-native-check"
                checked={filters.hide_zero}
                onChange={(e) => setFilters({ ...filters, hide_zero: e.target.checked })}
              />
              <span
                className="rg-native-check-text"
                style={{ marginRight: 6, marginLeft: 4 }}
              >
                إخفاء الحسابات الصفرية
              </span>
            </label>
            <label
              style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', margin: 0 }}
            >
              <input
                type="checkbox"
                className="rg-native-check"
                checked={filters.hide_previous}
                onChange={(e) => setFilters({ ...filters, hide_previous: e.target.checked })}
              />
              <span
                className="rg-native-check-text"
                style={{ marginRight: 6, marginLeft: 4 }}
              >
                إخفاء الرصيد السابق
              </span>
            </label>
          </div>
        </div>

        <DataTable
          title="أرصدة الحسابات"
          printTitle="تقرير أرصدة الحسابات"
          columns={columns}
          data={data}
          loading={loading}
          searchable={true}
          showReload
          onReload={fetchData}
          summary={tableSummary}
          summaryRow={printSummaryRow}
          extraActions={
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                type="default"
                icon={<PrinterOutlined />}
                onClick={openPrint}
                style={{ height: 36, fontWeight: 600 }}
              >
                طباعة
              </Button>
              <Button
                type="default"
                icon={<FileExcelOutlined />}
                onClick={exportExcel}
                style={{
                  height: 36,
                  fontWeight: 600,
                  color: '#389e0d',
                  borderColor: '#389e0d',
                }}
              >
                تصدير Excel
              </Button>
            </div>
          }
        />
      </Card>

      <AccountBalancesPrint
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        payload={printing}
      />
    </div>
  )
}