import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Card, Row, Col, Segmented, Tag, Space, Table,
  Alert, Button, DatePicker, Select
} from 'antd'
import {
  ClearOutlined, ReloadOutlined, GoldOutlined,
  CheckCircleOutlined, SwapOutlined, WarningOutlined,
  InboxOutlined, BarChartOutlined
} from '@ant-design/icons'
import * as echarts from 'echarts'
import dayjs from 'dayjs'
import { goldCenterApi } from './goldCenterApi.jsx'
import notify from '../../../lib/notify.jsx'
import { useAuth } from '../../../contexts/AuthContext.jsx'
import './GoldCenter.css'

const { Option } = Select

const DEFAULT_START_OF_YEAR = dayjs().startOf('year').format('YYYY-MM-DD')
const DEFAULT_TODAY = dayjs().format('YYYY-MM-DD')

// مكون الرسم البياني مع استجابة تلقائية لتغير حجم الشاشة
function EChartBox({ option, height = 250 }) {
  const containerRef = useRef(null)
  const chartRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current) return
    const instance = echarts.init(containerRef.current)
    chartRef.current = instance

    const observer = new ResizeObserver(() => {
      instance.resize()
    })
    observer.observe(containerRef.current)

    const handleResize = () => instance.resize()
    window.addEventListener('resize', handleResize)

    return () => {
      observer.disconnect()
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
        background: `linear-gradient(135deg, ${accent.bg1} 0%, ${accent.bg2} 100%)`,
        border: `1px solid ${accent.border}`,
        boxShadow: `0 8px 24px ${accent.shadow}`,
        animation: `gcFadeUp 0.55s ${delay}s both`,
      }}
    >
      <div className="gc-kpi-header">
        <span
          className="gc-kpi-icon"
          style={{
            background: accent.iconBg,
            color: accent.iconColor,
            boxShadow: `0 4px 10px ${accent.shadow}`,
          }}
        >
          {icon}
        </span>
        <span className="gc-kpi-title">{title}</span>
      </div>
      <div className="gc-kpi-value-row">
        <span className="gc-kpi-value" style={{ color: accent.text }}>
          {Number(value || 0).toFixed(precision)}
        </span>
        {suffix && <span className="gc-kpi-suffix">{suffix}</span>}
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
    <div className="gc-empty-desc">لم يتم العثور على أي عمليات ضمن الفترة أو الفلاتر المحددة.</div>
  </div>
)

