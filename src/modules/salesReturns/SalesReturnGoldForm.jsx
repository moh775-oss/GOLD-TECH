import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, Form, Input, InputNumber, Select, Row, Col, DatePicker, Button, Space, Tooltip, Modal, Alert } from 'antd'
import { SaveOutlined, ArrowRightOutlined, UserAddOutlined, PrinterOutlined, RollbackOutlined, CheckCircleOutlined } from '@ant-design/icons'
import { RiyalIcon } from 'riyal/react'
import dayjs from 'dayjs'
import ContactFormModal from '../contacts/ContactFormModal.jsx'
import SalesInvoicePrint from '../salesInvoices/SalesInvoicePrint.jsx'
import notify from '../../lib/notify.jsx'
import api from '../../lib/api.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { salesReturnsApi } from './salesReturnsApi.jsx'
import { useSourceInvoice, computeRemaining, pickDetailWeight } from './useSourceInvoice.jsx'
import '../../styles/invoice-layout.css'

const GOLD_TYPE = 'gold'

const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0 }
const r2 = (v) => Number(n(v).toFixed(2))
const r3 = (v) => Number(n(v).toFixed(3))
const toIntQty = (v) => { const x = Math.floor(n(v)); return x >= 1 ? x : 1 }
const fmtMoney = (v) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtW = (v) => Number(v || 0).toFixed(3)

const cleanNumDisplay = (v) => {
  if (v === null || v === undefined || v === '') return ''
  const raw = String(v).replace(/,/g, '').trim()
  if (!raw || raw === '-') return raw
  const num = Number(raw)
  if (!Number.isFinite(num)) return raw
  const parts = String(num).split('.')
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return parts.length > 1 ? `${intPart}.${parts[1]}` : intPart
}

const freeNumProps = {
  formatter: (value) => (value === null || value === undefined || value === '' ? '' : cleanNumDisplay(value)),
  parser: (value) => (!value ? '' : String(value).replace(/[^0-9.-]/g, '')),
}

const pickItemPrice = (item) => {
  for (const f of ['sale_price', 'gram_price', 'price', 'sale_price_with_tax', 'min_sale_price', 'wholesale_price', 'purchase_price']) {
    const v = n(item?.[f])
    if (v > 0) return v
  }
  return null
}

const mergeOptionById = (list, entity) => {
  if (!entity?.id) return list
  if (list.some((x) => String(x.id) === String(entity.id))) return list
  return [entity, ...list]
}

