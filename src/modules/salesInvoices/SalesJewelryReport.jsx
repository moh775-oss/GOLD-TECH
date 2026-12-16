import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Card, Select, Col, Row, Button, DatePicker,Modal } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import { ClearOutlined } from '@ant-design/icons'
import { RiyalIcon } from 'riyal/react'
import dayjs from 'dayjs'
import DataTable from '../../components/ReportGenerator.jsx'
import SalesInvoicePrint from './SalesInvoicePrint.jsx'
import notify from '../../lib/notify.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { salesInvoicesApi } from './salesInvoicesApi.jsx'
import { buildSalesColumns, fmtMoney, fmtWeight } from './salesInvoicesConfig.jsx'

export default function SalesJewelryReport() {
  const { session } = useAuth()
 const location = useLocation()
const navigate = useNavigate()
  const today = dayjs()

  const [data, setData] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [printOpen, setPrintOpen] = useState(false)
  const [printingPayload, setPrintingPayload] = useState(null)
  const [contacts, setContacts] = useState([])
  const [stores, setStores] = useState([])

  const [filters, setFilters] = useState({
    branch_id: session?.branch_id,
    store_id: undefined,
    contact_id: undefined,
    from_date: today.startOf('month').format('YYYY-MM-DD'),
    to_date: today.format('YYYY-MM-DD'),
  })

  useEffect(() => {
    salesInvoicesApi
      .jewelryCreate({ branch_id: session?.branch_id })
      .then((res) => {
        if (res.data?.success) {
          setContacts(res.data.data?.contacts || [])
          setStores(res.data.data?.stores || [])
        }
      })
      .catch(() => {})
  }, [session?.branch_id])

  

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      if (params.from_date) params.from_date = dayjs(params.from_date).format('YYYY-MM-DD')
      if (params.to_date) params.to_date = dayjs(params.to_date).format('YYYY-MM-DD')
      Object.keys(params).forEach((k) => (params[k] == null || params[k] === '') && delete params[k])
      const res = await salesInvoicesApi.jewelryIndex(params)
      if (res.data?.success) {
        setData(res.data.data || [])
        setSummary(res.data.summary || null)
      } else {
        notify.error(res.data?.message || 'فشل الجلب')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الجلب')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openCreate = () => navigate('/sales-jewelry/new')
  const openEdit = (row) => navigate(`/sales-jewelry/${row.id}/edit`)
  const openView = (row) => navigate(`/sales-jewelry/${row.id}/edit`)

  const openPrint = async (row) => {
    try {
      const res = await salesInvoicesApi.jewelryPrint(row.id)
      if (res.data?.success) {
        setPrintingPayload(res.data.data)
        setPrintOpen(true)
        return
      }
    } catch {}
    setPrintingPayload({ invoice: row, printed_by: session?.name || '' })
    setPrintOpen(true)
  }

  const onDelete = async (row) => {
    try {
      const res = await salesInvoicesApi.jewelryDelete(row.id)
      if (res.data?.success) {
        notify.success(res.data.message || 'تم الحذف')
        fetchData()
      } else {
        notify.error(res.data?.message || 'فشل الحذف')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الحذف')
    }
  }

  const resetFilters = () =>
    setFilters({
      branch_id: session?.branch_id,
      store_id: undefined,
      contact_id: undefined,
      from_date: today.startOf('month').format('YYYY-MM-DD'),
      to_date: today.format('YYYY-MM-DD'),
    })

  const columns = useMemo(
    () =>
      buildSalesColumns({
        docName: 'فاتورة مصاغ',
        showMaking: true,
        onEdit: openEdit,
        onDelete,
        onView: openView,
        onPrint: openPrint,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, session?.name]
  )

  const hasFilters =
    filters.store_id ||
    filters.contact_id ||
    filters.from_date !== today.startOf('month').format('YYYY-MM-DD') ||
    filters.to_date !== today.format('YYYY-MM-DD')

  const summaryItems = [
    {
      label: 'إجمالي الوزن الصافي',
      value: `${fmtWeight(summary?.total_weight)} جم`,
      color: '#b8860b',
      bg: '#fffdf6',
      border: '#e6c35c',
    },
    {
      label: 'إجمالي الوزن المعاير',
      value: `${fmtWeight(summary?.total_gross_weight)} جم`,
      color: '#8f6200',
      bg: '#fef9e7',
      border: '#e6c35c',
    },
    {
      label: 'إجمالي الأجور',
      value: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          {fmtMoney(summary?.total_making)}
          <RiyalIcon width={15} height={15} />
        </span>
      ),
      color: '#7a5d00',
      bg: '#fdf2d0',
      border: '#d4a017',
    },
    {
      label: 'الإجمالي النهائي',
      value: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          {fmtMoney(summary?.total_amount)}
          <RiyalIcon width={15} height={15} />
        </span>
      ),
      color: '#389e0d',
      bg: '#f6ffed',
      border: '#95de64',
    },
  ]

  const closePrint = () => {
    setPrintOpen(false)
    setPrintingPayload(null)
  }

  return (
    <div className="page-container-pad">
      <Card>
        <div className="page-header-banner">إدارة مبيعات المصاغ</div>

        <div style={{ marginBottom: 16 }}>
          <Row gutter={[8, 8]}>
            <Col xs={12} md={6}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="العميل"
                style={{ width: '100%' }}
                value={filters.contact_id}
                onChange={(v) => setFilters({ ...filters, contact_id: v })}
                options={contacts.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Col>
            <Col xs={12} md={6}>
              <Select
                allowClear
                placeholder="المخزن"
                style={{ width: '100%' }}
                value={filters.store_id}
                onChange={(v) => setFilters({ ...filters, store_id: v })}
                options={stores.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Col>
            <Col xs={12} md={6}>
              <DatePicker
                style={{ width: '100%' }}
                placeholder="من تاريخ"
                value={filters.from_date ? dayjs(filters.from_date) : null}
                onChange={(d) => setFilters({ ...filters, from_date: d ? d.format('YYYY-MM-DD') : undefined })}
              />
            </Col>
            <Col xs={12} md={6}>
              <DatePicker
                style={{ width: '100%' }}
                placeholder="إلى تاريخ"
                value={filters.to_date ? dayjs(filters.to_date) : null}
                onChange={(d) => setFilters({ ...filters, to_date: d ? d.format('YYYY-MM-DD') : undefined })}
              />
            </Col>
            {hasFilters && (
              <Col xs={24}>
                <Button icon={<ClearOutlined />} onClick={resetFilters} size="small" danger>
                  مسح الفلاتر
                </Button>
              </Col>
            )}
          </Row>
        </div>

        <Row gutter={[10, 10]} align="stretch" style={{ marginBottom: 18 }}>
          {summaryItems.map((item) => (
            <Col xs={12} md={6} key={item.label} style={{ display: 'flex' }}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  background: item.bg,
                  border: `1px solid ${item.border}`,
                  borderRadius: 8,
                  padding: '5px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 2,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: '#555' }}>{item.label}</span>
                <span style={{ fontSize: 17, fontWeight: 900, color: item.color }}>{item.value}</span>
              </div>
            </Col>
          ))}
        </Row>

        <DataTable
          title="مبيعات المصاغ"
          printTitle="مبيعات المصاغ"
          columns={columns}
          data={data}
          loading={loading}
          searchable
          searchPlaceholder="بحث برقم المستند أو العميل"
          showReload
          onReload={fetchData}
          extraActions={
            <button
              onClick={openCreate}
              style={{
                background: 'linear-gradient(135deg, #d4a017, #b8860b)',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: '8px 16px',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(212, 160, 23, 0.35)',
              }}
            >
              إضافة مبيعات مصاغ
            </button>
          }
        />
      </Card>

      <SalesInvoicePrint
        open={printOpen}
        onClose={closePrint}
        payload={printingPayload}
      />
    </div>
  )
}