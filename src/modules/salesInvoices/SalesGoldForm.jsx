import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Card, Form, Input, InputNumber, Select, Row, Col, DatePicker,
  Button, Space, Tooltip, Modal
} from 'antd'
import {
  SaveOutlined, ArrowRightOutlined, UserAddOutlined,
  GoldOutlined, PrinterOutlined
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

const toIntQty = (v) => {
  const x = Math.floor(n(v))
  return x >= 1 ? x : 1
}

const cleanNumDisplay = (v) => {
  if (v === null || v === undefined || v === '') return ''
  const str = String(v).trim()
  if (!str || str === '-') return str
  const num = Number(str)
  if (!Number.isFinite(num)) return str
  return String(num)
}

const freeNumProps = {
  formatter: (value) => (value === null || value === undefined || value === '' ? '' : cleanNumDisplay(value)),
  parser: (value) => {
    if (!value) return ''
    return String(value).replace(/[^0-9.-]/g, '')
  },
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

export default function SalesGoldForm() {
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
  const [entryErrors, setEntryErrors] = useState({})

  const [contacts, setContacts] = useState([])
  const [stores, setStores] = useState([])
  const [safes, setSafes] = useState([])
  const [banks, setBanks] = useState([])
  const [karats, setKarats] = useState([])
  const [defaultItemId, setDefaultItemId] = useState(session?.default_item_id ?? null)
  const [defaultGramPrice, setDefaultGramPrice] = useState(null)

  const [entry, setEntry] = useState({
    item_id: session?.default_item_id ?? null,
    original_weight: null,
    karat_id: session?.default_karat_id ?? null,
    quantity: 1,
    gram_price: null,
    line_total: null,
    is_manual_net: false,
  })

  const paymentMethod = Form.useWatch('payment_method', form)
  const sessionKaratId = session?.default_karat_id ?? null

  const isCashPayment = paymentMethod === 'cash'
  const isBankPayment = paymentMethod === 'bank' || paymentMethod === 'transfer'

  const karatPurityMap = useMemo(() => {
    const m = {}
    karats.forEach((k) => { m[k.id] = n(k.the_value ?? k.name) })
    return m
  }, [karats])

  const defaultKaratPurity = useMemo(() => {
    const p = sessionKaratId ? karatPurityMap[sessionKaratId] : 0
    return p > 0 ? p : 24
  }, [sessionKaratId, karatPurityMap])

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

        const defStore = session?.default_pure_store_id ?? session?.default_store_id ?? fStores[0]?.id ?? null
        const defSafe = session?.default_safe_id ?? fSafes[0]?.id ?? null
        const defBank = session?.default_bank_id ?? fBanks[0]?.id ?? null
        const defKarat = session?.default_karat_id ?? fKarats[0]?.id ?? null

        const firstItem =
          fItems.find((i) => i.id === session?.default_item_id) || fItems[0] || null
        const chosenItemId = firstItem?.id ?? null
        const basePrice = firstItem ? pickItemPrice(firstItem) : null

        setDefaultItemId(chosenItemId)
        setDefaultGramPrice(basePrice)

        form.setFieldsValue({
          doc_date: dayjs(),
          contact_id: session?.default_customer_id ?? undefined,
          store_id: defStore,
          safe_id: defSafe,
          bank_id: defBank,
          payment_method: 'cash',
        })

        setEntry((prev) => ({
          ...prev,
          item_id: chosenItemId,
          karat_id: firstItem?.karat_id ?? defKarat,
          gram_price: basePrice,
        }))

        if (chosenItemId) {
          api.get(`/items/${chosenItemId}/details`, { params: { default_karat_id: defKarat } })
            .then((dres) => {
              if (!dres.data?.success || !dres.data?.data) return
              const detail = dres.data.data
              const price = pickItemPrice(detail) ?? basePrice
              setDefaultGramPrice(price)
              setEntry((prev) => {
                const w = n(prev.original_weight)
                const net = n(prev.line_total)
                if (prev.is_manual_net && net > 0 && w > 0) {
                  return {
                    ...prev,
                    item_id: chosenItemId,
                    gram_price: Number((net / w).toFixed(4)),
                  }
                }
                return {
                  ...prev,
                  item_id: chosenItemId,
                  gram_price: prev.gram_price !== null ? prev.gram_price : price,
                }
              })
            })
            .catch(() => {})
        }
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

        const fallbackItemId = d.items?.[0]?.id ?? session?.default_item_id ?? null
        setDefaultItemId(fallbackItemId)

        const inv = d.invoice
        if (!inv) return
        form.setFieldsValue({
          ...inv,
          doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs(),
        })

        const firstDet = (inv.details || [])[0]
        if (firstDet) {
          const w = n(firstDet.original_weight ?? firstDet.weight)
          const net = firstDet.line_total !== undefined && firstDet.line_total !== null ? n(firstDet.line_total) : null
          const pr = n(firstDet.gram_price)
          setEntry({
            item_id: firstDet.item_id ?? fallbackItemId,
            original_weight: w > 0 ? w : null,
            karat_id: firstDet.karat_id ?? session?.default_karat_id ?? null,
            quantity: toIntQty(firstDet.quantity),
            gram_price: pr > 0 ? pr : null,
            line_total: net && net > 0 ? net : null,
            is_manual_net: false,
          })
        }
      })
      .catch(() => notify.error('فشل جلب بيانات الفاتورة'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  useEffect(() => {
    if (isBankPayment && !form.getFieldValue('bank_id') && banks.length > 0) {
      form.setFieldValue('bank_id', session?.default_bank_id ?? banks[0]?.id)
    }
    if (isCashPayment && !form.getFieldValue('safe_id') && safes.length > 0) {
      form.setFieldValue('safe_id', session?.default_safe_id ?? safes[0]?.id)
    }
  }, [isBankPayment, isCashPayment, banks, safes, form, session?.default_bank_id, session?.default_safe_id])

  const summary = useMemo(() => {
    const weight = n(entry.original_weight)
    const priceVal = entry.gram_price !== null && entry.gram_price !== undefined ? n(entry.gram_price) : 0

    let netTotal = 0
    if (entry.is_manual_net && entry.line_total !== null && entry.line_total !== undefined && n(entry.line_total) > 0) {
      netTotal = Number(Math.max(0, n(entry.line_total)).toFixed(2))
    } else if (weight > 0 && priceVal > 0) {
      netTotal = Number((weight * priceVal).toFixed(2))
    } else if (entry.line_total !== null && entry.line_total !== undefined && n(entry.line_total) > 0) {
      netTotal = Number(Math.max(0, n(entry.line_total)).toFixed(2))
    }

    const purity = entry.karat_id ? (karatPurityMap[entry.karat_id] ?? defaultKaratPurity) : defaultKaratPurity
    const calibratedWeight = purity > 0 && defaultKaratPurity > 0
      ? Number(((weight * purity) / defaultKaratPurity).toFixed(3))
      : Number(weight.toFixed(3))

    return {
      netTotal,
      grossWeight: Number(weight.toFixed(3)),
      calibratedWeight,
    }
  }, [entry, karatPurityMap, defaultKaratPurity])

  const clearEntryError = (field) => {
    setEntryErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const updateEntry = (patch) => {
    Object.keys(patch).forEach((k) => clearEntryError(k))
    setEntry((prev) => {
      const updated = { ...prev, ...patch }
      if ('quantity' in patch) {
        updated.quantity = toIntQty(patch.quantity)
      }
      if ('gram_price' in patch) {
        updated.is_manual_net = false
        const pr = patch.gram_price !== null && patch.gram_price !== undefined && patch.gram_price !== ''
          ? n(patch.gram_price)
          : null
        updated.gram_price = pr
        const w = n(updated.original_weight)
        if (w > 0 && pr !== null && pr > 0) {
          updated.line_total = Number((w * pr).toFixed(2))
        } else if (pr === null || pr === 0) {
          updated.line_total = null
        }
      }
      if ('original_weight' in patch) {
        const w = patch.original_weight !== null && patch.original_weight !== undefined && patch.original_weight !== ''
          ? n(patch.original_weight)
          : null
        updated.original_weight = w
        if (w && w > 0) {
          if (updated.is_manual_net && updated.line_total !== null && updated.line_total !== undefined && n(updated.line_total) > 0) {
            updated.gram_price = Number((n(updated.line_total) / w).toFixed(4))
          } else if (updated.gram_price !== null && n(updated.gram_price) > 0) {
            updated.line_total = Number((w * n(updated.gram_price)).toFixed(2))
          } else if (defaultGramPrice !== null && defaultGramPrice > 0) {
            updated.gram_price = defaultGramPrice
            updated.line_total = Number((w * defaultGramPrice).toFixed(2))
          }
        } else if (!updated.is_manual_net) {
          updated.line_total = null
        }
      }
      return updated
    })
  }

  const handleNetChange = (v) => {
    clearEntryError('netTotal')
    clearEntryError('gram_price')
    const parsed = v === null || v === undefined || String(v).trim() === '' ? null : n(v)

    setEntry((prev) => {
      if (parsed === null) {
        return { ...prev, is_manual_net: false, line_total: null }
      }
      const w = n(prev.original_weight)
      const nextGramPrice = parsed > 0 && w > 0
        ? Number((parsed / w).toFixed(4))
        : prev.gram_price
      return {
        ...prev,
        is_manual_net: true,
        line_total: parsed,
        gram_price: nextGramPrice,
      }
    })
  }

  const validateBeforeSubmit = () => {
    const errs = {}
    if (!Number.isInteger(Number(entry.quantity)) || Number(entry.quantity) < 1) errs.quantity = true
    if (n(entry.original_weight) <= 0) errs.original_weight = true
    if (n(summary.netTotal) <= 0) errs.netTotal = true

    setEntryErrors(errs)
    if (Object.keys(errs).length > 0) {
      notify.error('يرجى إدخال الوزن والعدد الصحيح والصافي بشكل صحيح')
      return false
    }
    return true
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
    try {
      values = await form.validateFields()
    } catch {
      notify.error('يرجى تعبئة الحقول الإجبارية في الفاتورة')
      return
    }

    if (!validateBeforeSubmit()) return

    setSaving(true)
    try {
      const w = n(entry.original_weight)
      const net = n(summary.netTotal)
      const gramP = w > 0 ? Number((net / w).toFixed(4)) : n(entry.gram_price)

      const payload = {
        ...values,
        branch_id: values.branch_id || session?.branch_id,
        store_id: values.store_id ?? null,
        safe_id: values.safe_id ?? null,
        bank_id: isBankPayment ? (values.bank_id ?? null) : null,
        discount_amount: 0,
        doc_date: values.doc_date ? values.doc_date.format('YYYY-MM-DD HH:mm') : dayjs().format('YYYY-MM-DD HH:mm'),
        gold_type: 'gold',
        total_weight: summary.grossWeight,
        total_original_weight: summary.grossWeight,
        total_gross_weight: summary.calibratedWeight,
        total_amount: summary.netTotal,
        details: [
          {
            store_id: values.store_id ?? null,
            item_id: entry.item_id ?? defaultItemId ?? null,
            karat_id: entry.karat_id ?? null,
            gold_type: 'gold',
            quantity: toIntQty(entry.quantity),
            weight: w,
            original_weight: w,
            net_weight: net,
            gross_weight: n(summary.calibratedWeight),
            gram_price: gramP,
            discount_amount: 0,
            tax_percent: 0,
            tax_amount: 0,
            line_total: net,
            notes: '',
          },
        ],
      }

      const res = isEdit
        ? await salesInvoicesApi.netUpdate(id, payload)
        : await salesInvoicesApi.netStore(payload)

      if (res.data?.success) {
        const savedRow = res.data.data
        setEntryErrors({})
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

  const summaryCards = [
    { label: 'الصافي', value: summary.netTotal.toFixed(2), highlight: true, large: true },
    { label: 'الوزن القائم', value: summary.grossWeight.toFixed(3), highlight: true },
    { label: 'الوزن المعاير', value: summary.calibratedWeight.toFixed(3), highlight: true },
  ]

  return (
    <div className="invoice-page-shell invoice-bottom-dock-layout" style={{ background: '#ffffff' }}>
      <Card
        size="small"
        style={{ background: '#ffffff' }}
        title={
          <span>
            <GoldOutlined style={{ color: '#b8860b', marginLeft: 8 }} />
            {isEdit ? 'تعديل مبيعات ذهب' : 'مبيعات ذهب'}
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
          {/* صف بيانات الفاتورة العلوي */}
          <Row gutter={[12, 12]}>
            <Col xs={24} lg={8}>
              <Card size="small" className="premium-card" style={{ height: '100%', background: '#ffffff' }}>
                <Form.Item label="العميل" required>
                  <Space.Compact style={{ width: '100%' }}>
                    <Form.Item
                      name="contact_id"
                      noStyle
                      rules={[{ required: true, message: 'مطلوب' }]}
                    >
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

                <Form.Item
                  name="store_id"
                  label="خزينة الذهب"
                  rules={[{ required: true, message: 'مطلوب' }]}
                >
                  <Select
                    size="small" allowClear placeholder="اختر الخزينة"
                    options={stores.map((s) => ({ value: s.id, label: s.name }))}
                  />
                </Form.Item>

                <Form.Item
                  name="safe_id"
                  label="صندوق نقدية"
                  rules={[{ required: isCashPayment, message: 'مطلوب' }]}
                  style={{ marginBottom: 0 }}
                >
                  <Select
                    size="small" allowClear disabled={isBankPayment}
                    placeholder="اختر الصندوق"
                    options={safes.map((s) => ({ value: s.id, label: s.name }))}
                  />
                </Form.Item>
              </Card>
            </Col>

            <Col xs={24} lg={16}>
              <Card size="small" className="premium-card" style={{ height: '100%', background: '#ffffff' }}>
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

                  <Col xs={24}>
                    <Form.Item name="notes" label="ملاحظات" style={{ marginBottom: 0 }}>
                      <Input.TextArea rows={2} placeholder="ملاحظات..." />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>

          {/* كارد كبير لإدخال الوزن والعيار والعدد والسعر والصافي بدون جدول */}
          <Card
            size="small"
            className="premium-card"
            style={{
              marginTop: 14,
              background: '#fffdf5',
              border: '1.5px solid #e2c265',
              borderRadius: 12,
              padding: '6px 4px',
            }}
            title={
              <span style={{ fontWeight: 800, color: '#6b4f05', fontSize: 15.5 }}>
                <GoldOutlined style={{ color: '#b8860b', marginLeft: 6 }} />
                تفاصيل الذهب والمبلغ
              </span>
            }
          >
            <Row gutter={[14, 14]} align="middle">
              <Col xs={12} sm={8} md={5}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#4a3b10' }}>
                    الوزن (جرام) <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <InputNumber
                    size="large"
                    rules={[
                        {
                        required: true,
                        message: 'الوزن مطلوب',
                        },
                    ]}
                    min={0}
                    step={0.001}
                    placeholder="0.000"
                    value={entry.original_weight}
                    status={entryErrors.original_weight ? 'error' : undefined}
                    {...freeNumProps}
                    onChange={(v) => updateEntry({ original_weight: v })}
                    style={{
                      width: '100%',
                      fontWeight: 800,
                      fontSize: 16,
                      borderColor: entryErrors.original_weight ? '#ff4d4f' : '#d4af37',
                    }}
                  />
                </div>
              </Col>

              <Col xs={12} sm={8} md={4}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#4a3b10' }}>
                    العيار
                  </label>
                  <Select
                  rules={[
                        {
                        required: true,
                        message: 'العيار مطلوب',
                        },
                    ]}
                    size="small"
                    allowClear
                    placeholder="العيار"
                    value={entry.karat_id}
                    options={karats.map((k) => ({ value: k.id, label: k.name }))}
                    onChange={(v) => updateEntry({ karat_id: v })}
                    style={{ width: '100%',  }}
                  />
                </div>
              </Col>

              <Col xs={12} sm={8} md={4}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#4a3b10' }}>
                    العدد
                  </label>
                  <InputNumber
                  rules={[
                        {
                        required: true,
                        message: ' العدد مطلوب',
                        },
                    ]}
                    size="large"
                    min={1}
                    step={1}
                    value={entry.quantity}
                    status={entryErrors.quantity ? 'error' : undefined}
                    formatter={(v) => (v === null || v === undefined || v === '' ? '' : String(toIntQty(v)))}
                    parser={(v) => (v ?? '').toString().replace(/[^\d]/g, '')}
                    onChange={(v) => updateEntry({ quantity: toIntQty(v) })}
                    style={{ width: '100%', fontWeight: 700, fontSize: 15 }}
                  />
                </div>
              </Col>

              <Col xs={12} sm={12} md={5}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#4a3b10' }}>
                    سعر الجرام
                  </label>
                  <InputNumber
                  rules={[
                        {
                        required: true,
                        message: 'سعر الجرام مطلوب',
                        },
                    ]}
                    size="large"
                    min={0}
                    step={0.01}
                    placeholder="0.00"
                    value={entry.gram_price}
                    status={entryErrors.gram_price ? 'error' : undefined}
                    {...freeNumProps}
                    onChange={(v) => updateEntry({ gram_price: v })}
                    style={{
                      width: '100%',
                      fontWeight: 800,
                      fontSize: 16,
                      borderColor: entryErrors.gram_price ? '#ff4d4f' : '#d4af37',
                    }}
                  />
                </div>
              </Col>

              <Col xs={24} sm={12} md={6}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 900, color: '#8a6200' }}>
                    الصافي <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <InputNumber
                  rules={[
                        {
                        required: true,
                        message: 'الصافي مطلوب',
                        },
                    ]}
                    size="large"
                    min={0}
                    step={0.01}
                    placeholder="0.00"
                    value={summary.netTotal > 0 || entry.line_total !== null ? (entry.is_manual_net ? entry.line_total : summary.netTotal) : null}
                    status={entryErrors.netTotal ? 'error' : undefined}
                    {...freeNumProps}
                    onChange={(v) => handleNetChange(v)}
                    style={{
                      width: '100%',
                      fontWeight: 900,
                      fontSize: 20,
                      color: '#8a6200',
                      background: '#fff8d6',
                      borderWidth: 2,
                      borderColor: entryErrors.netTotal ? '#ff4d4f' : '#c99714',
                    }}
                  />
                </div>
              </Col>
            </Row>
          </Card>
        </Form>
      </Card>

      {/* شريط سفلي موحد: زر الحفظ على اليمين والإجماليات على اليسار */}
      <div className="invoice-bottom-dock" dir="rtl">
        <div className="invoice-dock-action">
          <Button
            type="primary"
            size="large"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={handleSubmit}
            className="invoice-dock-save-btn"
          >
            حفظ الفاتورة
          </Button>
        </div>

        <div className="invoice-dock-totals">
          {summaryCards.map((item) => (
            <div
              key={item.label}
              className={`dock-total-pill ${item.highlight ? 'is-highlight' : ''} ${item.large ? 'is-large' : ''}`}
            >
              <span className="dock-total-label">{item.label}</span>
              <span className="dock-total-value">{item.value}</span>
            </div>
          ))}
          <div className="dock-total-net">
            <span>الإجمالي النهائي</span>
            <span className="dock-total-net-amount">
              {summary.netTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              <RiyalIcon width={13} height={13} />
            </span>
          </div>
        </div>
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