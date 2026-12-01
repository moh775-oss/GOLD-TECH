import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Card, Form, Input, InputNumber, Select, Row, Col, DatePicker,
  Button, Space, Tooltip, Table, Modal
} from 'antd'
import {
  SaveOutlined, ArrowRightOutlined, UserAddOutlined,
  DeleteOutlined, GoldOutlined, PrinterOutlined
} from '@ant-design/icons'
import { RiyalIcon } from 'riyal/react'
import dayjs from 'dayjs'
import ContactFormModal from '../contacts/ContactFormModal.jsx'
import SalesInvoicePrint from './SalesInvoicePrint.jsx'
import notify from '../../lib/notify.jsx'
import api from '../../lib/api.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { salesInvoicesApi } from './salesInvoicesApi.jsx'
import '../../styles/invoice-layout.css'

const n = (v) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

const pickItemWeight = (item) => {
  for (const f of ['weight', 'net_weight', 'original_weight', 'gross_weight']) {
    const v = n(item?.[f])
    if (v > 0) return v
  }
  return 0
}

const pickItemPrice = (item) => {
  for (const f of [
    'sale_price', 'gram_price', 'price', 'sale_price_with_tax',
    'min_sale_price', 'wholesale_price', 'purchase_price',
  ]) {
    const v = n(item?.[f])
    if (v > 0) return v
  }
  return null
}

const pickItemTax = (item) => {
  const v = n(item?.tax?.rate ?? item?.tax_rate ?? item?.tax_percent)
  return v > 0 ? v : 0
}

const makeRow = ({ storeId = null, karatId = null, item = null } = {}) => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  item_id: item?.id ?? null,
  original_weight: item ? pickItemWeight(item) : 0,
  karat_id: item?.karat_id ?? karatId ?? null,
  karat_locked: false,
  quantity: 1,
  gram_price: item ? pickItemPrice(item) : null,
  discount_amount: 0,
  tax_percent: item ? pickItemTax(item) : 0,
  line_total: null,
  is_manual_net: false,
  store_id: storeId,
})

