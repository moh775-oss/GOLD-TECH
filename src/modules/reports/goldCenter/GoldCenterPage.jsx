import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Card, Row, Col, Segmented, Tag, Space, Table,
  Alert, Button, DatePicker, Select
} from 'antd'
import { 
  ClearOutlined, ReloadOutlined, GoldOutlined, 
  CheckCircleOutlined, SwapOutlined, WarningOutlined,
  InboxOutlined
} from '@ant-design/icons'
import * as echarts from 'echarts'
import dayjs from 'dayjs'
import { goldCenterApi } from './goldCenterApi.jsx'
import notify from '../../../lib/notify.jsx'
import { useAuth } from '../../../contexts/AuthContext.jsx'
import './GoldCenter.css' 

const { Option } = Select

// مكون الرسم البياني
function EChartBox({ option, height = 260 }) {
  const containerRef = useRef(null)
  const chartRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current) return
    const instance = echarts.init(containerRef.current)
    chartRef.current = instance

    const handleResize = () => instance.resize()
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      instance.dispose()
    }
  }, [])

  useEffect(() => {
    if (chartRef.current && option) {
      chartRef.current.setOption(option, true)
    }
  }, [option])

  return <div ref={containerRef} style={{ width: '100%', height }} />
}

// مكون الكارت الأنيق
function ElegantKpiCard({ title, value, precision = 0, suffix, icon, accent, delay = 0, extra }) {
  return (
    <div
      className="gc-kpi-card"
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 16,
        padding: '16px 20px',
        background: `linear-gradient(135deg, ${accent.bg1} 0%, ${accent.bg2} 100%)`,
        border: `1px solid ${accent.border}`,
        boxShadow: `0 8px 24px ${accent.shadow}`,
        animation: `gcFadeUp 0.6s ${delay}s both`,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          style={{
            display: 'inline-flex', width: 36, height: 36, borderRadius: 10,
            alignItems: 'center', justifyContent: 'center',
            background: accent.iconBg, color: accent.iconColor, fontSize: 18,
            boxShadow: `0 4px 10px ${accent.shadow}`,
          }}
        >
          {icon}
        </span>
        <span style={{ color: '#64748b', fontSize: 13, fontWeight: 700 }}>{title}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 26, fontWeight: 900, color: accent.text }}>
          {Number(value || 0).toFixed(precision)}
        </span>
        {suffix && <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>{suffix}</span>}
        {extra}
      </div>
    </div>
  )
}

// مكون الحالة الفارغة للجداول
const CustomEmpty = () => (
  <div className="gc-empty-wrapper">
    <div className="gc-empty-icon">
      <InboxOutlined />
    </div>
    <div className="gc-empty-title">لا توجد بيانات حالياً</div>
    <div className="gc-empty-desc">لم يتم العثور على أي عمليات تطابق الفلاتر التي قمت بتحديدها.</div>
  </div>
)