export default function SalesReturnGoldForm() {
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

  const {
    invoiceId: sourceInvoiceId,
    isFromInvoice,
    sourceInvoice,
    returnedSummary,
    loading: sourceLoading,
  } = useSourceInvoice('gold', { enabled: !isEdit })

  const [sourceAppliedForId, setSourceAppliedForId] = useState(null)
  const [allFullyReturned, setAllFullyReturned] = useState(false)

  const [entry, setEntry] = useState({
    item_id: session?.default_item_id ?? null,
    original_weight: null,
    karat_id: session?.default_karat_id ?? null,
    quantity: 1,
    gram_price: null,
    line_total: null,
    is_manual_net: false,
    source_detail_id: null,
    remaining_weight: null,
    remaining_qty: null,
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

  const resetFormAndEntry = (defaults = {}) => {
    const defStore = defaults.storeId ?? session?.default_scrap_store_id ?? session?.default_store_id ?? stores[0]?.id ?? null
    const defSafe = defaults.safeId ?? session?.default_safe_id ?? safes[0]?.id ?? null
    const defBank = defaults.bankId ?? session?.default_bank_id ?? banks[0]?.id ?? null
    const defKarat = defaults.karatId ?? session?.default_karat_id ?? karats[0]?.id ?? null

    setEntryErrors({})
    form.resetFields()
    form.setFieldsValue({
      doc_date: dayjs(),
      contact_id: session?.default_customer_id ?? undefined,
      store_id: defStore,
      safe_id: defSafe,
      bank_id: defBank,
      payment_method: 'cash',
      reference_no: undefined,
      notes: undefined,
    })
    setEntry({
      item_id: defaultItemId ?? null,
      original_weight: null,
      karat_id: defKarat,
      quantity: 1,
      gram_price: defaultGramPrice ?? null,
      line_total: null,
      is_manual_net: false,
      source_detail_id: null,
      remaining_weight: null,
      remaining_qty: null,
    })
  }

  useEffect(() => {
    if (isEdit) return
    salesReturnsApi.goldCreate({ branch_id: session?.branch_id }).then((res) => {
      if (!res.data?.success) return
      const d = res.data.data || {}
      const fItems = d.items || []
      const fKarats = d.karats || []
      const fStores = d.stores || []
      const fSafes = d.safes || []
      const fBanks = d.banks || []

      setContacts((prev) => d.contacts || prev)
      setStores((prev) => fStores.length ? fStores : prev)
      setSafes((prev) => fSafes.length ? fSafes : prev)
      setBanks((prev) => fBanks.length ? fBanks : prev)
      setKarats((prev) => fKarats.length ? fKarats : prev)

      const firstItem = fItems.find((i) => i.id === session?.default_item_id) || fItems[0] || null
      const chosenItemId = firstItem?.id ?? null
      const basePrice = firstItem ? pickItemPrice(firstItem) : null
      setDefaultItemId(chosenItemId)
      setDefaultGramPrice(basePrice)

      if (!isFromInvoice) {
        const defStore = session?.default_scrap_store_id ?? session?.default_store_id ?? fStores[0]?.id ?? null
        const defSafe = session?.default_safe_id ?? fSafes[0]?.id ?? null
        const defBank = session?.default_bank_id ?? fBanks[0]?.id ?? null
        const defKarat = session?.default_karat_id ?? fKarats[0]?.id ?? null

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
          api.get(`/items/${chosenItemId}/details`, { params: { default_karat_id: defKarat } }).then((dres) => {
            if (!dres.data?.success || !dres.data?.data) return
            const detail = dres.data.data
            const price = pickItemPrice(detail) ?? basePrice
            setDefaultGramPrice(price)
            setEntry((prev) => {
              const w = n(prev.original_weight)
              const net = n(prev.line_total)
              if (prev.is_manual_net && net > 0 && w > 0) return { ...prev, item_id: chosenItemId, gram_price: Number((net / w).toFixed(4)) }
              return { ...prev, item_id: chosenItemId, gram_price: prev.gram_price !== null ? prev.gram_price : price }
            })
          }).catch(() => {})
        }
      }
    }).catch(() => notify.error('فشل جلب بيانات النموذج'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, isFromInvoice])

  useEffect(() => {
    if (!isFromInvoice || !sourceInvoice) return
    const key = String(sourceInvoice.id ?? sourceInvoiceId)
    if (sourceAppliedForId === key) return

    const inv = sourceInvoice
    const details = Array.isArray(inv.details) ? inv.details : []

    if (inv.contact) setContacts((prev) => mergeOptionById(prev, inv.contact))
    if (inv.store) setStores((prev) => mergeOptionById(prev, inv.store))
    if (inv.safe) setSafes((prev) => mergeOptionById(prev, inv.safe))
    if (inv.bank) setBanks((prev) => mergeOptionById(prev, inv.bank))

    form.setFieldsValue({
      contact_id: inv.contact_id ?? inv.contact?.id ?? undefined,
      doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs(),
      store_id: inv.store_id ?? inv.store?.id ?? null,
      safe_id: inv.safe_id ?? inv.safe?.id ?? null,
      bank_id: inv.bank_id ?? inv.bank?.id ?? null,
      payment_method: inv.payment_method || 'cash',
      reference_no: inv.doc_no ? `مرتجع فاتورة ${inv.doc_no}` : undefined,
      notes: inv.notes || undefined,
    })

    const activeDetails = details
      .map((det) => ({ det, rem: computeRemaining(det, returnedSummary[det.id]) }))
      .filter(({ rem }) => !rem.isFullyReturned)

    if (details.length > 0 && activeDetails.length === 0) {
      setAllFullyReturned(true)
      setSourceAppliedForId(key)
      return
    }

    setAllFullyReturned(false)
    const first = activeDetails[0]
    if (first) {
      const { det, rem } = first
      const w = rem.remainingWeight > 0 ? rem.remainingWeight : pickDetailWeight(det)
      const q = rem.remainingQty > 0 ? rem.remainingQty : toIntQty(det.quantity)
      const gp = n(det.gram_price) || (w > 0 ? Number((n(det.price_before_tax || det.net_amount) / w).toFixed(4)) : 0)
      const net = w > 0 && gp > 0 ? r2(w * gp) : r2(det.net_amount ?? det.price_with_tax)

      setEntry({
        item_id: det.item_id ?? defaultItemId ?? null,
        original_weight: w > 0 ? r3(w) : null,
        karat_id: det.karat_id ?? null,
        quantity: q,
        gram_price: gp > 0 ? gp : null,
        line_total: net > 0 ? net : null,
        is_manual_net: false,
        source_detail_id: det.id,
        remaining_weight: rem.remainingWeight,
        remaining_qty: rem.remainingQty,
      })
    }

    setSourceAppliedForId(key)
  }, [isFromInvoice, sourceInvoice, sourceInvoiceId, returnedSummary, sourceAppliedForId, form, defaultItemId])

  useEffect(() => {
    if (!isEdit) return
    setLoading(true)
    salesReturnsApi.goldEdit(id).then((res) => {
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
      form.setFieldsValue({ ...inv, doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs() })
      const firstDet = (inv.details || [])[0]
      if (firstDet) {
        const w = n(firstDet.original_weight ?? firstDet.weight)
        const net = firstDet.net_amount ?? firstDet.price_with_tax ?? firstDet.line_total ?? null
        const pr = n(firstDet.gram_price)
        setEntry({
          item_id: firstDet.item_id ?? fallbackItemId,
          original_weight: w > 0 ? w : null,
          karat_id: firstDet.karat_id ?? session?.default_karat_id ?? null,
          quantity: toIntQty(firstDet.quantity),
          gram_price: pr > 0 ? pr : null,
          line_total: net !== null && n(net) > 0 ? n(net) : null,
          is_manual_net: false,
          source_detail_id: firstDet.source_detail_id ?? null,
          remaining_weight: null,
          remaining_qty: null,
        })
      }
    }).catch(() => notify.error('فشل جلب بيانات المرتجع')).finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  useEffect(() => {
    if (isBankPayment && !form.getFieldValue('bank_id') && banks.length > 0) form.setFieldValue('bank_id', session?.default_bank_id ?? banks[0]?.id)
    if (isCashPayment && !form.getFieldValue('safe_id') && safes.length > 0) form.setFieldValue('safe_id', session?.default_safe_id ?? safes[0]?.id)
  }, [isBankPayment, isCashPayment, banks, safes, form, session?.default_bank_id, session?.default_safe_id])

  const summary = useMemo(() => {
    const weight = n(entry.original_weight)
    const priceVal = entry.gram_price !== null && entry.gram_price !== undefined ? n(entry.gram_price) : 0
    let netTotal = 0
    if (entry.is_manual_net && entry.line_total !== null && entry.line_total !== undefined && n(entry.line_total) > 0) netTotal = Number(Math.max(0, n(entry.line_total)).toFixed(2))
    else if (weight > 0 && priceVal > 0) netTotal = Number((weight * priceVal).toFixed(2))
    else if (entry.line_total !== null && entry.line_total !== undefined && n(entry.line_total) > 0) netTotal = Number(Math.max(0, n(entry.line_total)).toFixed(2))
    const purity = entry.karat_id ? (karatPurityMap[entry.karat_id] ?? defaultKaratPurity) : defaultKaratPurity
    const calibratedWeight = purity > 0 && defaultKaratPurity > 0 ? Number(((weight * purity) / defaultKaratPurity).toFixed(3)) : Number(weight.toFixed(3))
    return { netTotal, grossWeight: Number(weight.toFixed(3)), calibratedWeight }
  }, [entry, karatPurityMap, defaultKaratPurity])

  const clearEntryError = (field) => { setEntryErrors((prev) => { if (!prev[field]) return prev; const next = { ...prev }; delete next[field]; return next }) }

  const updateEntry = (patch) => {
    Object.keys(patch).forEach((k) => clearEntryError(k))
    setEntry((prev) => {
      const updated = { ...prev, ...patch }
      if ('quantity' in patch && !isFromInvoice) updated.quantity = toIntQty(patch.quantity)
      if ('gram_price' in patch && !isFromInvoice) {
        updated.is_manual_net = false
        const pr = patch.gram_price !== null && patch.gram_price !== undefined && patch.gram_price !== '' ? n(patch.gram_price) : null
        updated.gram_price = pr
        const w = n(updated.original_weight)
        if (w > 0 && pr !== null && pr > 0) updated.line_total = Number((w * pr).toFixed(2))
        else if (pr === null || pr === 0) updated.line_total = null
      }
      if ('original_weight' in patch) {
        const w = patch.original_weight !== null && patch.original_weight !== undefined && patch.original_weight !== '' ? n(patch.original_weight) : null
        updated.original_weight = w
        if (isFromInvoice) {
          updated.is_manual_net = false
          const gp = n(updated.gram_price)
          updated.line_total = w && w > 0 && gp > 0 ? Number((w * gp).toFixed(2)) : null
        } else if (w && w > 0) {
          if (updated.is_manual_net && updated.line_total !== null && updated.line_total !== undefined && n(updated.line_total) > 0) updated.gram_price = Number((n(updated.line_total) / w).toFixed(4))
          else if (updated.gram_price !== null && n(updated.gram_price) > 0) updated.line_total = Number((w * n(updated.gram_price)).toFixed(2))
          else if (defaultGramPrice !== null && defaultGramPrice > 0) { updated.gram_price = defaultGramPrice; updated.line_total = Number((w * defaultGramPrice).toFixed(2)) }
        } else if (!updated.is_manual_net) updated.line_total = null
      }
      return updated
    })
  }

  const handleNetChange = (v) => {
    if (isFromInvoice) return
    clearEntryError('netTotal')
    clearEntryError('gram_price')
    const parsed = v === null || v === undefined || String(v).trim() === '' ? null : n(v)
    setEntry((prev) => {
      if (parsed === null) return { ...prev, is_manual_net: false, line_total: null }
      const w = n(prev.original_weight)
      const nextGramPrice = parsed > 0 && w > 0 ? Number((parsed / w).toFixed(4)) : prev.gram_price
      return { ...prev, is_manual_net: true, line_total: parsed, gram_price: nextGramPrice }
    })
  }

  const validateBeforeSubmit = () => {
    const errs = {}
    if (!Number.isInteger(Number(entry.quantity)) || Number(entry.quantity) < 1) errs.quantity = true
    if (n(entry.original_weight) <= 0) errs.original_weight = true
    if (n(summary.netTotal) <= 0) errs.netTotal = true

    if (isFromInvoice) {
      if (entry.remaining_weight != null && n(entry.original_weight) > n(entry.remaining_weight) + 0.0001) {
        errs.original_weight = true
        notify.error(`الوزن المدخل يتجاوز الوزن المتبقي (${fmtW(entry.remaining_weight)} جم)`)
        setEntryErrors(errs)
        return false
      }
      if (entry.remaining_qty != null && toIntQty(entry.quantity) > n(entry.remaining_qty)) {
        errs.quantity = true
        notify.error(`العدد المدخل يتجاوز العدد المتبقي (${entry.remaining_qty})`)
        setEntryErrors(errs)
        return false
      }
    }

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
      const res = await salesReturnsApi.goldPrint(savedRow.id)
      if (res.data?.success) { setPrintingPayload(res.data.data); setPrintOpen(true); return }
    } catch {}
    setPrintingPayload({ invoice: savedRow, printed_by: session?.name || '' })
    setPrintOpen(true)
  }

  const showSavedConfirm = (savedRow) => {
    const confirmInstance = Modal.confirm({
      centered: true,
      closable: true,
      maskClosable: false,
      icon: <PrinterOutlined style={{ color: '#b91c1c' }} />,
      title: 'تم حفظ مرتجع الذهب بنجاح',
      content: `رقم المستند (${savedRow?.doc_no || '—'}). هل تريد طباعة المرتجع؟`,
      footer: (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <Button danger type="primary" onClick={() => confirmInstance.destroy()}>
            إغلاق
          </Button>
          <Button
            onClick={() => {
              confirmInstance.destroy()
              navigate('/sales-return-gold')
            }}
          >
            القائمة
          </Button>
          <Button
            type="primary"
            style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
            onClick={() => {
              confirmInstance.destroy()
              triggerPrint(savedRow)
            }}
          >
            طباعة
          </Button>
        </div>
      ),
    })
  }

  const handleSubmit = async () => {
    let values
    try { values = await form.validateFields() } catch { notify.error('يرجى تعبئة الحقول الإجبارية في المرتجع'); return }
    if (!validateBeforeSubmit()) return
    setSaving(true)
    try {
      const w = r3(entry.original_weight)
      const net = r2(summary.netTotal)
      const gramP = w > 0 ? Number((net / w).toFixed(4)) : n(entry.gram_price)
      const paidAmount = paymentMethod === 'credit' ? 0 : net
      const remainingAmount = r2(Math.max(0, net - paidAmount))

      const payload = {
        ...values,
        branch_id: values.branch_id || session?.branch_id,
        store_id: values.store_id ?? null,
        safe_id: values.safe_id ?? null,
        bank_id: isBankPayment ? (values.bank_id ?? null) : null,
        discount_amount: 0,
        price_before_tax: net,
        tax_amount: 0,
        price_after_discount: net,
        price_with_tax: net,
        doc_date: values.doc_date ? values.doc_date.format('YYYY-MM-DD HH:mm') : dayjs().format('YYYY-MM-DD HH:mm'),
        gold_type: GOLD_TYPE,
        source_invoice_id: isFromInvoice ? (sourceInvoice?.id ?? Number(sourceInvoiceId)) : undefined,
        total_weight: summary.grossWeight,
        total_quantity: toIntQty(entry.quantity),
        total_original_weight: summary.grossWeight,
        total_gross_weight: summary.calibratedWeight,
        total_amount: net,
        paid_amount: paidAmount,
        remaining_amount: remainingAmount,
        details: [{
          store_id: values.store_id ?? null,
          item_id: entry.item_id ?? defaultItemId ?? null,
          karat_id: entry.karat_id ?? null,
          gold_type: GOLD_TYPE,
          source_detail_id: entry.source_detail_id ?? null,
          quantity: toIntQty(entry.quantity),
          weight: w,
          original_weight: w,
          stone_weight: 0,
          net_weight: w,
          gross_weight: r3(summary.calibratedWeight),
          gram_price: gramP,
          discount_amount: 0,
          tax_rate: 0,
          tax_amount: 0,
          price_before_tax: net,
          price_after_discount: net,
          price_with_tax: net,
          net_amount: net,
        }],
      }
      const res = isEdit ? await salesReturnsApi.goldUpdate(id, payload) : await salesReturnsApi.goldStore(payload)
      if (res.data?.success) {
        const savedRow = res.data.data
        notify.success(res.data.message || 'تم الحفظ')
        navigate('/sales-return-gold', { replace: true })
        if (!isFromInvoice) {
          resetFormAndEntry({
            storeId: values.store_id,
            safeId: values.safe_id,
            bankId: values.bank_id,
            karatId: entry.karat_id,
          })
        }
        showSavedConfirm(savedRow)
      } else notify.error(res.data?.message || 'فشل الحفظ')
    } catch (e) { notify.error(e.response?.data?.message || 'فشل الحفظ') } finally { setSaving(false) }
  }

  const summaryCards = [
    { label: 'الصافي', value: fmtMoney(summary.netTotal), highlight: true, large: true },
    { label: 'الوزن القائم', value: fmtW(summary.grossWeight), highlight: true },
    { label: 'الوزن المعاير', value: fmtW(summary.calibratedWeight), highlight: true },
  ]

  return (
    <div className="invoice-page-shell invoice-bottom-dock-layout" style={{ background: '#ffffff' }}>
      <Card
        size="small"
        style={{ background: '#ffffff' }}
        title={
          <span>
            <RollbackOutlined style={{ color: '#b91c1c', marginLeft: 8 }} />
            {isEdit
              ? 'تعديل مرتجع ذهب'
              : (isFromInvoice ? `مرتجع ذهب — فاتورة ${sourceInvoice?.doc_no || sourceInvoiceId || ''}` : 'مرتجع ذهب')}
          </span>
        }
        extra={<Space><Button size="small" icon={<ArrowRightOutlined />} onClick={() => navigate('/sales-return-gold')}>رجوع</Button></Space>}
      >
        {allFullyReturned && (
          <Alert
            type="success"
            showIcon
            icon={<CheckCircleOutlined />}
            message="تم الارجاع الكامل لهذه الفاتورة"
            description="تم ارجاع كامل الوزن والكمية لهذه الفاتورة. لا يمكن إنشاء مرتجع جديد لها."
            style={{ marginBottom: 12 }}
          />
        )}

        <Form form={form} layout="horizontal" dir="rtl" labelAlign="right" colon={false} disabled={loading || sourceLoading || allFullyReturned} className="premium-invoice-form">
          <Row gutter={[12, 12]}>
            <Col xs={24} lg={8}>
              <Card size="small" className="premium-card" style={{ height: '100%', background: '#ffffff' }}>
                <Form.Item label="العميل" required>
                  <Space.Compact style={{ width: '100%' }}>
                    <Form.Item name="contact_id" noStyle rules={[{ required: true, message: 'مطلوب' }]}>
                      <Select
                        size="small" allowClear showSearch optionFilterProp="label"
                        placeholder="اختر العميل" disabled={isFromInvoice}
                        style={{ width: '100%' }}
                        options={contacts.map((c) => ({ value: c.id, label: c.name }))}
                      />
                    </Form.Item>
                    {!isFromInvoice && (
                      <Tooltip title="إضافة عميل"><Button size="small" icon={<UserAddOutlined />} onClick={() => setCustomerModalOpen(true)} /></Tooltip>
                    )}
                  </Space.Compact>
                </Form.Item>
                <Form.Item name="store_id" label="خزينة الذهب" rules={[{ required: true, message: 'مطلوب' }]}>
                  <Select size="small" allowClear placeholder="اختر الخزينة" disabled={isFromInvoice} options={stores.map((s) => ({ value: s.id, label: s.name }))} />
                </Form.Item>
                <Form.Item name="safe_id" label="صندوق نقدية" rules={[{ required: isCashPayment, message: 'مطلوب' }]} style={{ marginBottom: 0 }}>
                  <Select size="small" allowClear disabled={isBankPayment} placeholder="اختر الصندوق" options={safes.map((s) => ({ value: s.id, label: s.name }))} />
                </Form.Item>
              </Card>
            </Col>
            <Col xs={24} lg={16}>
              <Card size="small" className="premium-card" style={{ height: '100%', background: '#ffffff' }}>
                <Row gutter={[10, 8]}>
                  <Col xs={24} sm={12}><Form.Item name="doc_date" label="التاريخ" rules={[{ required: true, message: 'مطلوب' }]}><DatePicker size="small" showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} /></Form.Item></Col>
                  <Col xs={24} sm={12}><Form.Item name="reference_no" label="رقم المرجع"><Input size="small" placeholder="رقم المرجع" /></Form.Item></Col>
                  <Col xs={24} sm={12}><Form.Item name="payment_method" label="طريقة الدفع"><Select size="small" options={[{ value: 'cash', label: 'نقدي' }, { value: 'credit', label: 'آجل' }, { value: 'bank', label: 'تحويل / بنك' }]} /></Form.Item></Col>
                  <Col xs={24} sm={12}>{isBankPayment ? <Form.Item name="bank_id" label="البنك" rules={[{ required: true, message: 'اختر البنك' }]}><Select size="small" allowClear placeholder="اختر البنك" options={banks.map((b) => ({ value: b.id, label: b.name }))} /></Form.Item> : <Form.Item label="البنك"><Input size="small" disabled placeholder="—" /></Form.Item>}</Col>
                  <Col xs={24}><Form.Item name="notes" label="ملاحظات" style={{ marginBottom: 0 }}><Input.TextArea rows={2} placeholder="ملاحظات..." /></Form.Item></Col>
                </Row>
              </Card>
            </Col>
          </Row>
          <Card
            size="small"
            className="premium-card"
            style={{ marginTop: 14, background: '#fff8f8', border: '1.5px solid #f5b5b5', borderRadius: 12, padding: '6px 4px' }}
            title={
              <span style={{ fontWeight: 800, color: '#881313', fontSize: 15.5 }}>
                <RollbackOutlined style={{ color: '#b91c1c', marginLeft: 6 }} />
                تفاصيل الذهب المرتجع والمبلغ
                {isFromInvoice && entry.remaining_weight != null && (
                  <span style={{ marginRight: 10, fontSize: 13, color: '#b91c1c', fontWeight: 700 }}>
                    (المتبقي المتاح للإرجاع: {fmtW(entry.remaining_weight)} جم)
                  </span>
                )}
              </span>
            }
          >
            <Row gutter={[14, 14]} align="middle">
              <Col xs={12} sm={8} md={5}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#5c1414' }}>الوزن (جرام) <span style={{ color: '#ff4d4f' }}>*</span></label>
                  <InputNumber
                    size="large" min={0}
                    max={isFromInvoice && entry.remaining_weight != null ? r3(entry.remaining_weight) : undefined}
                    step={0.001} placeholder="0.000" value={entry.original_weight}
                    status={entryErrors.original_weight ? 'error' : undefined}
                    {...freeNumProps}
                    onChange={(v) => updateEntry({ original_weight: v })}
                    style={{ width: '100%', fontWeight: 800, fontSize: 16, borderColor: entryErrors.original_weight ? '#ff4d4f' : '#e08282' }}
                  />
                </div>
              </Col>
              <Col xs={12} sm={8} md={4}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#5c1414' }}>العيار</label>
                  <Select size="small" allowClear placeholder="العيار" disabled={isFromInvoice} value={entry.karat_id} options={karats.map((k) => ({ value: k.id, label: k.name }))} onChange={(v) => updateEntry({ karat_id: v })} style={{ width: '100%' }} />
                </div>
              </Col>
              <Col xs={12} sm={8} md={4}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#5c1414' }}>العدد</label>
                  <InputNumber
                    size="large" min={1}
                    max={isFromInvoice && entry.remaining_qty != null ? entry.remaining_qty : undefined}
                    step={1} value={entry.quantity}
                    disabled={isFromInvoice}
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
                  <label style={{ fontSize: 14.5, fontWeight: 800, color: '#5c1414' }}>سعر الجرام</label>
                  <InputNumber
                    size="large" min={0} step={0.01} placeholder="0.00" value={entry.gram_price}
                    disabled={isFromInvoice}
                    status={entryErrors.gram_price ? 'error' : undefined}
                    {...freeNumProps}
                    onChange={(v) => updateEntry({ gram_price: v })}
                    style={{ width: '100%', fontWeight: 800, fontSize: 16, borderColor: entryErrors.gram_price ? '#ff4d4f' : '#e08282' }}
                  />
                </div>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 14.5, fontWeight: 900, color: '#991b1b' }}>الصافي <span style={{ color: '#ff4d4f' }}>*</span></label>
                  <InputNumber
                    size="large" min={0} step={0.01} placeholder="0.00"
                    value={summary.netTotal > 0 || entry.line_total !== null ? (entry.is_manual_net ? entry.line_total : summary.netTotal) : null}
                    disabled={isFromInvoice}
                    status={entryErrors.netTotal ? 'error' : undefined}
                    {...freeNumProps}
                    onChange={(v) => handleNetChange(v)}
                    style={{ width: '100%', fontWeight: 900, fontSize: 20, color: '#991b1b', background: '#fef2f2', borderWidth: 2, borderColor: entryErrors.netTotal ? '#ff4d4f' : '#dc2626' }}
                  />
                </div>
              </Col>
            </Row>
          </Card>
        </Form>
      </Card>
      <div className="invoice-bottom-dock" dir="rtl">
        <div className="invoice-dock-action">
          <Button type="primary" size="large" icon={<SaveOutlined />} loading={saving} disabled={allFullyReturned} onClick={handleSubmit} className="invoice-dock-save-btn">حفظ المرتجع</Button>
        </div>
        <div className="invoice-dock-totals">
          {summaryCards.map((item) => (<div key={item.label} className={`dock-total-pill ${item.highlight ? 'is-highlight' : ''} ${item.large ? 'is-large' : ''}`}><span className="dock-total-label">{item.label}</span><span className="dock-total-value">{item.value}</span></div>))}
          <div className="dock-total-net"><span>الإجمالي النهائي</span><span className="dock-total-net-amount">{fmtMoney(summary.netTotal)}<RiyalIcon width={13} height={13} /></span></div>
        </div>
      </div>
      <ContactFormModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} contact={null} type="customer" onSaved={(newC) => { if (newC?.id) { setContacts((prev) => [newC, ...prev]); form.setFieldsValue({ contact_id: newC.id }) } }} />
      <SalesInvoicePrint open={printOpen} onClose={() => setPrintOpen(false)} payload={printingPayload} />
    </div>
  )
}