const fmtWeight = (v) => `${Number(v || 0).toFixed(3)} جم`
const fmtMoney = (v) =>
  Number(v || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export default function GoldCenterPage() {
  const { session } = useAuth()

  const [mode, setMode] = useState('all')
  const [filters, setFilters] = useState({
    from: DEFAULT_START_OF_YEAR,
    to: DEFAULT_TODAY,
  })
  const [karatFilter, setKaratFilter] = useState('all')
  const [sortBy, setSortBy] = useState('required')
  const [quickPeriod, setQuickPeriod] = useState('ytd')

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
      const params = {
        company_id: session?.company_id,
        branch_id: session?.branch_id,
        mode,
      }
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

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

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
    const sW = displayedOperations
      .filter((o) => o.source_type === 'sales')
      .reduce((acc, o) => acc + Number(o.weight || 0), 0)
    const pW = displayedOperations
      .filter((o) => o.source_type === 'purchases')
      .reduce((acc, o) => acc + Number(o.weight || 0), 0)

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
    setFilters({
      from: DEFAULT_START_OF_YEAR,
      to: DEFAULT_TODAY,
    })
    setKaratFilter('all')
    setSortBy('required')
    setQuickPeriod('ytd')
  }

  const hasFilters =
    filters.from !== DEFAULT_START_OF_YEAR ||
    filters.to !== DEFAULT_TODAY ||
    karatFilter !== 'all' ||
    sortBy !== 'required' ||
    quickPeriod !== 'ytd'

  const hasKaratData = displayedKarats.length > 0

  // شرائح العيارات الأنيقة عندما لا توجد بيانات فعلية لمتابعة الالتزامات
  const fallbackKarats = useMemo(() => {
    if (availableKarats.length > 0) {
      return availableKarats.map((k, idx) => ({
        key: k.id ?? k.karat_id ?? idx,
        karat_name: k.name ?? k.karat_name ?? `عيار ${idx + 1}`,
        required_weight: 0,
        covered_weight: 0,
      }))
    }
    return [
      { key: '24', karat_name: 'عيار 24', required_weight: 0, covered_weight: 0 },
      { key: '22', karat_name: 'عيار 22', required_weight: 0, covered_weight: 0 },
      { key: '21', karat_name: 'عيار 21', required_weight: 0, covered_weight: 0 },
      { key: '18', karat_name: 'عيار 18', required_weight: 0, covered_weight: 0 },
    ]
  }, [availableKarats])

  const karatChartOption = useMemo(() => {
    const source = hasKaratData ? displayedKarats : fallbackKarats
    const labels = source.map((k) => k.karat_name)
    const reqData = source.map((k) => Number(Number(k.required_weight || 0).toFixed(3)))
    const covData = source.map((k) => Number(Number(k.covered_weight || 0).toFixed(3)))

    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['وزن مطلوب', 'وزن مغطى'], bottom: 0, icon: 'circle' },
      grid: { top: 22, left: 12, right: 12, bottom: 42, containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { fontSize: 11, color: '#475569' },
      },
      yAxis: {
        type: 'value',
        name: 'جم',
        nameTextStyle: { fontSize: 11, color: '#64748b' },
        axisLabel: { fontSize: 11, color: '#64748b' },
        min: 0,
        max: (value) => (value.max === 0 ? 10 : value.max),
      },
      series: [
        {
          name: 'وزن مطلوب',
          type: 'bar',
          barMaxWidth: 26,
          data: reqData,
          itemStyle: {
            color: hasKaratData ? '#b8860b' : 'rgba(184, 134, 11, 0.28)',
            borderRadius: [6, 6, 0, 0],
          },
        },
        {
          name: 'وزن مغطى',
          type: 'bar',
          barMaxWidth: 26,
          data: covData,
          itemStyle: {
            color: hasKaratData ? '#16a34a' : 'rgba(22, 163, 74, 0.28)',
            borderRadius: [6, 6, 0, 0],
          },
        },
      ],
    }
  }, [hasKaratData, displayedKarats, fallbackKarats])

  const balanceChartOption = useMemo(() => {
    const salesW = Number(currentSummary.sales_weight || 0)
    const purW = Number(currentSummary.purchase_weight || 0)
    const isEmpty = salesW === 0 && purW === 0

    return {
      tooltip: {
        trigger: 'item',
        formatter: (p) => (isEmpty ? `${p.name}: 0.000 جم` : `${p.name}: ${p.value} جم (${p.percent}%)`),
      },
      legend: { bottom: 0, icon: 'circle', itemGap: 20 },
      series: [
        {
          name: 'الأوزان',
          type: 'pie',
          radius: ['52%', '72%'],
          center: ['50%', '45%'],
          label: { show: false },
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          data: isEmpty
            ? [
                { value: 50, name: 'مبيعات', itemStyle: { color: 'rgba(217, 119, 6, 0.22)' } },
                { value: 50, name: 'مشتريات', itemStyle: { color: 'rgba(37, 99, 235, 0.22)' } },
              ]
            : [
                { value: salesW, name: 'مبيعات', itemStyle: { color: '#d97706' } },
                { value: purW, name: 'مشتريات', itemStyle: { color: '#2563eb' } },
              ],
        },
      ],
    }
  }, [currentSummary.sales_weight, currentSummary.purchase_weight])

  const karatColumns = [
    {
      title: 'العيار',
      dataIndex: 'karat_name',
      key: 'karat_name',
      align: 'center',
      width: 90,
      render: (val) => <Tag color="gold">{val}</Tag>,
    },
    {
      title: 'الوزن المطلوب',
      dataIndex: 'required_weight',
      key: 'required_weight',
      align: 'center',
      width: 130,
      render: (v) => <strong>{fmtWeight(v)}</strong>,
    },
    {
      title: 'الوزن المغطى',
      dataIndex: 'covered_weight',
      key: 'covered_weight',
      align: 'center',
      width: 130,
      render: (v) => <span style={{ color: '#166534', fontWeight: 600 }}>{fmtWeight(v)}</span>,
    },
    {
      title: 'إجمالي المبالغ',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'center',
      width: 145,
      render: (v) => fmtMoney(v),
    },
    {
      title: 'العمليات',
      dataIndex: 'count',
      key: 'count',
      align: 'center',
      width: 95,
    },
  ]

  const operationColumns = [
    {
      title: 'المصدر',
      dataIndex: 'source_label',
      key: 'source_label',
      align: 'center',
      width: 100,
      render: (val, r) => (
        <Tag color={r.source_type === 'sales' ? 'orange' : 'blue'}>{val}</Tag>
      ),
    },
    {
      title: 'رقم المستند',
      dataIndex: 'doc_no',
      key: 'doc_no',
      align: 'center',
      width: 110,
      render: (v) => <strong>{v || '—'}</strong>,
    },
    {
      title: 'العميل',
      dataIndex: 'contact_name',
      key: 'contact_name',
      align: 'center',
      width: 140,
      render: (v) => v || '—',
    },
    {
      title: 'العيار',
      dataIndex: 'karat_name',
      key: 'karat_name',
      align: 'center',
      width: 95,
    },
    {
      title: 'الوزن',
      dataIndex: 'weight',
      key: 'weight',
      align: 'center',
      width: 125,
      render: (v) => <strong>{fmtWeight(v)}</strong>,
    },
    {
      title: 'سعر الجرام',
      dataIndex: 'gram_price',
      key: 'gram_price',
      align: 'center',
      width: 125,
      render: (v) => fmtMoney(v),
    },
    {
      title: 'الإجمالي',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'center',
      width: 145,
      render: (v) => <strong>{fmtMoney(v)}</strong>,
    },
    {
      title: 'التاريخ',
      dataIndex: 'doc_date',
      key: 'doc_date',
      align: 'center',
      width: 120,
      render: (d) => (d ? dayjs(d).format('YYYY-MM-DD') : '—'),
    },
  ]

  const accentGold = {
    bg1: '#fffaf0',
    bg2: '#fdf2d0',
    border: 'rgba(184,134,11,0.25)',
    shadow: 'rgba(184,134,11,0.15)',
    iconBg: 'linear-gradient(135deg,#fde68a,#f59e0b)',
    iconColor: '#7c2d12',
    text: '#78350f',
  }
  const accentGreen = {
    bg1: '#f0fdf4',
    bg2: '#dcfce7',
    border: 'rgba(22,163,74,0.25)',
    shadow: 'rgba(22,163,74,0.15)',
    iconBg: 'linear-gradient(135deg,#bbf7d0,#22c55e)',
    iconColor: '#14532d',
    text: '#14532d',
  }
  const accentBlue = {
    bg1: '#eff6ff',
    bg2: '#dbeafe',
    border: 'rgba(37,99,235,0.25)',
    shadow: 'rgba(37,99,235,0.15)',
    iconBg: 'linear-gradient(135deg,#bfdbfe,#3b82f6)',
    iconColor: '#1e3a8a',
    text: '#1e3a8a',
  }
  const accentAmber = {
    bg1: '#fffbeb',
    bg2: '#fef3c7',
    border: 'rgba(217,119,6,0.25)',
    shadow: 'rgba(217,119,6,0.15)',
    iconBg: 'linear-gradient(135deg,#fde68a,#f59e0b)',
    iconColor: '#7c2d12',
    text: '#78350f',
  }

  return (
    <div className="page-container-pad gc-page" style={{ direction: 'rtl' }}>
      <Card bordered={false} className="gc-main-card">
        <div className="gc-header">
          <h2 className="gc-title">لوحة متابعة مركز الذهب</h2>
          <div className="gc-subtitle">
            متابعة التزامات التغطية والتسكيرات للمبيعات والمشتريات حسب العيار
          </div>
        </div>

        <div className="gc-tabs">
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

        <Row gutter={[8, 8]} className="gc-filters-row">
          <Col xs={12} md={5}>
            <DatePicker
              style={{ width: '100%' }}
              placeholder="من تاريخ"
              value={filters.from ? dayjs(filters.from) : null}
              onChange={(d) => {
                setQuickPeriod('custom')
                setFilters((prev) => ({ ...prev, from: d ? d.format('YYYY-MM-DD') : undefined }))
              }}
            />
          </Col>
          <Col xs={12} md={5}>
            <DatePicker
              style={{ width: '100%' }}
              placeholder="إلى تاريخ"
              value={filters.to ? dayjs(filters.to) : null}
              onChange={(d) => {
                setQuickPeriod('custom')
                setFilters((prev) => ({ ...prev, to: d ? d.format('YYYY-MM-DD') : undefined }))
              }}
            />
          </Col>
          {/* {availableKarats.length > 0 && (
            <Col xs={12} md={5}>
              <Select
                style={{ width: '100%' }}
                value={karatFilter}
                onChange={setKaratFilter}
                placeholder="العيار"
              >
                <Option value="all">كل العيارات</Option>
                {availableKarats.map((k) => (
                  <Option key={k.id ?? k.karat_id} value={String(k.id ?? k.karat_id)}>
                    {k.name ?? k.karat_name}
                  </Option>
                ))}
              </Select>
            </Col>
          )}

          <Col xs={24} md={6}>
            <Space wrap>
              <Button
                type="primary"
                icon={<ReloadOutlined />}
                onClick={fetchDashboard}
                loading={loading}
                style={{ background: '#b8860b', borderColor: '#b8860b' }}
              >
                تحديث
              </Button>
              {hasFilters && (
                <Button icon={<ClearOutlined />} onClick={resetFilters} danger>
                  مسح
                </Button>
              )}
            </Space>
          </Col> */}
        </Row>

        {/* الكروت: 2 في الصف على الجوال، 4 في الصف على الشاشات الكبيرة */}
        <Row gutter={[10, 10]} className="gc-kpi-row">
          <Col xs={12} sm={12} lg={6}>
            <ElegantKpiCard
              title="وزن مطلوب تغطيته"
              value={currentSummary.required_weight}
              precision={3}
              suffix="جم"
              icon={<GoldOutlined />}
              accent={accentGold}
              delay={0.04}
            />
          </Col>
          <Col xs={12} sm={12} lg={6}>
            <ElegantKpiCard
              title="وزن تم تغطيته"
              value={currentSummary.covered_weight}
              precision={3}
              suffix="جم"
              icon={<CheckCircleOutlined />}
              accent={accentGreen}
              delay={0.08}
            />
          </Col>
          <Col xs={12} sm={12} lg={6}>
            <ElegantKpiCard
              title="متبقي للتغطية"
              value={currentSummary.remaining_weight}
              precision={3}
              suffix="جم"
              icon={<SwapOutlined />}
              accent={accentBlue}
              delay={0.12}
            />
          </Col>
          <Col xs={12} sm={12} lg={6}>
            <ElegantKpiCard
              title="عمليات التسكيرات"
              value={currentSummary.operations_count}
              icon={<WarningOutlined />}
              accent={accentAmber}
              delay={0.16}
              extra={
                Number(currentSummary.overdue_count) > 0 ? (
                  <Tag color="red" style={{ borderRadius: 6, fontWeight: 700, fontSize: 10 }}>
                    متأخر: {currentSummary.overdue_count}
                  </Tag>
                ) : null
              }
            />
          </Col>
        </Row>

        {/* الرسوم البيانية والإجماليات */}
        <Row gutter={[12, 12]} style={{ marginTop: 14 }}>
          <Col xs={24} lg={15}>
            <Card
              title={
                <span className="gc-chart-card-title">
                  <BarChartOutlined style={{ color: '#b8860b', marginLeft: 6 }} />
                  متابعة الالتزامات حسب العيار
                </span>
              }
              size="small"
              className="gc-sub-card"
            >
              {!hasKaratData && (
                <div className="gc-idle-banner">
                  <span className="gc-idle-badge">لا توجد التزامات نشطة في هذه الفترة</span>
                  <div className="gc-idle-karats">
                    {fallbackKarats.map((item) => (
                      <span key={item.key} className="gc-idle-chip">
                        {item.karat_name}: <strong>0.000 جم</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <EChartBox option={karatChartOption} height={hasKaratData ? 250 : 210} />

              <div className="gc-chart-summary">
                <div>
                  <div className="gc-chart-summary-label">إجمالي المطلوب</div>
                  <div className="gc-chart-summary-val" style={{ color: '#b8860b' }}>
                    {fmtWeight(currentSummary.required_weight)}
                  </div>
                </div>
                <div>
                  <div className="gc-chart-summary-label">إجمالي المغطى</div>
                  <div className="gc-chart-summary-val" style={{ color: '#16a34a' }}>
                    {fmtWeight(currentSummary.covered_weight)}
                  </div>
                </div>
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={9}>
            <Card title="توزيع الأوزان" size="small" className="gc-sub-card">
              <EChartBox option={balanceChartOption} height={240} />

              <div className="gc-chart-summary">
                <div>
                  <div className="gc-chart-summary-label">المبيعات</div>
                  <div className="gc-chart-summary-val" style={{ color: '#d97706' }}>
                    {fmtWeight(currentSummary.sales_weight)}
                  </div>
                </div>
                <div>
                  <div className="gc-chart-summary-label">المشتريات</div>
                  <div className="gc-chart-summary-val" style={{ color: '#2563eb' }}>
                    {fmtWeight(currentSummary.purchase_weight)}
                  </div>
                </div>
              </div>
            </Card>
          </Col>
        </Row>

        <Alert
          className="gc-alert"
          type="info"
          showIcon
          message={<span style={{ fontWeight: 700, color: '#1e293b' }}>التوصية التشغيلية</span>}
          description={
            <span style={{ color: '#475569', fontWeight: 500 }}>
              {displayedKarats[0]
                ? `متابعة الأوزان المفتوحة التي تحتاج إلى تغطية (الأعلى حالياً: ${displayedKarats[0].karat_name} بوزن ${fmtWeight(displayedKarats[0].required_weight)}).`
                : 'جميع التزامات التغطية متزنة ولا توجد أوزان متأخرة أو مفتوحة خلال الفترة المحددة.'}
            </span>
          }
        />

        <Card title="متابعة الالتزامات حسب العيار" size="small" className="gc-table-card">
          <Table
            className="gc-table"
            rowKey={(r) => r.key ?? r.karat_id ?? r.karat_name}
            dataSource={displayedKarats}
            columns={karatColumns}
            loading={loading}
            scroll={{ x: 600 }}
            pagination={{ pageSize: 10, position: ['bottomCenter'] }}
            size="middle"
            locale={{ emptyText: <CustomEmpty /> }}
          />
        </Card>

        <Card title="سجل عمليات التسكيرات" size="small" className="gc-table-card">
          <Table
            className="gc-table"
            rowKey={(r, idx) => r.uid ?? r.id ?? `${r.doc_no || 'row'}-${idx}`}
            dataSource={displayedOperations}
            columns={operationColumns}
            loading={loading}
            scroll={{ x: 860 }}
            pagination={{ pageSize: 10, position: ['bottomCenter'] }}
            size="middle"
            locale={{ emptyText: <CustomEmpty /> }}
          />
        </Card>
      </Card>
    </div>
  )
}