const fmtWeight = (v) => `${Number(v || 0).toFixed(3)} جم`
const fmtMoney = (v) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function GoldCenterPage() {
  const { session } = useAuth()
  
  const [mode, setMode] = useState('all')
  const [filters, setFilters] = useState({ from: undefined, to: undefined })
  const [karatFilter, setKaratFilter] = useState('all')
  const [sortBy, setSortBy] = useState('required')
  const [quickPeriod, setQuickPeriod] = useState('all')
  
  const [loading, setLoading] = useState(false)
  const [payload, setPayload] = useState({
    summary: {},
    by_karat: [],
    operations: [],
    available_karats: [],
  })

  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const params = { company_id: session?.company_id, branch_id: session?.branch_id, mode }
      if (filters.from) params.date_from = filters.from
      if (filters.to) params.date_to = filters.to

      const res = await goldCenterApi.getDashboard(params)
      if (res.data?.success && res.data?.data) {
        setPayload(res.data.data)
      } else {
        notify.error(res.data?.message || 'تعذر تحميل البيانات')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'حدث خطأ أثناء جلب البيانات')
    } finally {
      setLoading(false)
    }
  }, [session?.company_id, session?.branch_id, mode, filters.from, filters.to])

  useEffect(() => { fetchDashboard() }, [fetchDashboard])

  const availableKarats = payload.available_karats || []
  const karatList = payload.by_karat || []
  const operations = payload.operations || []

  const displayedKarats = useMemo(() => {
    let list = [...karatList]
    if (karatFilter !== 'all') {
      list = list.filter((k) => String(k.karat_id) === String(karatFilter))
    }
    const sorters = {
      required: (a, b) => Number(b.required_weight) - Number(a.required_weight),
      covered: (a, b) => Number(b.covered_weight) - Number(a.covered_weight),
      amount: (a, b) => Number(b.total_amount) - Number(a.total_amount),
      count: (a, b) => Number(b.count) - Number(a.count),
    }
    return list.sort(sorters[sortBy] || sorters.required)
  }, [karatList, karatFilter, sortBy])

  const displayedOperations = useMemo(() => {
    if (karatFilter === 'all') return operations
    return operations.filter((o) => String(o.karat_id) === String(karatFilter))
  }, [operations, karatFilter])

  const currentSummary = useMemo(() => {
    if (karatFilter === 'all') return payload.summary || {}
    const req = displayedKarats.reduce((acc, k) => acc + Number(k.required_weight || 0), 0)
    const cov = displayedKarats.reduce((acc, k) => acc + Number(k.covered_weight || 0), 0)
    const amt = displayedKarats.reduce((acc, k) => acc + Number(k.total_amount || 0), 0)
    const cnt = displayedKarats.reduce((acc, k) => acc + Number(k.count || 0), 0)
    const sW = displayedOperations.filter((o) => o.source_type === 'sales').reduce((acc, o) => acc + Number(o.weight || 0), 0)
    const pW = displayedOperations.filter((o) => o.source_type === 'purchases').reduce((acc, o) => acc + Number(o.weight || 0), 0)

    return {
      required_weight: req,
      covered_weight: cov,
      remaining_weight: Math.max(req, 0),
      total_amount: amt,
      operations_count: cnt,
      overdue_count: payload.summary?.overdue_count || 0, 
      sales_weight: sW,
      purchase_weight: pW,
    }
  }, [karatFilter, payload.summary, displayedKarats, displayedOperations])

  const resetFilters = () => {
    setFilters({ from: undefined, to: undefined })
    setKaratFilter('all')
    setSortBy('required')
    setQuickPeriod('all')
  }

  const hasFilters = filters.from || filters.to || karatFilter !== 'all' || sortBy !== 'required' || quickPeriod !== 'all'

  // تعديل الرسم البياني ليعرض المحور حتى لو كانت البيانات صفر
  const karatChartOption = useMemo(() => {
    const labels = displayedKarats.map((k) => k.karat_name)
    const reqData = displayedKarats.map((k) => Number(Number(k.required_weight || 0).toFixed(3)))
    const covData = displayedKarats.map((k) => Number(Number(k.covered_weight || 0).toFixed(3)))

    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['وزن مطلوب', 'وزن مغطى'], bottom: 0, icon: 'circle' },
      grid: { top: 20, left: 16, right: 16, bottom: 40, containLabel: true },
      xAxis: { type: 'category', data: labels },
      yAxis: { 
        type: 'value', 
        name: 'جم',
        min: 0,
        // إجبار المحور على الظهور بقيمة 10 كحد أقصى إذا كانت البيانات صفر
        max: (value) => (value.max === 0 ? 10 : value.max) 
      },
      series: [
        { name: 'وزن مطلوب', type: 'bar', data: reqData, itemStyle: { color: '#b8860b', borderRadius: [4, 4, 0, 0] } },
        { name: 'وزن مغطى', type: 'bar', data: covData, itemStyle: { color: '#16a34a', borderRadius: [4, 4, 0, 0] } },
      ],
    }
  }, [displayedKarats])

  const balanceChartOption = useMemo(() => {
    const salesW = Number(currentSummary.sales_weight || 0)
    const purW = Number(currentSummary.purchase_weight || 0)

    return {
      tooltip: { trigger: 'item', formatter: '{b}: {c} جم ({d}%)' },
      legend: { bottom: 0, icon: 'circle', itemGap: 20 },
      series: [
        {
          name: 'الأوزان',
          type: 'pie',
          radius: ['50%', '70%'],
          center: ['50%', '45%'],
          label: { show: false },
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          data: [
            { value: salesW, name: 'مبيعات', itemStyle: { color: '#d97706' } },
            { value: purW, name: 'مشتريات', itemStyle: { color: '#2563eb' } },
          ],
        },
      ],
    }
  }, [currentSummary.sales_weight, currentSummary.purchase_weight])

  const karatColumns = [
    { title: 'العيار', dataIndex: 'karat_name', key: 'karat_name', align: 'center', render: (val) => <Tag color="gold">{val}</Tag> },
    { title: 'الوزن المطلوب', dataIndex: 'required_weight', key: 'required_weight', align: 'center', render: (v) => <strong>{fmtWeight(v)}</strong> },
    { title: 'الوزن المغطى', dataIndex: 'covered_weight', key: 'covered_weight', align: 'center', render: (v) => <span style={{ color: '#166534' }}>{fmtWeight(v)}</span> },
    { title: 'إجمالي المبالغ', dataIndex: 'total_amount', key: 'total_amount', align: 'center', render: (v) => fmtMoney(v) },
    { title: 'العمليات', dataIndex: 'count', key: 'count', align: 'center' },
  ]

  const operationColumns = [
    { title: 'المصدر', dataIndex: 'source_label', key: 'source_label', align: 'center', render: (val, r) => <Tag color={r.source_type === 'sales' ? 'orange' : 'blue'}>{val}</Tag> },
    { title: 'رقم المستند', dataIndex: 'doc_no', key: 'doc_no', align: 'center', render: (v) => <strong>{v || '—'}</strong> },
    { title: 'العميل', dataIndex: 'contact_name', key: 'contact_name', align: 'center', render: (v) => v || '—' },
    { title: 'العيار', dataIndex: 'karat_name', key: 'karat_name', align: 'center' },
    { title: 'الوزن', dataIndex: 'weight', key: 'weight', align: 'center', render: (v) => <strong>{fmtWeight(v)}</strong> },
    { title: 'سعر الجرام', dataIndex: 'gram_price', key: 'gram_price', align: 'center', render: (v) => fmtMoney(v) },
    { title: 'الإجمالي', dataIndex: 'total_amount', key: 'total_amount', align: 'center', render: (v) => <strong>{fmtMoney(v)}</strong> },
    { title: 'التاريخ', dataIndex: 'doc_date', key: 'doc_date', align: 'center', render: (d) => (d ? dayjs(d).format('YYYY-MM-DD') : '—') },
  ]

  const accentGold = { bg1: '#fffaf0', bg2: '#fdf2d0', border: 'rgba(184,134,11,0.25)', shadow: 'rgba(184,134,11,0.15)', iconBg: 'linear-gradient(135deg,#fde68a,#f59e0b)', iconColor: '#7c2d12', text: '#78350f' }
  const accentGreen = { bg1: '#f0fdf4', bg2: '#dcfce7', border: 'rgba(22,163,74,0.25)', shadow: 'rgba(22,163,74,0.15)', iconBg: 'linear-gradient(135deg,#bbf7d0,#22c55e)', iconColor: '#14532d', text: '#14532d' }
  const accentBlue = { bg1: '#eff6ff', bg2: '#dbeafe', border: 'rgba(37,99,235,0.25)', shadow: 'rgba(37,99,235,0.15)', iconBg: 'linear-gradient(135deg,#bfdbfe,#3b82f6)', iconColor: '#1e3a8a', text: '#1e3a8a' }
  const accentAmber = { bg1: '#fffbeb', bg2: '#fef3c7', border: 'rgba(217,119,6,0.25)', shadow: 'rgba(217,119,6,0.15)', iconBg: 'linear-gradient(135deg,#fde68a,#f59e0b)', iconColor: '#7c2d12', text: '#78350f' }

  return (
    <div className="page-container-pad" style={{ direction: 'rtl' }}>
      <style>{`
        @keyframes gcFadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .gc-tabs .ant-segmented { background: #f1f5f9; border-radius: 12px; padding: 4px; }
        .gc-tabs .ant-segmented-item { border-radius: 8px !important; font-weight: 600; transition: all 0.3s; }
        .gc-tabs .ant-segmented-item-selected { background: #fff !important; color: #b8860b !important; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
        .gc-kpi-card { transition: transform 0.3s ease, box-shadow 0.3s ease; }
        .gc-kpi-card:hover { transform: translateY(-3px); box-shadow: 0 12px 30px rgba(0,0,0,0.1) !important; }
      `}</style>

      <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
        
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ margin: 0, color: '#1e293b', fontWeight: 800, fontSize: 24 }}>
            لوحة متابعة مركز الذهب
          </h2>
          <div style={{ color: '#64748b', fontSize: 14, marginTop: 4 }}>
            متابعة التزامات التغطية والتسكيرات للمبيعات والمشتريات حسب العيار
          </div>
        </div>

        <div className="gc-tabs" style={{ marginBottom: 20 }}>
          <Segmented
            block
            value={mode}
            onChange={setMode}
            options={[
              { label: 'مبيعات ومشتريات', value: 'all' },
              { label: 'المبيعات فقط', value: 'sales' },
              { label: 'المشتريات فقط', value: 'purchases' },
            ]}
          />
        </div>

        <Row gutter={[8, 8]}  style={{ marginBottom: 20 }}>
          <Col xs={12}  md={6}>
          
              <DatePicker style={{ width: '100%' }} placeholder="من تاريخ" value={filters.from ? dayjs(filters.from) : null} onChange={(d) => setFilters({ ...filters, from: d ? d.format('YYYY-MM-DD') : undefined })} />
             
          </Col>
          <Col xs={12}  md={6}>
             <DatePicker style={{ width: '100%' }} placeholder="إلى تاريخ" value={filters.to ? dayjs(filters.to) : null} onChange={(d) => setFilters({ ...filters, to: d ? d.format('YYYY-MM-DD') : undefined })} />
            
          </Col>

          {/* <Col xs={24} md={10} lg={10}>
            <Space wrap>
              <Select style={{ width: 140 }} value={karatFilter} onChange={setKaratFilter} placeholder="فلتر العيار">
                <Option value="all">كل العيارات</Option>
                {availableKarats.map((k) => <Option key={k.id} value={String(k.id)}>{k.name}</Option>)}
              </Select>

              <Select style={{ width: 140 }} value={sortBy} onChange={setSortBy} placeholder="ترتيب حسب">
                <Option value="required">الوزن المطلوب</Option>
                <Option value="covered">الوزن المغطى</Option>
                <Option value="amount">إجمالي المبالغ</Option>
                <Option value="count">عدد العمليات</Option>
              </Select>

              <Select style={{ width: 140 }} value={quickPeriod} onChange={(val) => {
                setQuickPeriod(val)
                const today = dayjs()
                if (val === 'today') setFilters({ from: today.format('YYYY-MM-DD'), to: today.format('YYYY-MM-DD') })
                else if (val === 'week') setFilters({ from: today.subtract(6, 'day').format('YYYY-MM-DD'), to: today.format('YYYY-MM-DD') })
                else if (val === 'month') setFilters({ from: today.subtract(29, 'day').format('YYYY-MM-DD'), to: today.format('YYYY-MM-DD') })
                else setFilters({ from: undefined, to: undefined })
              }}>
                <Option value="all">كل الفترات</Option>
                <Option value="today">اليوم</Option>
                <Option value="week">آخر أسبوع</Option>
                <Option value="month">آخر شهر</Option>
              </Select>
            </Space>
          </Col> */}

          <Col xs={12} md={6}  >
            <Space>
              <Button type="primary" icon={<ReloadOutlined />} onClick={fetchDashboard} loading={loading} style={{ background: '#b8860b' }}>
                تحديث
              </Button>
              {hasFilters && <Button icon={<ClearOutlined />} onClick={resetFilters} danger>مسح</Button>}
            </Space>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <ElegantKpiCard title="وزن مطلوب تغطيته" value={currentSummary.required_weight} precision={3} suffix="جم" icon={<GoldOutlined />} accent={accentGold} delay={0.05} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <ElegantKpiCard title="وزن تم تغطيته" value={currentSummary.covered_weight} precision={3} suffix="جم" icon={<CheckCircleOutlined />} accent={accentGreen} delay={0.1} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <ElegantKpiCard title="متبقي للتغطية" value={currentSummary.remaining_weight} precision={3} suffix="جم" icon={<SwapOutlined />} accent={accentBlue} delay={0.15} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <ElegantKpiCard title="عمليات التسكيرات" value={currentSummary.operations_count} icon={<WarningOutlined />} accent={accentAmber} delay={0.2} extra={Number(currentSummary.overdue_count) > 0 ? <Tag color="red" style={{ borderRadius: 6, fontWeight: 700 }}>متأخر: {currentSummary.overdue_count}</Tag> : null} />
          </Col>
        </Row>

        {/* الرسوم البيانية والإجماليات تحتها */}
        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col xs={24} lg={15}>
            <Card title="متابعة الالتزامات حسب العيار" size="small" style={{ borderRadius: 12, border: '1px solid #f1f5f9', height: '100%' }}>
              <EChartBox option={karatChartOption} height={260} />
              
              {/* إجماليات أسفل الرسم البياني */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 32, marginTop: 16, paddingTop: 12, borderTop: '1px dashed #e2e8f0' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}>إجمالي المطلوب</div>
                  <div style={{ color: '#b8860b', fontWeight: 800, fontSize: 15 }}>{fmtWeight(currentSummary.required_weight)}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}>إجمالي المغطى</div>
                  <div style={{ color: '#16a34a', fontWeight: 800, fontSize: 15 }}>{fmtWeight(currentSummary.covered_weight)}</div>
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} lg={9}>
            <Card title="توزيع الأوزان" size="small" style={{ borderRadius: 12, border: '1px solid #f1f5f9', height: '100%' }}>
              <EChartBox option={balanceChartOption} height={260} />

              {/* إجماليات أسفل الرسم الدائري */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 32, marginTop: 16, paddingTop: 12, borderTop: '1px dashed #e2e8f0' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}>المبيعات</div>
                  <div style={{ color: '#d97706', fontWeight: 800, fontSize: 15 }}>{fmtWeight(currentSummary.sales_weight)}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}>المشتريات</div>
                  <div style={{ color: '#2563eb', fontWeight: 800, fontSize: 15 }}>{fmtWeight(currentSummary.purchase_weight)}</div>
                </div>
              </div>
            </Card>
          </Col>
        </Row>
        <Alert
          style={{ marginTop: 16, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc' }}
          type="info"
          showIcon
          message={<span style={{ fontWeight: 700, color: '#1e293b' }}>التوصية التشغيلية</span>}
          description={
            <span style={{ color: '#475569', fontWeight: 500 }}>
              {displayedKarats[0]
                ? `متابعة الأوزان المفتوحة التي تحتاج إلى تغطية (الأعلى حالياً: ${displayedKarats[0].karat_name} بوزن ${fmtWeight(displayedKarats[0].required_weight)}).`
                : 'لا توجد بيانات مطابقة للفلاتر الحالية.'}
            </span>
          }
        />

        <Card title="متابعة الالتزامات حسب العيار" size="small" style={{ marginTop: 16, borderRadius: 12, border: '1px solid #f1f5f9' }}>
          <Table
            className="gc-table"
            rowKey="key"
            dataSource={displayedKarats}
            columns={karatColumns}
            loading={loading}
            pagination={{ pageSize: 10, position: ['bottomCenter'] }}
            size="middle"
            locale={{ emptyText: <CustomEmpty /> }}
          />
        </Card>

        <Card title="سجل عمليات التسكيرات" size="small" style={{ marginTop: 16, borderRadius: 12, border: '1px solid #f1f5f9' }}>
          <Table
            className="gc-table"
            rowKey="uid"
            dataSource={displayedOperations}
            columns={operationColumns}
            loading={loading}
            pagination={{ pageSize: 10, position: ['bottomCenter'] }}
            size="middle"
            locale={{ emptyText: <CustomEmpty /> }}
          />
        </Card>

        
      </Card>
    </div>
  )
}