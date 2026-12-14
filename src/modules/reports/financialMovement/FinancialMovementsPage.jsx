import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Card, Row, Col, Tag, Table, Button, DatePicker } from 'antd'
import {
  ReloadOutlined, SwapOutlined, ArrowDownOutlined, ArrowUpOutlined,
  InboxOutlined, WalletOutlined, PieChartOutlined,
  SafetyCertificateOutlined, TrophyOutlined,
  TeamOutlined, TruckOutlined, ShopOutlined,
} from '@ant-design/icons'
import * as echarts from 'echarts'
import dayjs from 'dayjs'
import { RiyalIcon } from 'riyal/react'
import { financialMovementsApi } from './financialMovementsApi'
import notify from '../../../lib/notify'
import { useAuth } from '../../../contexts/AuthContext'
import './FinancialMovement.css'

const DEFAULT_START_OF_YEAR = dayjs().startOf('year').format('YYYY-MM-DD')
const DEFAULT_TODAY = dayjs().format('YYYY-MM-DD')
const CHART_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444']
const formatCash = (val) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const formatGold = (val) => Number(val || 0).toFixed(3)

function EChartBox({ option, height = 250 }) {
  const containerRef = useRef(null)
  const chartRef = useRef(null)
  useEffect(() => {
    if (!containerRef.current) return
    const instance = echarts.init(containerRef.current)
    chartRef.current = instance
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(containerRef.current)
    return () => { observer.disconnect(); instance.dispose() }
  }, [])
  useEffect(() => {
    if (chartRef.current && option) {
      chartRef.current.clear()
      chartRef.current.setOption(option, true)
    }
  }, [option])
  return <div ref={containerRef} style={{ width: '100%', height }} />
}