export default function SalesNetForm() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = Boolean(id)

  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [printOpen, setPrintOpen] = useState(false)
  const [printingPayload, setPrintingPayload] = useState(null)

  const [contacts, setContacts] = useState([])
  const [stores, setStores] = useState([])
  const [safes, setSafes] = useState([])
  const [banks, setBanks] = useState([])
  const [karats, setKarats] = useState([])
  const [items, setItems] = useState([])
  const [rows, setRows] = useState([makeRow()])

  const headerStoreId = Form.useWatch('store_id', form) ?? null
  const headerKaratId = Form.useWatch('default_karat_id', form) ?? session?.default_karat_id ?? null
  const paymentMethod = Form.useWatch('payment_method', form)
  const headerDiscountAmt = n(Form.useWatch('discount_amount', form))

  const isBankPayment = paymentMethod === 'bank' || paymentMethod === 'transfer'

  const karatPurityMap = useMemo(() => {
    const m = {}
    karats.forEach((k) => { m[k.id] = n(k.the_value ?? k.name) })
    return m
  }, [karats])

  const defaultKaratPurity = useMemo(() => {
    const p = headerKaratId ? karatPurityMap[headerKaratId] : 0
    return p > 0 ? p : 24
  }, [headerKaratId, karatPurityMap])

  useEffect(() => {
    if (isEdit) return

    salesInvoicesApi.netCreate({ branch_id: session?.branch_id })
      .then((res) => {
        if (!res.data?.success) return
        const d = res.data.data || {}
        const fItems = d.items || []
        const fKarats = d.karats || []
        const fStores = d.stores || []
        const fSafes = d.safes || []
        const fBanks = d.banks || []

        setContacts(d.contacts || [])
        setStores(fStores)
        setSafes(fSafes)
        setBanks(fBanks)
        setKarats(fKarats)
        setItems(fItems)

        const defStore = session?.default_pure_store_id ?? session?.default_store_id ?? fStores[0]?.id ?? null
        const defSafe = session?.default_safe_id ?? fSafes[0]?.id ?? null
        const defBank = session?.default_bank_id ?? fBanks[0]?.id ?? null
        const defKarat = session?.default_karat_id ?? fKarats[0]?.id ?? null

        form.setFieldsValue({
          doc_date: dayjs(),
          contact_id: session?.default_customer_id ?? undefined,
          store_id: defStore,
          safe_id: defSafe,
          bank_id: defBank,
          default_karat_id: defKarat,
          payment_method: 'cash',
          discount_amount: 0,
        })

        const initialItem =
          fItems.find((i) => i.id === session?.default_item_id) || fItems[0] || null

        if (!initialItem) {
          setRows([makeRow({ storeId: defStore, karatId: defKarat })])
          return
        }

        const seed = makeRow({
          storeId: defStore,
          karatId: initialItem.karat_id ?? defKarat,
          item: initialItem,
        })
        setRows([seed, makeRow({ storeId: defStore, karatId: defKarat })])

        api.get(`/items/${initialItem.id}/details`, { params: { default_karat_id: defKarat } })
          .then((dres) => {
            if (!dres.data?.success || !dres.data?.data) return
            const detail = dres.data.data
            const isPure = detail.is_pure_gold === true || detail.gold_type === 'pure'

            setRows((prev) => {
              if (!prev.length) return prev
              const next = [...prev]
              const idx = next.findIndex((r) => String(r.item_id) === String(initialItem.id))
              if (idx === -1) return prev
              next[idx] = {
                ...next[idx],
                original_weight: pickItemWeight(detail),
                karat_id: isPure ? (detail.karat_id ?? null) : (detail.karat_id ?? defKarat),
                karat_locked: isPure,
                gram_price: pickItemPrice(detail),
                tax_percent: pickItemTax(detail),
                line_total: null,
                is_manual_net: false,
              }
              return next
            })
          })
          .catch((err) => console.error('itemDetails error:', err))
      })
      .catch(() => notify.error('فشل جلب بيانات النموذج'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit])

  useEffect(() => {
    if (!isEdit) return
    setLoading(true)
    salesInvoicesApi.netEdit(id)
      .then((res) => {
        if (!res.data?.success || !res.data?.data) return
        const d = res.data.data
        if (d.contacts) setContacts(d.contacts)
        if (d.stores) setStores(d.stores)
        if (d.safes) setSafes(d.safes)
        if (d.banks) setBanks(d.banks)
        if (d.karats) setKarats(d.karats)
        if (d.items) setItems(d.items)

        const inv = d.invoice
        if (!inv) return
        form.setFieldsValue({
          ...inv,
          doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs(),
        })
        const mapped = (inv.details || []).map((det, idx) => ({
          key: det.id || `${idx}-${Date.now()}`,
          item_id: det.item_id ?? null,
          original_weight: n(det.original_weight ?? det.weight),
          karat_id: det.karat_id ?? session?.default_karat_id ?? null,
          karat_locked: false,
          quantity: n(det.quantity) || 1,
          gram_price: n(det.gram_price) > 0 ? n(det.gram_price) : null,
          discount_amount: n(det.discount_amount),
          tax_percent: n(det.tax_percent ?? det.tax_rate),
          line_total: det.line_total !== undefined ? n(det.line_total) : null,
          is_manual_net: false,
          store_id: det.store_id ?? inv.store_id ?? null,
        }))
        setRows(mapped.length
          ? mapped
          : [makeRow({ storeId: inv.store_id, karatId: session?.default_karat_id ?? null })])
      })
      .catch(() => notify.error('فشل جلب بيانات الفاتورة'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  useEffect(() => {
    if (isBankPayment && !form.getFieldValue('bank_id') && banks.length > 0) {
      form.setFieldValue('bank_id', session?.default_bank_id ?? banks[0]?.id)
    }
  }, [isBankPayment, banks, form, session?.default_bank_id])

  const computedRows = useMemo(() => {
    return rows.map((r) => {
      const weight = n(r.original_weight)
      const qty = Math.max(1, n(r.quantity) || 1)
      const gramPrice = r.gram_price !== null && r.gram_price !== undefined ? n(r.gram_price) : 0
      const taxPct = n(r.tax_percent)
      const taxFactor = 1 + taxPct / 100

      const baseAmount = Number((weight * gramPrice).toFixed(2))
      let discAmt = n(r.discount_amount)
      let beforeTax = 0, taxAmount = 0, netLineTotal = 0

      if (r.is_manual_net && r.line_total !== null && r.line_total !== undefined && n(r.line_total) > 0) {
        netLineTotal = Number(Math.max(0, n(r.line_total)).toFixed(2))
        beforeTax = taxPct > 0 ? Number((netLineTotal / taxFactor).toFixed(2)) : netLineTotal
        taxAmount = Number((netLineTotal - beforeTax).toFixed(2))
        discAmt = Math.max(0, Number((baseAmount - beforeTax).toFixed(2)))
      } else {
        beforeTax = Math.max(0, Number((baseAmount - discAmt).toFixed(2)))
        taxAmount = Number(((beforeTax * taxPct) / 100).toFixed(2))
        netLineTotal = Number((beforeTax + taxAmount).toFixed(2))
      }

      const purity = r.karat_id ? (karatPurityMap[r.karat_id] ?? defaultKaratPurity) : defaultKaratPurity
      const calibratedWeight = purity > 0 && defaultKaratPurity > 0
        ? Number(((weight * purity) / defaultKaratPurity).toFixed(3))
        : Number(weight.toFixed(3))

      return {
        ...r,
        quantity: qty,
        discount_amount: discAmt,
        beforeTax,
        taxAmount,
        netRowTotal: netLineTotal,
        calibratedWeight,
      }
    })
  }, [rows, karatPurityMap, defaultKaratPurity])

  const summary = useMemo(() => {
    const grossSales = Number(
      computedRows.reduce((s, r) => s + n(r.original_weight) * n(r.gram_price), 0).toFixed(2)
    )
    const linesDisc = Number(computedRows.reduce((s, r) => s + r.discount_amount, 0).toFixed(2))
    const totalDiscountValue = Number((linesDisc + headerDiscountAmt).toFixed(2))
    const afterDiscount = Math.max(0, Number((grossSales - totalDiscountValue).toFixed(2)))
    const beforeTax = afterDiscount
    const totalVat = Number(computedRows.reduce((s, r) => s + r.taxAmount, 0).toFixed(2))
    const netTotal = Number((beforeTax + totalVat).toFixed(2))
    const grossWeight = Number(computedRows.reduce((s, r) => s + n(r.original_weight), 0).toFixed(3))
    const calibratedWeight = Number(computedRows.reduce((s, r) => s + n(r.calibratedWeight), 0).toFixed(3))
    return { grossSales, totalDiscountValue, afterDiscount, beforeTax, totalVat, netTotal, grossWeight, calibratedWeight }
  }, [computedRows, headerDiscountAmt])

  const updateRow = (key, patch) => {
    setRows((prev) => prev.map((r) => {
      if (r.key !== key) return r
      const next = { ...r, ...patch }
      if ('original_weight' in patch || 'gram_price' in patch || 'discount_amount' in patch) {
        next.is_manual_net = false
      }
      return next
    }))
  }

  const handleNetChange = (key, v) => {
    if (v === null || v === undefined) {
      updateRow(key, { is_manual_net: false, line_total: null })
      return
    }
    const val = n(v)
    setRows((prev) => prev.map((r) => {
      if (r.key !== key) return r
      const taxPct = n(r.tax_percent)
      const taxFactor = 1 + taxPct / 100
      const beforeTax = taxPct > 0 ? Number((val / taxFactor).toFixed(2)) : val
      const baseAmt = Number((n(r.original_weight) * n(r.gram_price)).toFixed(2))
      const newDisc = Math.max(0, Number((baseAmt - beforeTax).toFixed(2)))
      return { ...r, is_manual_net: true, line_total: val, discount_amount: newDisc }
    }))
  }

  const applyItemDataToRow = (key, found) => {
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === key)
      if (idx === -1) return prev
      const next = [...prev]

      if (!found) {
        next[idx] = {
          ...next[idx], item_id: null, karat_locked: false,
          gram_price: null, tax_percent: 0, line_total: null, is_manual_net: false,
        }
        return next
      }

      const isPure = found.is_pure_gold === true || found.gold_type === 'pure'
      const targetKarat = isPure
        ? (found.karat_id ?? null)
        : (found.karat_id ?? headerKaratId ?? session?.default_karat_id ?? null)

      next[idx] = {
        ...next[idx],
        item_id: found.id,
        original_weight: pickItemWeight(found),
        karat_id: targetKarat,
        karat_locked: isPure,
        gram_price: pickItemPrice(found),
        tax_percent: pickItemTax(found),
        line_total: null,
        is_manual_net: false,
      }

      const hasEmptyRow = next.some((r, i) => i > idx && !r.item_id)
      if (!hasEmptyRow) {
        next.push(makeRow({
          storeId: next[idx].store_id ?? headerStoreId,
          karatId: headerKaratId ?? session?.default_karat_id ?? null,
        }))
      }
      return next
    })
  }

  const handleItemSelect = async (key, itemId) => {
    if (!itemId) { applyItemDataToRow(key, null); return }
    const local = items.find((i) => i.id === itemId) || null
    applyItemDataToRow(key, local)
    try {
      const res = await api.get(`/items/${itemId}/details`, {
        params: { default_karat_id: headerKaratId },
      })
      if (res.data?.success && res.data?.data) {
        applyItemDataToRow(key, { ...local, ...res.data.data })
      }
    } catch (err) {
      console.error('itemDetails error:', err?.response?.data || err?.message)
    }
  }

  const triggerPrint = async (savedRow) => {
    if (!savedRow?.id) return
    try {
      const res = await salesInvoicesApi.netPrint(savedRow.id)
      if (res.data?.success) {
        setPrintingPayload(res.data.data)
        setPrintOpen(true)
        return
      }
    } catch {}
    setPrintingPayload({ invoice: savedRow, printed_by: session?.name || '' })
    setPrintOpen(true)
  }

  const handleSubmit = async () => {
    let values
    try { values = await form.validateFields() } catch { return }

    setSaving(true)
    try {
      const activeRows = computedRows.filter(
        (r) => r.item_id || n(r.original_weight) > 0 || n(r.netRowTotal) > 0
      )
      const detailsSource = activeRows.length ? activeRows : computedRows

      const payload = {
        ...values,
        branch_id: values.branch_id || session?.branch_id,
        store_id: values.store_id ?? null,
        bank_id: isBankPayment ? (values.bank_id ?? null) : null,
        doc_date: values.doc_date ? values.doc_date.format('YYYY-MM-DD HH:mm') : dayjs().format('YYYY-MM-DD HH:mm'),
        gold_type: 'pure',
        total_weight: summary.grossWeight,
        total_original_weight: summary.grossWeight,
        total_gross_weight: summary.calibratedWeight,
        total_amount: summary.netTotal,
        details: detailsSource.map((r) => ({
          store_id: r.store_id ?? values.store_id ?? null,
          item_id: r.item_id ?? null,
          karat_id: r.karat_id ?? null,
          gold_type: 'pure',
          quantity: n(r.quantity) || 1,
          weight: n(r.original_weight),
          original_weight: n(r.original_weight),
          net_weight: n(r.beforeTax),
          gross_weight: n(r.calibratedWeight),
          gram_price: n(r.gram_price),
          discount_amount: n(r.discount_amount),
          tax_percent: n(r.tax_percent),
          tax_amount: n(r.taxAmount),
          line_total: n(r.netRowTotal),
          notes: '',
        })),
      }

      const res = isEdit
        ? await salesInvoicesApi.netUpdate(id, payload)
        : await salesInvoicesApi.netStore(payload)

      if (res.data?.success) {
        const savedRow = res.data.data
        notify.success(res.data.message || 'تم الحفظ')
        Modal.confirm({
          centered: true,
          title: 'تم حفظ الفاتورة',
          content: `رقم المستند (${savedRow?.doc_no || '—'}). طباعة الآن؟`,
          okText: 'طباعة',
          cancelText: 'عودة للقائمة',
          icon: <PrinterOutlined style={{ color: '#b8860b' }} />,
          onOk: () => triggerPrint(savedRow),
          onCancel: () => navigate('/sales-net'),
        })
      } else {
        notify.error(res.data?.message || 'فشل الحفظ')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الحفظ')
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    {
      title: 'اسم الصنف', dataIndex: 'item_id', width: 220,
      render: (val, r) => (
        <Select
          size="small" allowClear showSearch optionFilterProp="label"
          placeholder="اختر الصنف..." value={val}
          options={items.map((i) => ({
            value: i.id, label: `${i.code ? i.code + ' - ' : ''}${i.name}`,
          }))}
          onChange={(v) => handleItemSelect(r.key, v)}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'الوزن', dataIndex: 'original_weight', width: 110,
      render: (val, r) => (
        <InputNumber
          size="small" min={0} step={0.001} precision={3} value={val}
          onChange={(v) => updateRow(r.key, { original_weight: n(v) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'العيار', dataIndex: 'karat_id', width: 100,
      render: (val, r) => (
        <Select
          size="small" allowClear placeholder="—" value={val}
          disabled={r.karat_locked}
          options={karats.map((k) => ({ value: k.id, label: k.name }))}
          onChange={(v) => updateRow(r.key, { karat_id: v })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'العدد', dataIndex: 'quantity', width: 70,
      render: (val, r) => (
        <InputNumber
          size="small" min={1} step={1} precision={0} value={val}
          onChange={(v) => updateRow(r.key, { quantity: n(v) || 1 })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'سعر الجرام', dataIndex: 'gram_price', width: 120,
      render: (val, r) => (
        <InputNumber
          size="small" min={0} step={0.01} precision={2} placeholder="—" value={val}
          onChange={(v) => updateRow(r.key, { gram_price: v !== null && v !== undefined ? n(v) : null })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'خصم', dataIndex: 'discount_amount', width: 95,
      render: (val, r) => (
        <InputNumber
          size="small" min={0} step={0.01} precision={2} value={val}
          onChange={(v) => updateRow(r.key, { discount_amount: n(v) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'ضريبة%', dataIndex: 'tax_percent', width: 70,
      render: (val) => (
        <InputNumber
          size="small" min={0} max={100} step={0.1} precision={2}
          value={val} disabled style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'القيمة المضافة', dataIndex: 'taxAmount', width: 105, align: 'center',
      render: (v) => <span style={{ fontWeight: 600 }}>{n(v).toFixed(2)}</span>,
    },
    {
      title: 'الصافي', dataIndex: 'netRowTotal', width: 190,
      render: (val, r) => (
        <InputNumber
          size="small" min={0} step={0.01} precision={2} value={val}
          onChange={(v) => handleNetChange(r.key, v)}
          style={{ width: '100%', fontWeight: 900, fontSize: 16, height: 34, color: '#b8860b', background: '#fffbe6' }}
        />
      ),
    },
    {
      title: '', key: 'del', width: 45,
      render: (_, r) => (
        <Button
          type="text" danger size="small" icon={<DeleteOutlined />}
          disabled={rows.length === 1}
          onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
        />
      ),
    },
  ]

  const summaryCards = [
    { label: 'إجمالي المبيعات', value: summary.grossSales.toFixed(2) },
    { label: 'الخصم بقيمة', value: summary.totalDiscountValue.toFixed(2) },
    { label: 'بعد الخصم', value: summary.afterDiscount.toFixed(2) },
    { label: 'قبل الضريبة', value: summary.beforeTax.toFixed(2) },
    { label: 'القيمة المضافة', value: summary.totalVat.toFixed(2) },
    { label: 'الصافي', value: summary.netTotal.toFixed(2), highlight: true, large: true },
    { label: 'الوزن القائم', value: summary.grossWeight.toFixed(3), highlight: true },
    { label: 'الوزن المعاير', value: summary.calibratedWeight.toFixed(3), highlight: true },
  ]

  return (
    <div className="invoice-page-shell has-sticky-totals">
      <Card
        size="small"
        title={
          <span>
            <GoldOutlined style={{ color: '#b8860b', marginLeft: 8 }} />
            {isEdit ? 'تعديل فاتورة مبيعات ذهب صافي' : 'فاتورة مبيعات ذهب صافي'}
          </span>
        }
        extra={
          <Space>
            <Button size="small" icon={<ArrowRightOutlined />} onClick={() => navigate('/sales-net')}>
              رجوع
            </Button>
          </Space>
        }
      >
        <Form
          form={form}
          layout="horizontal"
          dir="rtl"
          labelAlign="right"
          colon={false}
          disabled={loading}
          className="premium-invoice-form"
        >
          <Row gutter={[12, 12]}>
            <Col xs={24} lg={20} xl={21}>
              <Row gutter={[12, 12]}>
                <Col xs={24} lg={8}>
                  <Card size="small" className="premium-card" style={{ height: '100%' }}>
                    <Form.Item label="العميل">
                      <Space.Compact style={{ width: '100%' }}>
                        <Form.Item name="contact_id" noStyle>
                          <Select
                            size="small" allowClear showSearch optionFilterProp="label"
                            placeholder="اختر العميل" style={{ width: '100%' }}
                            options={contacts.map((c) => ({ value: c.id, label: c.name }))}
                          />
                        </Form.Item>
                        <Tooltip title="إضافة عميل">
                          <Button size="small" icon={<UserAddOutlined />} onClick={() => setCustomerModalOpen(true)} />
                        </Tooltip>
                      </Space.Compact>
                    </Form.Item>

                    <Form.Item name="store_id" label="خزينة الذهب">
                      <Select
                        size="small" allowClear placeholder="اختر الخزينة"
                        options={stores.map((s) => ({ value: s.id, label: s.name }))}
                      />
                    </Form.Item>

                    <Form.Item name="safe_id" label="صندوق نقدية">
                      <Select
                        size="small" allowClear disabled={isBankPayment}
                        placeholder="اختر الصندوق"
                        options={safes.map((s) => ({ value: s.id, label: s.name }))}
                      />
                    </Form.Item>

                    <Form.Item name="notes" label="ملاحظات أخرى" style={{ marginBottom: 0 }}>
                      <Input.TextArea rows={2} placeholder="ملاحظات..." />
                    </Form.Item>
                  </Card>
                </Col>

                <Col xs={24} lg={16}>
                  <Card size="small" className="premium-card" style={{ height: '100%' }}>
                    <Row gutter={[10, 8]}>
                      <Col xs={24} sm={12}>
                        <Form.Item
                          name="doc_date" label="التاريخ"
                          rules={[{ required: true, message: 'مطلوب' }]}
                        >
                          <DatePicker
                            size="small" showTime={{ format: 'HH:mm' }}
                            format="YYYY-MM-DD HH:mm" style={{ width: '100%' }}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="reference_no" label="رقم المرجع">
                          <Input size="small" placeholder="رقم المرجع" />
                        </Form.Item>
                      </Col>

                      <Col xs={24} sm={12}>
                        <Form.Item name="payment_method" label="طريقة الدفع">
                          <Select
                            size="small"
                            options={[
                              { value: 'cash', label: 'نقدي' },
                              { value: 'credit', label: 'آجل' },
                              { value: 'bank', label: 'تحويل / بنك' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        {isBankPayment ? (
                          <Form.Item
                            name="bank_id" label="البنك"
                            rules={[{ required: true, message: 'اختر البنك' }]}
                          >
                            <Select
                              size="small" allowClear placeholder="اختر البنك"
                              options={banks.map((b) => ({ value: b.id, label: b.name }))}
                            />
                          </Form.Item>
                        ) : (
                          <Form.Item label="البنك">
                            <Input size="small" disabled placeholder="—" />
                          </Form.Item>
                        )}
                      </Col>

                      <Col xs={24} sm={12}>
                        <Form.Item name="default_karat_id" label="العيار" style={{ marginBottom: 0 }}>
                          <Select
                            size="small" allowClear disabled placeholder="العيار"
                            options={karats.map((k) => ({ value: k.id, label: k.name }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="discount_amount" label="الخصم بقيمة" style={{ marginBottom: 0 }}>
                          <InputNumber size="small" min={0} step={0.01} precision={2} style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Card>
                </Col>
              </Row>

              <Table
                bordered
                size="small"
                pagination={false}
                className="gold-items-table"
                scroll={{ x: 1180, y: 260 }}
                dataSource={computedRows}
                columns={columns}
                style={{ marginTop: 12 }}
              />
            </Col>

            <Col xs={24} lg={4} xl={3}>
              <div className="invoice-totals-sticky-wrap">
                <div className="classic-totals-panel desktop-full-totals">
                  {summaryCards.map((item) => (
                    <div
                      key={item.label}
                      className={`classic-total-box ${item.highlight ? 'is-highlight' : ''} ${item.large ? 'is-large' : ''}`}
                    >
                      <span className="classic-total-label">{item.label}</span>
                      <span className="classic-total-value">{item.value}</span>
                    </div>
                  ))}
                  <div className="classic-total-net-banner">
                    <span>الإجمالي النهائي</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      {summary.netTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      <RiyalIcon width={12} height={12} />
                    </span>
                  </div>
                </div>

                <div className="mobile-compact-totals">
                  <div className="mobile-totals-grid">
                    <div className="mobile-total-cell">
                      <span className="mobile-total-cell-label">قبل الضريبة</span>
                      <span className="mobile-total-cell-val">{summary.beforeTax.toFixed(2)}</span>
                    </div>
                    <div className="mobile-total-cell">
                      <span className="mobile-total-cell-label">الضريبة</span>
                      <span className="mobile-total-cell-val">{summary.totalVat.toFixed(2)}</span>
                    </div>
                    <div className="mobile-total-cell is-gold">
                      <span className="mobile-total-cell-label">الوزن</span>
                      <span className="mobile-total-cell-val">{summary.grossWeight.toFixed(3)}</span>
                    </div>
                    <div className="mobile-total-cell is-gold">
                      <span className="mobile-total-cell-label">المعاير</span>
                      <span className="mobile-total-cell-val">{summary.calibratedWeight.toFixed(3)}</span>
                    </div>
                  </div>
                  <div className="mobile-total-footer">
                    <span>الصافي النهائي</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {summary.netTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      <RiyalIcon width={13} height={13} />
                    </span>
                  </div>
                  <Button
                    type="primary"
                    size="small"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={handleSubmit}
                    className="mobile-save-under-net"
                    style={{ background: '#b8860b', borderColor: '#b8860b', fontWeight: 900, fontSize: 13 }}
                  >
                    حفظ الفاتورة
                  </Button>
                </div>
              </div>
            </Col>
          </Row>
        </Form>
      </Card>

      <div className="desktop-sticky-save-bar">
        <Button
          type="primary"
          size="large"
          icon={<SaveOutlined />}
          loading={saving}
          onClick={handleSubmit}
          style={{ background: '#b8860b', borderColor: '#b8860b', width: 220, fontWeight: 'bold' }}
        >
          حفظ الفاتورة
        </Button>
      </div>

      <ContactFormModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        contact={null} type="customer"
        onSaved={(newC) => {
          if (newC?.id) {
            setContacts((prev) => [newC, ...prev])
            form.setFieldsValue({ contact_id: newC.id })
          }
        }}
      />

      <SalesInvoicePrint open={printOpen} onClose={() => setPrintOpen(false)} payload={printingPayload} />
    </div>
  )
}