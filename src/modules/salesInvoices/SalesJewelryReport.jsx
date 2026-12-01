import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Select, Col, Row, Button, DatePicker, Input } from 'antd'
import { ClearOutlined, PlusOutlined } from '@ant-design/icons'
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
    search: undefined,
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

  const columns = useMemo(
    () =>
      buildSalesColumns({
        docName: 'فاتورة مصاغ',
        showMaking: true,
        onEdit: (row) => navigate(`/sales-jewelry/${row.id}/edit`),
        onView: (row) => navigate(`/sales-jewelry/${row.id}/edit`),
        onPrint: openPrint,
        onDelete,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session?.name]
  )

  return (
    <div className="page-container-pad">
      <Card>
        <div className="page-header-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>تقرير مبيعات المصاغ</span>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/sales-jewelry/new')}
            style={{ background: '#b8860b', borderColor: '#b8860b' }}
          >
            إضافة مبيعات مصاغ
          </Button>
        </div>

        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          <Col xs={12} md={4}>
            <Select
              allowClear
              placeholder="المخزن"
              value={filters.store_id}
              onChange={(v) => setFilters((p) => ({ ...p, store_id: v }))}
              style={{ width: '100%' }}
              options={stores.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Col>
          <Col xs={12} md={6}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="العميل"
              value={filters.contact_id}
              onChange={(v) => setFilters((p) => ({ ...p, contact_id: v }))}
              style={{ width: '100%' }}
              options={contacts.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Col>
          <Col xs={12} md={4}>
            <DatePicker
              placeholder="من تاريخ"
              value={filters.from_date ? dayjs(filters.from_date) : null}
              onChange={(d) => setFilters((p) => ({ ...p, from_date: d ? d.format('YYYY-MM-DD') : undefined }))}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={12} md={4}>
            <DatePicker
              placeholder="إلى تاريخ"
              value={filters.to_date ? dayjs(filters.to_date) : null}
              onChange={(d) => setFilters((p) => ({ ...p, to_date: d ? d.format('YYYY-MM-DD') : undefined }))}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={12} md={4}>
            <Input
              allowClear
              placeholder="بحث برقم/ملاحظة"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value || undefined }))}
            />
          </Col>
          <Col xs={12} md={2}>
            <Button
              icon={<ClearOutlined />}
              onClick={() =>
                setFilters({
                  branch_id: session?.branch_id,
                  store_id: undefined,
                  contact_id: undefined,
                  from_date: today.startOf('month').format('YYYY-MM-DD'),
                  to_date: today.format('YYYY-MM-DD'),
                  search: undefined,
                })
              }
              style={{ width: '100%' }}
            >
              تفريغ
            </Button>
          </Col>
        </Row>

        <Row gutter={[10, 10]} style={{ marginBottom: 14 }}>
          <Col xs={12} md={6}>
            <Card size="small" style={{ background: '#fffdf6', borderColor: '#e6c35c' }}>
              <div>إجمالي الوزن الصافي</div>
              <strong style={{ color: '#b8860b', fontSize: 16 }}>{fmtWeight(summary?.total_weight)} جم</strong>
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small" style={{ background: '#fef9e7', borderColor: '#e6c35c' }}>
              <div>إجمالي الوزن المعاير</div>
              <strong style={{ color: '#8f6200', fontSize: 16 }}>{fmtWeight(summary?.total_gross_weight)} جم</strong>
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small" style={{ background: '#fffdf6', borderColor: '#d4a017' }}>
              <div>إجمالي الأجور</div>
              <strong style={{ color: '#7a5d00', fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {fmtMoney(summary?.total_making)}
                <RiyalIcon width={14} height={14} />
              </strong>
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small" style={{ background: '#f6ffed', borderColor: '#95de64' }}>
              <div>الإجمالي النهائي</div>
              <strong style={{ color: '#389e0d', fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {fmtMoney(summary?.total_amount)}
                <RiyalIcon width={14} height={14} />
              </strong>
            </Card>
          </Col>
        </Row>

        <DataTable data={data} columns={columns} loading={loading} rowKey="id" />
      </Card>

      <SalesInvoicePrint open={printOpen} onClose={() => setPrintOpen(false)} payload={printingPayload} />
    </div>
  )
}