function CategoryCard({ title, cash, gold, showCash, showGold, isAsset, icon, color, defaultKarat = '24', delay = 0 }) {
  const renderAmount = (val, type) => {
    const absVal = Math.abs(val || 0)
    if (absVal === 0) {
      if (type === 'cash') {
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            0.00 <RiyalIcon width={13} height={13} />
          </span>
        )
      }
      return <span>0.000 جرام عيار {defaultKarat}</span>
    }
    const isDebit = (isAsset && val >= 0) || (!isAsset && val < 0)
    const debitCredit = isDebit ? 'مدين' : 'دائن'
    const lehAlaih = isDebit ? 'عليه' : 'له'
    const badgeColor = isDebit ? '#0284c7' : '#d97706'
    const badgeBg = isDebit ? '#f0f9ff' : '#fffbeb'
    if (type === 'cash') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span>{absVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <RiyalIcon width={13} height={13} />
          <span style={{ fontSize: 11, fontWeight: 800, color: badgeColor, background: badgeBg, padding: '2px 8px', borderRadius: 999 }}>
            {debitCredit} ({lehAlaih})
          </span>
        </span>
      )
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <span>{absVal.toFixed(3)} جرام عيار {defaultKarat}</span>
        <span style={{ fontSize: 11, fontWeight: 800, color: badgeColor, background: badgeBg, padding: '2px 8px', borderRadius: 999 }}>
          {debitCredit} ({lehAlaih})
        </span>
      </span>
    )
  }

  return (
    <div
      style={{
        background: `linear-gradient(180deg, ${color}08 0%, #ffffff 42%)`,
        borderRadius: 16,
        boxShadow: `0 10px 26px -12px ${color}35`,
        border: `1px solid ${color}26`,
        borderTop: `4px solid ${color}`,
        padding: '18px 20px',
        animation: `fmFadeUp 0.55s ${delay}s both`,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ background: `${color}16`, color: color, width: 38, height: 38, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
            {icon}
          </div>
          <span style={{ fontSize: 16, fontWeight: 900, color: '#0f172a' }}>{title}</span>
        </div>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {showCash && (
          <div style={{ background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: 12, padding: '10px 12px' }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{renderAmount(cash, 'cash')}</div>
          </div>
        )}
        {showGold && (
          <div style={{ background: '#fffcf5', border: '1px solid #fef3c7', borderRadius: 12, padding: '10px 12px' }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#92400e' }}>{renderAmount(gold, 'gold')}</div>
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryCard({ title, cashValue, goldValue, icon, accent, delay = 0, isCount = false }) {
  const numCash = Number(cashValue || 0)
  const numGold = Number(goldValue || 0)
  return (
    <div
      style={{
        background: `linear-gradient(135deg, ${accent.bg1} 0%, #ffffff 70%)`,
        border: `1px solid ${accent.border}`,
        boxShadow: `0 8px 20px -10px ${accent.shadow}`,
        borderRadius: 16,
        padding: '14px 18px',
        animation: `fmFadeUp 0.55s ${delay}s both`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        height: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 13, fontWeight: 800, color: '#334155' }}>{title}</span>
        <div style={{ background: accent.bg2, color: accent.text, width: 32, height: 32, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>
          {icon}
        </div>
      </div>
      {isCount ? (
        <div style={{ fontSize: 24, fontWeight: 900, color: accent.text, letterSpacing: '-0.02em' }}>{cashValue ?? 0}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#64748b', fontWeight: 700, background: '#f1f5f9', padding: '2px 7px', borderRadius: 6 }}>نقدي</span>
            <span style={{ fontSize: 15, fontWeight: 900, color: numCash < 0 ? '#dc2626' : accent.text, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {formatCash(Math.abs(numCash))} <RiyalIcon width={12} height={12} />
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed #e2e8f0', paddingTop: 8 }}>
            <span style={{ fontSize: 11, color: '#b45309', fontWeight: 700, background: '#fef3c7', padding: '2px 7px', borderRadius: 6 }}>ذهب</span>
            <span style={{ fontSize: 14, fontWeight: 900, color: numGold < 0 ? '#dc2626' : '#b45309' }}>
              {formatGold(Math.abs(numGold))} <span style={{ fontSize: 10 }}>جم</span>
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

const CustomEmpty = () => (
  <div style={{ padding: '44px 0', textAlign: 'center', color: '#94a3b8' }}>
    <InboxOutlined style={{ fontSize: 42, marginBottom: 10, color: '#cbd5e1' }} />
    <div style={{ fontSize: 16, fontWeight: 700 }}>لا توجد حركات مالية</div>
  </div>
)

export default function FinancialMovementsPage() {
  const { session } = useAuth()
  const [filters, setFilters] = useState({ from: DEFAULT_START_OF_YEAR, to: DEFAULT_TODAY })
  const [loading, setLoading] = useState(false)
  const [payload, setPayload] = useState({ summary: {}, categories: {}, accounts: [], default_karat: '24' })

  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const params = { company_id: session?.company_id, branch_id: session?.branch_id, mode: 'all' }
      if (filters.from) params.date_from = filters.from
      if (filters.to) params.date_to = filters.to
      const res = await financialMovementsApi.getDashboard(params)
      if (res.data?.success) setPayload(res.data.data)
      else notify.error(res.data?.message || 'تعذر تحميل البيانات')
    } catch {
      notify.error('حدث خطأ أثناء جلب البيانات')
    } finally {
      setLoading(false)
    }
  }, [session?.company_id, session?.branch_id, filters.from, filters.to])

  useEffect(() => { fetchDashboard() }, [fetchDashboard])

  const defaultKarat = String(payload.default_karat || session?.default_karat_name || '24')
  const accounts = payload.accounts || []
  const summary = payload.summary || {}
  const categories = payload.categories || {}
  const catSafes = categories.safes || { balance_cash: 0, balance_gold: 0 }
  const catStores = categories.stores || { balance_cash: 0, balance_gold: 0 }
  const catCustomers = categories.customers || { balance_cash: 0, balance_gold: 0 }
  const catSuppliers = categories.suppliers || { balance_cash: 0, balance_gold: 0 }

  const totalWeightIn = summary.total_weight_in ?? accounts.reduce((s, a) => s + Number(a.total_weight_debit || 0), 0)
  const totalWeightOut = summary.total_weight_out ?? accounts.reduce((s, a) => s + Number(a.total_weight_credit || 0), 0)
  const netWeightBalance = summary.net_weight_balance ?? (totalWeightIn - totalWeightOut)
  const top5 = useMemo(() => accounts.slice(0, 5), [accounts])

  const polarChartOption = useMemo(() => {
    if (top5.length === 0) {
      return { title: { text: 'لا توجد بيانات', left: 'center', top: 'center', textStyle: { color: '#94a3b8', fontSize: 14, fontWeight: 600 } } }
    }
    return {
      tooltip: { trigger: 'item', formatter: (params) => `${params.name}<br/>حجم الحركة: ${params.value.toLocaleString()}` },
      polar: { radius: [30, '70%'], center: ['50%', '50%'] },
      angleAxis: {
        type: 'category',
        data: top5.map((a) => a.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#475569',
          fontWeight: 700,
          fontSize: 11,
          interval: 0,
          formatter: function (value) {
            if (value.length > 12) {
              const mid = Math.ceil(value.length / 2)
              return value.slice(0, mid) + '\n' + value.slice(mid)
            }
            return value
          },
        },
      },
      radiusAxis: { show: false },
      series: [{
        type: 'bar',
        data: top5.map((a, i) => ({
          value: a.total_debit + a.total_credit,
          itemStyle: { color: CHART_COLORS[i], borderRadius: [0, 10, 10, 0], shadowBlur: 10, shadowColor: CHART_COLORS[i] + '66' },
        })),
        coordinateSystem: 'polar',
        roundCap: true,
        barWidth: 16,
      }],
    }
  }, [top5])

  const roseChartOption = useMemo(() => {
    const safesCash = accounts
      .filter((a) => a.category_key === 'safes' || a.type === 'صندوق')
      .reduce((s, a) => s + Math.abs(Number(a.balance || 0)), 0)
    const custCash = accounts
      .filter((a) => a.category_key === 'customers' || a.type === 'عميل')
      .reduce((s, a) => s + Math.abs(Number(a.balance || 0)), 0)
    const suppCash = accounts
      .filter((a) => a.category_key === 'suppliers' || a.type === 'مورد')
      .reduce((s, a) => s + Math.abs(Number(a.balance || 0)), 0)
    const storeCash = accounts
      .filter((a) => a.category_key === 'stores' || a.type === 'مخزن')
      .reduce((s, a) => s + Math.abs(Number(a.balance || 0)), 0)
    const storeGold = accounts
      .filter((a) => a.category_key === 'stores' || a.type === 'مخزن')
      .reduce((s, a) => s + Math.abs(Number(a.balance_weight || 0)), 0)

    const storeChartVal = storeCash > 0 ? storeCash : (storeGold > 0 ? storeGold : Math.abs(Number(catStores.balance_gold || 0)))

    const data = [
      { value: safesCash, name: 'صناديق', itemStyle: { color: '#3b82f6' }, meta: `${formatCash(safesCash)} ريال` },
      { value: custCash, name: 'عملاء', itemStyle: { color: '#8b5cf6' }, meta: `${formatCash(custCash)} ريال` },
      { value: suppCash, name: 'موردين', itemStyle: { color: '#f59e0b' }, meta: `${formatCash(suppCash)} ريال` },
      {
        value: storeChartVal,
        name: 'مخازن',
        itemStyle: { color: '#10b981' },
        meta: storeCash > 0 ? `${formatCash(storeCash)} ريال` : `${formatGold(storeChartVal)} جم`,
      },
    ].filter((i) => i.value > 0)

    if (data.length === 0) {
      return { title: { text: 'لا توجد أرصدة', left: 'center', top: 'center', textStyle: { color: '#94a3b8', fontSize: 14, fontWeight: 600 } } }
    }

    return {
      tooltip: {
        trigger: 'item',
        formatter: (params) => `${params.name}: ${params.data?.meta ?? params.value} (${params.percent}%)`,
      },
      legend: {
        type: 'plain',
        bottom: 0,
        left: 'center',
        width: '96%',
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 14,
        icon: 'circle',
        formatter: (name) => {
          if (name.length > 6) {
            const mid = Math.ceil(name.length / 2)
            return `${name.slice(0, mid)}\n${name.slice(mid)}`
          }
          return name
        },
        textStyle: {
          fontWeight: 700,
          color: '#475569',
          fontSize: 12,
          lineHeight: 15,
          overflow: 'none',
        },
      },
      series: [{
        type: 'pie',
        radius: ['18%', '64%'],
        center: ['50%', '40%'],
        roseType: 'area',
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: {
          show: true,
          formatter: '{b}',
          fontWeight: 700,
          fontSize: 11,
          color: '#334155',
          overflow: 'break',
        },
        labelLine: {
          show: true,
          length: 10,
          length2: 8,
        },
        data,
      }],
    }
  }, [accounts, catStores.balance_gold])

  const ringChartOption = useMemo(() => {
    const totalIn = summary.total_in || 0
    const totalOut = summary.total_out || 0
    const totalVol = totalIn + totalOut
    const net = Math.abs(summary.net_balance || 0)
    const percent = totalVol > 0 ? Math.round((net / totalVol) * 100) : 0
    const data = percent === 0
      ? [{ value: 100, itemStyle: { color: '#f1f5f9' } }]
      : [{ value: percent, itemStyle: { color: '#8b5cf6' } }, { value: 100 - percent, itemStyle: { color: '#f1f5f9' } }]
    return {
      title: {
        text: '{val|' + percent + '%}\n{label|نسبة الصافي}',
        left: 'center',
        top: 'center',
        textStyle: { rich: { val: { fontSize: 28, fontWeight: 900, color: '#1e293b', lineHeight: 35 }, label: { fontSize: 12, color: '#64748b', fontWeight: 600 } } },
      },
      series: [{ type: 'pie', radius: ['65%', '85%'], center: ['50%', '50%'], startAngle: 90, avoidLabelOverlap: false, label: { show: false }, data }],
    }
  }, [summary])

  const columns = [
    { title: 'رقم الحساب', dataIndex: 'acc_no', align: 'center', width: 100, render: (v) => <Tag color="default" style={{ fontWeight: 700, borderRadius: 6 }}>{v}</Tag> },
    { title: 'اسم الحساب', dataIndex: 'name', align: 'right', render: (v) => <span style={{ fontWeight: 800 }}>{v}</span> },
    { title: 'النوع', dataIndex: 'type', align: 'center', width: 100, render: (v) => <Tag color={v === 'صندوق' ? 'blue' : v === 'عميل' ? 'purple' : v === 'مخزن' ? 'green' : 'orange'} style={{ borderRadius: 10, fontWeight: 700 }}>{v}</Tag> },
    { title: 'مدين (دخل)', dataIndex: 'total_debit', align: 'center', width: 130, render: (v) => (v > 0 ? <span style={{ color: '#10b981', fontWeight: 800 }}>{Number(v).toLocaleString()}</span> : '') },
    { title: 'دائن (خرج)', dataIndex: 'total_credit', align: 'center', width: 130, render: (v) => (v > 0 ? <span style={{ color: '#ef4444', fontWeight: 800 }}>{Number(v).toLocaleString()}</span> : '') },
    { title: 'الرصيد', dataIndex: 'balance', align: 'center', width: 150, render: (v) => <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: v >= 0 ? '#1e293b' : '#ef4444', fontWeight: 900, background: v >= 0 ? '#f8fafc' : '#fef2f2', padding: '4px 10px', borderRadius: 8 }}>{Math.abs(v).toLocaleString()} <RiyalIcon width={12} height={12} /></div> },
    { title: 'وزن مدين', dataIndex: 'total_weight_debit', align: 'center', width: 110, render: (v) => (v > 0 ? <span style={{ color: '#b45309', fontWeight: 800 }}>{Number(v).toFixed(3)}</span> : '') },
    { title: 'وزن دائن', dataIndex: 'total_weight_credit', align: 'center', width: 110, render: (v) => (v > 0 ? <span style={{ color: '#9a3412', fontWeight: 800 }}>{Number(v).toFixed(3)}</span> : '') },
    { title: 'رصيد الوزن', dataIndex: 'balance_weight', align: 'center', width: 120, render: (v) => <span style={{ fontWeight: 900, color: Number(v) >= 0 ? '#b45309' : '#dc2626' }}>{Number(v || 0).toFixed(3)} جم</span> },
  ]

  const accentGreen = { bg1: '#ecfdf5', bg2: '#d1fae5', border: 'rgba(16,185,129,0.25)', shadow: 'rgba(16,185,129,0.14)', text: '#065f46' }
  const accentRed = { bg1: '#fef2f2', bg2: '#fee2e2', border: 'rgba(239,68,68,0.25)', shadow: 'rgba(239,68,68,0.14)', text: '#991b1b' }
  const accentPurple = { bg1: '#f5f3ff', bg2: '#ede9fe', border: 'rgba(139,92,246,0.25)', shadow: 'rgba(139,92,246,0.14)', text: '#5b21b6' }
  const accentBlue = { bg1: '#eff6ff', bg2: '#dbeafe', border: 'rgba(59,130,246,0.25)', shadow: 'rgba(59,130,246,0.14)', text: '#1e40af' }

  return (
    <div className="fm-page">
      <Card bordered={false} className="fm-main-card">
        <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
          <Col xs={24} md={12}>
            <h2 style={{ margin: 0, fontWeight: 900, color: '#0f172a', fontSize: 22 }}>مركز الحركة المالية</h2>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
              نظرة شاملة على أرصدة الحركة المالية
            </div>
          </Col>
          <Col xs={24} md={12} style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <DatePicker style={{ width: 140 }} value={filters.from ? dayjs(filters.from) : null} onChange={(d) => setFilters({ ...filters, from: d ? d.format('YYYY-MM-DD') : undefined })} />
            <span style={{ color: '#94a3b8' }}>إلى</span>
            <DatePicker style={{ width: 140 }} value={filters.to ? dayjs(filters.to) : null} onChange={(d) => setFilters({ ...filters, to: d ? d.format('YYYY-MM-DD') : undefined })} />
          </Col>
        </Row>
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12} lg={6}>
            <CategoryCard title="الصناديق" cash={catSafes.balance_cash} showCash={true} showGold={false} isAsset={true} icon={<WalletOutlined />} color="#3b82f6" defaultKarat={defaultKarat} delay={0.05} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <CategoryCard title="المخازن" gold={catStores.balance_gold} showCash={false} showGold={true} isAsset={true} icon={<ShopOutlined />} color="#d97706" defaultKarat={defaultKarat} delay={0.1} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <CategoryCard title="العملاء" cash={catCustomers.balance_cash} gold={catCustomers.balance_gold} showCash={true} showGold={true} isAsset={true} icon={<TeamOutlined />} color="#ea580c" defaultKarat={defaultKarat} delay={0.15} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <CategoryCard title="الموردين" cash={catSuppliers.balance_cash} gold={catSuppliers.balance_gold} showCash={true} showGold={true} isAsset={false} icon={<TruckOutlined />} color="#16a34a" defaultKarat={defaultKarat} delay={0.2} />
          </Col>
        </Row>
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} lg={6}>
            <SummaryCard title="إجمالي الداخل" cashValue={summary.total_in} goldValue={totalWeightIn} icon={<ArrowDownOutlined />} accent={accentGreen} delay={0.25} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <SummaryCard title="إجمالي الخارج" cashValue={summary.total_out} goldValue={totalWeightOut} icon={<ArrowUpOutlined />} accent={accentRed} delay={0.3} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <SummaryCard title="صافي الحركة" cashValue={summary.net_balance} goldValue={netWeightBalance} icon={<SwapOutlined />} accent={accentBlue} delay={0.35} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <SummaryCard title="عدد الحسابات النشطة" cashValue={summary.count} icon={<WalletOutlined />} accent={accentPurple} delay={0.4} isCount={true} />
          </Col>
        </Row>
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} md={12} lg={8}>
            <Card bordered={false} className="fm-sub-card" title={<span className="fm-chart-card-title"><TrophyOutlined style={{ color: '#f59e0b' }} /> أعلى 5 حسابات حركة</span>} styles={{ body: { padding: '12px 16px' } }}>
              <EChartBox option={polarChartOption} height={220} />
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {top5.map((acc, idx) => (
                  <div key={acc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid #f1f5f9' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: CHART_COLORS[idx] }} />
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#475569', maxWidth: 110, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={acc.name}>{acc.name}</span>
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 4 }}>
                      {(acc.total_debit + acc.total_credit).toLocaleString()} <RiyalIcon width={12} height={12} />
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </Col>
          <Col xs={24} md={12} lg={8}>
            <Card bordered={false} className="fm-sub-card" title={<span className="fm-chart-card-title"><PieChartOutlined style={{ color: '#3b82f6' }} /> توزيع الأرصدة</span>}>
              <EChartBox option={roseChartOption} height={350} />
            </Card>
          </Col>
          <Col xs={24} lg={8}>
            <Card bordered={false} className="fm-sub-card" title={<span className="fm-chart-card-title"><SafetyCertificateOutlined style={{ color: '#8b5cf6' }} /> مؤشر صافي الحركة</span>}>
              <div style={{ position: 'relative', height: 350 }}>
                <EChartBox option={ringChartOption} height={350} />
                <div style={{ position: 'absolute', bottom: 42, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 4, background: '#ecfdf5', padding: '4px 12px', borderRadius: 20 }}>
                    {formatCash(Math.abs(summary.net_balance || 0))} <RiyalIcon width={12} height={12} />
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fffbeb', padding: '4px 12px', borderRadius: 20 }}>
                    {formatGold(Math.abs(netWeightBalance || 0))} جم (عيار {defaultKarat})
                  </span>
                </div>
              </div>
            </Card>
          </Col>
        </Row>
        <Card bordered={false} className="fm-table-card" title={<span style={{ fontWeight: 800 }}>تفاصيل الحسابات</span>}>
          <Table className="fm-table" rowKey="id" dataSource={accounts} columns={columns} loading={loading} pagination={{ pageSize: 10, position: ['bottomCenter'] }} size="middle" scroll={{ x: 1200, y: 350 }} locale={{ emptyText: <CustomEmpty /> }} />
        </Card>
      </Card>
    </div>
  )
}