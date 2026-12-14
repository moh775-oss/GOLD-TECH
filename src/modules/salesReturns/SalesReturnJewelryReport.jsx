import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Select, Col, Row, Button, DatePicker } from 'antd'
import { ClearOutlined } from '@ant-design/icons'
import { RiyalIcon } from 'riyal/react'
import dayjs from 'dayjs'
import DataTable from '../../components/ReportGenerator.jsx'
import SalesInvoicePrint from '../salesInvoices/SalesInvoicePrint.jsx'
import notify from '../../lib/notify.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { salesReturnsApi } from './salesReturnsApi.jsx'
import { buildSalesReturnColumns, fmtMoney, fmtWeight } from './salesReturnsConfig.jsx'

export default function SalesReturnJewelryReport() {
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
  const [filters, setFilters] = useState({ branch_id: session?.branch_id, store_id: undefined, contact_id: undefined, from_date: today.startOf('month').format('YYYY-MM-DD'), to_date: today.format('YYYY-MM-DD') })

  useEffect(() => {
    salesReturnsApi.jewelryCreate({ branch_id: session?.branch_id }).then((res) => {
      if (res.data?.success) { setContacts(res.data.data?.contacts || []); setStores(res.data.data?.stores || []) }
    }).catch(() => {})
  }, [session?.branch_id])

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      Object.keys(params).forEach((k) => (params[k] == null || params[k] === '') && delete params[k])
      const res = await salesReturnsApi.jewelryIndex(params)
      if (res.data?.success) { setData(res.data.data || []); setSummary(res.data.summary || null) }
      else notify.error(res.data?.message || 'فشل الجلب')
    } catch (e) { notify.error('فشل الجلب') } finally { setLoading(false) }
  }, [filters])

  useEffect(() => { fetchData() }, [fetchData])

  const openCreate = () => navigate('/sales-return-jewelry/new')
  const openEdit = (row) => navigate(`/sales-return-jewelry/${row.id}/edit`)
  const openPrint = async (row) => {
    try {
      const res = await salesReturnsApi.jewelryPrint(row.id)
      if (res.data?.success) { setPrintingPayload(res.data.data); setPrintOpen(true); return }
    } catch {}
    setPrintingPayload({ invoice: row, printed_by: session?.name || '' }); setPrintOpen(true)
  }
  const onDelete = async (row) => {
    try {
      const res = await salesReturnsApi.jewelryDelete(row.id)
      if (res.data?.success) { notify.success('تم الحذف'); fetchData() } else notify.error('فشل الحذف')
    } catch (e) { notify.error('فشل الحذف') }
  }

  const columns = useMemo(() => buildSalesReturnColumns({ docName: 'مرتجع مصاغ', showMaking: true, onEdit: openEdit, onDelete, onView: openEdit, onPrint: openPrint }), [filters, session?.name])

  return (
    <div className="page-container-pad">
      <Card>
        <div className="page-header-banner">مرتجع مبيعات المصاغ</div>
        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          <Col xs={12} md={6}><Select allowClear showSearch optionFilterProp="label" placeholder="العميل" style={{ width: '100%' }} value={filters.contact_id} onChange={(v) => setFilters({ ...filters, contact_id: v })} options={contacts.map((c) => ({ value: c.id, label: c.name }))} /></Col>
          <Col xs={12} md={6}><Select allowClear placeholder="المخزن" style={{ width: '100%' }} value={filters.store_id} onChange={(v) => setFilters({ ...filters, store_id: v })} options={stores.map((s) => ({ value: s.id, label: s.name }))} /></Col>
          <Col xs={12} md={4}><DatePicker style={{ width: '100%' }} value={filters.from_date ? dayjs(filters.from_date) : null} onChange={(d) => setFilters({ ...filters, from_date: d ? d.format('YYYY-MM-DD') : undefined })} /></Col>
          <Col xs={12} md={4}><DatePicker style={{ width: '100%' }} value={filters.to_date ? dayjs(filters.to_date) : null} onChange={(d) => setFilters({ ...filters, to_date: d ? d.format('YYYY-MM-DD') : undefined })} /></Col>
          <Col xs={24} md={4}><Button icon={<ClearOutlined />} onClick={() => setFilters({ branch_id: session?.branch_id, from_date: today.startOf('month').format('YYYY-MM-DD'), to_date: today.format('YYYY-MM-DD') })} block danger>مسح</Button></Col>
        </Row>
        <Row gutter={[10, 10]} style={{ marginBottom: 18 }}>
          <Col xs={12} md={6}><div style={{ background: '#fffdf6', border: '1px solid #e6c35c', padding: 10, borderRadius: 8 }}><span style={{ fontSize: 12, color: '#555' }}>إجمالي الوزن</span><div style={{ fontSize: 17, fontWeight: 900, color: '#b8860b' }}>{fmtWeight(summary?.total_weight)} جم</div></div></Col>
          <Col xs={12} md={6}><div style={{ background: '#fef9e7', border: '1px solid #e6c35c', padding: 10, borderRadius: 8 }}><span style={{ fontSize: 12, color: '#555' }}>الوزن المعاير</span><div style={{ fontSize: 17, fontWeight: 900, color: '#8f6200' }}>{fmtWeight(summary?.total_gross_weight)} جم</div></div></Col>
          <Col xs={12} md={6}><div style={{ background: '#fffdf6', border: '1px solid #d4a017', padding: 10, borderRadius: 8 }}><span style={{ fontSize: 12, color: '#555' }}>إجمالي الأجور</span><div style={{ fontSize: 17, fontWeight: 900, color: '#7a5d00', display: 'flex', gap: 4 }}>{fmtMoney(summary?.total_making)} <RiyalIcon width={15} height={15}/></div></div></Col>
          <Col xs={24} md={6}><div style={{ background: '#f6ffed', border: '1px solid #95de64', padding: 10, borderRadius: 8 }}><span style={{ fontSize: 12, color: '#555' }}>القيمة الإجمالية</span><div style={{ fontSize: 17, fontWeight: 900, color: '#389e0d', display: 'flex', gap: 4 }}>{fmtMoney(summary?.total_amount)} <RiyalIcon width={15} height={15}/></div></div></Col>
        </Row>
        <DataTable title="مرتجع مصاغ" columns={columns} data={data} loading={loading} searchable showReload onReload={fetchData} extraActions={<button onClick={openCreate} style={{ background: 'linear-gradient(135deg, #d4a017, #b8860b)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 600, cursor: 'pointer' }}>إضافة مرتجع مصاغ</button>} />
      </Card>
      <SalesInvoicePrint open={printOpen} onClose={() => setPrintOpen(false)} payload={printingPayload} />
    </div>
  )
}