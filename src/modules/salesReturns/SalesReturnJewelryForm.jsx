import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Card, Form, Input, InputNumber, Select, Row, Col, DatePicker,
  Button, Space, Tooltip, Table, Modal, Alert
} from 'antd'
import {
  SaveOutlined, ArrowRightOutlined, UserAddOutlined,
  DeleteOutlined, PrinterOutlined, RollbackOutlined, CheckCircleOutlined
} from '@ant-design/icons'
import { RiyalIcon } from 'riyal/react'
import dayjs from 'dayjs'
import ContactFormModal from '../contacts/ContactFormModal.jsx'
import SalesInvoicePrint from '../salesInvoices/SalesInvoicePrint.jsx'
import notify from '../../lib/notify.jsx'
import api from '../../lib/api.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { salesReturnsApi } from './salesReturnsApi.jsx'
import { costCentersApi } from '../costCenters/costCentersApi'
import { useSourceInvoice, computeRemaining, pickDetailWeight } from './useSourceInvoice.jsx'
import '../../styles/invoice-layout.css'

const GOLD_TYPE = 'worked'

const n = (v) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

const r2 = (v) => Number(n(v).toFixed(2))
const r3 = (v) => Number(n(v).toFixed(3))

const toIntQty = (v) => {
  const x = Math.floor(n(v))
  return x >= 1 ? x : 1
}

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
  parser: (value) => {
    if (!value) return ''
    return String(value).replace(/[^0-9.-]/g, '')
  },
}

const pickItemWeight = (item) => {
  for (const f of ['weight', 'net_weight', 'original_weight', 'gross_weight']) {
    const v = n(item?.[f])
    if (v > 0) return v
  }
  return null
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
  if (!item) return 0
  const candidates = [
    item?.tax?.rate,
    item?.tax?.percent,
    item?.tax_rate,
    item?.tax_percent,
    item?.vat_rate,
    item?.vat_percent,
  ]
  for (const c of candidates) {
    if (c !== null && c !== undefined && String(c).trim() !== '') {
      const num = Number(c)
      if (Number.isFinite(num) && num >= 0) return num
    }
  }
  return 0
}

const extractList = (res) => {
  const raw = res?.data?.data ?? res?.data ?? []
  if (Array.isArray(raw)) return raw
  if (Array.isArray(raw?.data)) return raw.data
  if (Array.isArray(raw?.items)) return raw.items
  return []
}

const mergeOptionById = (list, entity) => {
  if (!entity?.id) return list
  if (list.some((x) => String(x.id) === String(entity.id))) return list
  return [entity, ...list]
}

const makeRow = ({ storeId = null, karatId = null, item = null } = {}) => {
  const serverTax = item ? pickItemTax(item) : 0
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    item_id: item?.id ?? null,
    gold_type: GOLD_TYPE,
    original_weight: item ? pickItemWeight(item) : null,
    karat_id: item?.karat_id ?? karatId ?? null,
    quantity: 1,
    gram_price: item ? pickItemPrice(item) : null,
    making_charge: n(item?.making_charge_sale ?? item?.making_charge),
    discount_amount: 0,
    server_tax_percent: serverTax,
    tax_percent: serverTax,
    line_total: null,
    is_manual_net: false,
    store_id: item?.store_id ?? storeId,
    source_detail_id: null,
    remaining_weight: null,
    remaining_qty: null,
  }
}

const isRowCompletelyEmpty = (r) =>
  !r.item_id &&
  (r.original_weight === null || r.original_weight === undefined || String(r.original_weight) === '') &&
  (r.gram_price === null || r.gram_price === undefined || String(r.gram_price) === '') &&
  (r.line_total === null || r.line_total === undefined || String(r.line_total) === '')

export default function SalesReturnJewelryForm() {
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
  const [rowErrors, setRowErrors] = useState({})

  const [contacts, setContacts] = useState([])
  const [stores, setStores] = useState([])
  const [safes, setSafes] = useState([])
  const [banks, setBanks] = useState([])
  const [karats, setKarats] = useState([])
  const [costCenters, setCostCenters] = useState([])
  const [items, setItems] = useState([])
  const [rows, setRows] = useState([makeRow()])

  const {
    invoiceId: sourceInvoiceId,
    isFromInvoice,
    sourceInvoice,
    returnedSummary,
    loading: sourceLoading,
  } = useSourceInvoice('jewelry', { enabled: !isEdit })

  const [sourceAppliedForId, setSourceAppliedForId] = useState(null)
  const [allFullyReturned, setAllFullyReturned] = useState(false)

  const headerStoreId = Form.useWatch('store_id', form) ?? null
  const headerKaratId = session?.default_karat_id ?? null
  const paymentMethod = Form.useWatch('payment_method', form)

  const isCashPayment = paymentMethod === 'cash'
  const isBankPayment = paymentMethod === 'bank' || paymentMethod === 'transfer'

  const showWorkedGoldTaxCols =
    (session?.tax_enabled ?? true) && (session?.show_tax_worked_gold ?? true)

  const karatPurityMap = useMemo(() => {
    const m = {}
    karats.forEach((k) => { m[k.id] = n(k.the_value ?? k.name) })
    return m
  }, [karats])

  const isKarat24 = (karatId) => {
    if (!karatId) return false
    const karat = karats.find((k) => String(k.id) === String(karatId))
    if (!karat) return false
    const purity = n(karat.the_value ?? karat.name)
    return String(karat.name ?? '').includes('24') || Number(karat.name) === 24 || purity === 24
  }

  const resolveTaxPercent = (row, nextKaratId = row.karat_id) => {
    if (isKarat24(nextKaratId)) return 0
    return n(row?.server_tax_percent ?? row?.tax_percent)
  }

  const defaultKaratPurity = useMemo(() => {
    const p = headerKaratId ? karatPurityMap[headerKaratId] : 0
    return p > 0 ? p : 24
  }, [headerKaratId, karatPurityMap])

  const resetFormAndTable = (defaults = {}) => {
    const defStore = defaults.storeId ?? session?.default_worked_store_id ?? session?.default_store_id ?? stores[0]?.id ?? null
    const defSafe = defaults.safeId ?? session?.default_safe_id ?? safes[0]?.id ?? null
    const defBank = defaults.bankId ?? session?.default_bank_id ?? banks[0]?.id ?? null
    const defKarat = defaults.karatId ?? session?.default_karat_id ?? karats[0]?.id ?? null
    const defCostCenter = defaults.costCenterId ?? session?.default_cost_center_id ?? undefined

    setRowErrors({})
    form.resetFields()
    form.setFieldsValue({
      doc_date: dayjs(),
      contact_id: session?.default_customer_id ?? undefined,
      store_id: defStore,
      safe_id: defSafe,
      bank_id: defBank,
      cost_center_id: defCostCenter,
      payment_method: 'cash',
      reference_no: undefined,
      notes: undefined,
    })
    setRows([makeRow({ storeId: defStore, karatId: defKarat })])
  }

  useEffect(() => {
    costCentersApi.list({ branch_id: session?.branch_id })
      .then((res) => {
        const list = extractList(res)
        if (list.length > 0) setCostCenters(list)
      })
      .catch(() => {})
  }, [session?.branch_id])

  useEffect(() => {
    if (isEdit) return

    salesReturnsApi.jewelryCreate({ branch_id: session?.branch_id })
      .then((res) => {
        if (!res.data?.success) return
        const d = res.data.data || {}
        const fItems = d.items || []
        const fKarats = d.karats || []
        const fStores = d.stores || []
        const fSafes = d.safes || []
        const fBanks = d.banks || []
        const fCostCenters = d.cost_centers || d.costCenters || []

        setContacts((prev) => d.contacts || prev)
        setStores((prev) => fStores.length ? fStores : prev)
        setSafes((prev) => fSafes.length ? fSafes : prev)
        setBanks((prev) => fBanks.length ? fBanks : prev)
        setKarats((prev) => fKarats.length ? fKarats : prev)
        if (fCostCenters.length > 0) setCostCenters(fCostCenters)
        setItems(fItems)

        if (!isFromInvoice) {
          const defStore =
            session?.default_worked_store_id ?? session?.default_store_id ?? fStores[0]?.id ?? null
          const defSafe = session?.default_safe_id ?? fSafes[0]?.id ?? null
          const defBank = session?.default_bank_id ?? fBanks[0]?.id ?? null
          const defKarat = session?.default_karat_id ?? fKarats[0]?.id ?? null
          const defCostCenter = session?.default_cost_center_id ?? undefined

          form.setFieldsValue({
            doc_date: dayjs(),
            contact_id: session?.default_customer_id ?? undefined,
            store_id: defStore,
            safe_id: defSafe,
            bank_id: defBank,
            cost_center_id: defCostCenter,
            payment_method: 'cash',
          })

          const initialItem =
            fItems.find((i) => i.id === session?.default_item_id) || fItems[0] || null

          if (!initialItem) {
            setRows([makeRow({ storeId: defStore, karatId: defKarat })])
            return
          }

          const initKaratId = initialItem.karat_id ?? defKarat
          const initServerTax = pickItemTax(initialItem)
          const is24 = fKarats.some((k) => {
            if (String(k.id) !== String(initKaratId)) return false
            const p = n(k.the_value ?? k.name)
            return String(k.name ?? '').includes('24') || Number(k.name) === 24 || p === 24
          })
          const seed = {
            ...makeRow({ storeId: defStore, karatId: initKaratId, item: initialItem }),
            server_tax_percent: initServerTax,
            tax_percent: is24 ? 0 : initServerTax,
          }
          setRows([seed, makeRow({ storeId: defStore, karatId: defKarat })])

          api.get(`/items/${initialItem.id}/details`, { params: { default_karat_id: defKarat } })
            .then((dres) => {
              if (!dres.data?.success || !dres.data?.data) return
              const detail = dres.data.data
              const mergedItem = { ...initialItem, ...detail }
              const serverTax = pickItemTax(mergedItem)
              const targetKarat = mergedItem.karat_id ?? defKarat
              const targetIs24 = fKarats.some((k) => {
                if (String(k.id) !== String(targetKarat)) return false
                const p = n(k.the_value ?? k.name)
                return String(k.name ?? '').includes('24') || Number(k.name) === 24 || p === 24
              })

              setRows((prev) => {
                if (!prev.length) return prev
                const next = [...prev]
                const idx = next.findIndex((r) => String(r.item_id) === String(initialItem.id))
                if (idx === -1) return prev
                next[idx] = {
                  ...next[idx],
                  original_weight: pickItemWeight(mergedItem),
                  karat_id: targetKarat,
                  gram_price: pickItemPrice(mergedItem),
                  server_tax_percent: serverTax,
                  tax_percent: targetIs24 ? 0 : serverTax,
                  line_total: null,
                  is_manual_net: false,
                }
                return next
              })
            })
            .catch(() => {})
        }
      })
      .catch(() => notify.error('فشل جلب بيانات نموذج مرتجع المصاغ'))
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

    details.forEach((det) => {
      if (det.item) setItems((prev) => mergeOptionById(prev, det.item))
    })

    form.setFieldsValue({
      contact_id: inv.contact_id ?? inv.contact?.id ?? undefined,
      doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs(),
      store_id: inv.store_id ?? inv.store?.id ?? null,
      safe_id: inv.safe_id ?? inv.safe?.id ?? null,
      bank_id: inv.bank_id ?? inv.bank?.id ?? null,
      cost_center_id: inv.cost_center_id ?? session?.default_cost_center_id ?? undefined,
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

    if (activeDetails.length > 0) {
      const mapped = activeDetails.map(({ det, rem }, idx) => {
        const w = rem.remainingWeight > 0 ? rem.remainingWeight : pickDetailWeight(det)
        const q = rem.remainingQty > 0 ? rem.remainingQty : toIntQty(det.quantity)
        const kId = det.karat_id ?? session?.default_karat_id ?? null
        const rawTax = pickItemTax(det) || pickItemTax(det.item)
        const k24 = isKarat24(kId)
        const ratio = pickDetailWeight(det) > 0 ? w / pickDetailWeight(det) : 1
        return {
          key: `src-${det.id || idx}-${Date.now()}`,
          item_id: det.item_id ?? null,
          gold_type: GOLD_TYPE,
          original_weight: w > 0 ? r3(w) : null,
          karat_id: kId,
          quantity: q,
          gram_price: n(det.gram_price) > 0 ? n(det.gram_price) : null,
          making_charge: n(det.making_charge),
          discount_amount: r2(n(det.discount_amount) * ratio),
          server_tax_percent: rawTax,
          tax_percent: k24 ? 0 : rawTax,
          line_total: null,
          is_manual_net: false,
          store_id: det.store_id ?? inv.store_id ?? null,
          source_detail_id: det.id,
          remaining_weight: rem.remainingWeight,
          remaining_qty: rem.remainingQty,
        }
      })
      setRows(mapped)
    }

    setSourceAppliedForId(key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFromInvoice, sourceInvoice, sourceInvoiceId, returnedSummary, sourceAppliedForId])

  useEffect(() => {
    if (!isEdit) return
    setLoading(true)
    salesReturnsApi.jewelryEdit(id)
      .then((res) => {
        if (!res.data?.success || !res.data?.data) return
        const d = res.data.data
        if (d.contacts) setContacts(d.contacts)
        if (d.stores) setStores(d.stores)
        if (d.safes) setSafes(d.safes)
        if (d.banks) setBanks(d.banks)
        if (d.karats) setKarats(d.karats)
        const fCostCenters = d.cost_centers || d.costCenters || []
        if (fCostCenters.length > 0) setCostCenters(fCostCenters)
        if (d.items) setItems(d.items)

        const inv = d.invoice
        if (!inv) return
        form.setFieldsValue({
          ...inv,
          cost_center_id: inv.cost_center_id ?? session?.default_cost_center_id ?? undefined,
          doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs(),
        })
        const mapped = (inv.details || []).map((det, idx) => {
          const w = n(det.original_weight ?? det.weight)
          const kId = det.karat_id ?? session?.default_karat_id ?? null
          const matchedItem = (d.items || []).find((it) => String(it.id) === String(det.item_id))
          const rawTax = pickItemTax(det) || pickItemTax(matchedItem)
          const k24 = (d.karats || []).some((k) => {
            if (String(k.id) !== String(kId)) return false
            const p = n(k.the_value ?? k.name)
            return String(k.name ?? '').includes('24') || Number(k.name) === 24 || p === 24
          })
          return {
            key: det.id || `${idx}-${Date.now()}`,
            item_id: det.item_id ?? null,
            gold_type: GOLD_TYPE,
            original_weight: w > 0 ? w : null,
            karat_id: kId,
            quantity: toIntQty(det.quantity),
            gram_price: n(det.gram_price) > 0 ? n(det.gram_price) : null,
            making_charge: n(det.making_charge),
            discount_amount: n(det.discount_amount),
            server_tax_percent: rawTax,
            tax_percent: k24 ? 0 : rawTax,
            line_total: det.net_amount ?? det.price_with_tax ?? det.line_total ?? null,
            is_manual_net: false,
            store_id: det.store_id ?? inv.store_id ?? null,
            source_detail_id: det.source_detail_id ?? null,
            remaining_weight: null,
            remaining_qty: null,
          }
        })
        setRows(mapped.length
          ? mapped
          : [makeRow({ storeId: inv.store_id, karatId: session?.default_karat_id ?? null })])
      })
      .catch(() => notify.error('فشل جلب بيانات المرتجع'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  useEffect(() => {
    if (!karats.length) return
    setRows((prev) => prev.map((r) => {
      const baseServerTax = n(r.server_tax_percent ?? r.tax_percent)
      const nextTax = isKarat24(r.karat_id) ? 0 : baseServerTax
      if (nextTax === n(r.tax_percent) && r.server_tax_percent !== undefined) return r
      return {
        ...r,
        server_tax_percent: baseServerTax,
        tax_percent: nextTax,
      }
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [karats])

  useEffect(() => {
    if (isBankPayment && !form.getFieldValue('bank_id') && banks.length > 0) {
      form.setFieldValue('bank_id', session?.default_bank_id ?? banks[0]?.id)
    }
    if (isCashPayment && !form.getFieldValue('safe_id') && safes.length > 0) {
      form.setFieldValue('safe_id', session?.default_safe_id ?? safes[0]?.id)
    }
  }, [isBankPayment, isCashPayment, banks, safes, form, session?.default_bank_id, session?.default_safe_id])

  const computedRows = useMemo(() => {
    return rows.map((r) => {
      const weight = n(r.original_weight)
      const qty = toIntQty(r.quantity)
      const gramPrice = r.gram_price !== null && r.gram_price !== undefined ? n(r.gram_price) : 0
      const makingCharge = n(r.making_charge)
      const taxPct = resolveTaxPercent(r, r.karat_id)
      const taxFactor = 1 + taxPct / 100

      const baseAmount = r2(weight * (gramPrice + makingCharge))
      let discAmt = r2(r.discount_amount)
      let beforeTax = 0
      let taxAmount = 0
      let netLineTotal = 0

      if (r.is_manual_net && r.line_total !== null && r.line_total !== undefined && n(r.line_total) > 0) {
        netLineTotal = r2(Math.max(0, n(r.line_total)))
        beforeTax = taxPct > 0 ? r2(netLineTotal / taxFactor) : netLineTotal
        taxAmount = r2(netLineTotal - beforeTax)
        discAmt = r2(Math.max(0, baseAmount - beforeTax))
      } else {
        beforeTax = r2(Math.max(0, baseAmount - discAmt))
        taxAmount = r2((beforeTax * taxPct) / 100)
        netLineTotal = r2(beforeTax + taxAmount)
      }

      const purity = r.karat_id ? (karatPurityMap[r.karat_id] ?? defaultKaratPurity) : defaultKaratPurity
      const calibratedWeight = purity > 0 && defaultKaratPurity > 0
        ? r3((weight * purity) / defaultKaratPurity)
        : r3(weight)

      return {
        ...r,
        quantity: qty,
        tax_percent: taxPct,
        discount_amount: discAmt,
        beforeTax,
        taxAmount,
        netRowTotal: netLineTotal,
        calibratedWeight,
      }
    })
  }, [rows, karats, karatPurityMap, defaultKaratPurity])

  const summary = useMemo(() => {
    const grossSales = r2(
      computedRows.reduce((s, r) => s + n(r.original_weight) * (n(r.gram_price) + n(r.making_charge)), 0)
    )
    const totalDiscountValue = r2(computedRows.reduce((s, r) => s + r.discount_amount, 0))
    const beforeTax = r2(computedRows.reduce((s, r) => s + r.beforeTax, 0))
    const totalVat = r2(computedRows.reduce((s, r) => s + r.taxAmount, 0))
    const netTotal = r2(beforeTax + totalVat)
    const grossWeight = r3(computedRows.reduce((s, r) => s + n(r.original_weight), 0))
    const totalQty = computedRows.reduce((s, r) => s + toIntQty(r.quantity), 0)
    const calibratedWeight = r3(computedRows.reduce((s, r) => s + n(r.calibratedWeight), 0))
    const totalMaking = r2(computedRows.reduce((s, r) => s + n(r.original_weight) * n(r.making_charge), 0))
    return {
      grossSales,
      totalDiscountValue,
      beforeTax,
      totalVat,
      netTotal,
      grossWeight,
      totalQty,
      calibratedWeight,
      totalMaking,
    }
  }, [computedRows])

  const clearRowFieldError = (key, field) => {
    setRowErrors((prev) => {
      if (!prev[key]) return prev
      const nextKeyErr = { ...prev[key] }
      delete nextKeyErr[field]
      const nextAll = { ...prev }
      if (Object.keys(nextKeyErr).length === 0) delete nextAll[key]
      else nextAll[key] = nextKeyErr
      return nextAll
    })
  }

  const updateRow = (key, patch) => {
    Object.keys(patch).forEach((k) => clearRowFieldError(key, k))
    setRows((prev) => prev.map((r) => {
      if (r.key !== key) return r
      const fromInvRow = isFromInvoice && Boolean(r.source_detail_id)
      const next = { ...r, ...patch }
      if ('quantity' in patch && !fromInvRow) next.quantity = toIntQty(patch.quantity)

      if ('karat_id' in patch) {
        const baseServerTax = n(r.server_tax_percent ?? r.tax_percent)
        next.server_tax_percent = baseServerTax
        next.tax_percent = resolveTaxPercent(next, patch.karat_id)
      }

      if (('gram_price' in patch || 'discount_amount' in patch || 'karat_id' in patch) || ('original_weight' in patch && fromInvRow)) {
        next.is_manual_net = false
        next.line_total = null
      } else if ('original_weight' in patch) {
        next.is_manual_net = false
      }

      if ('original_weight' in patch && !fromInvRow && r.is_manual_net && r.line_total !== null && r.line_total !== undefined) {
        const w = n(patch.original_weight)
        const taxPct = n(next.tax_percent)
        const taxFactor = 1 + taxPct / 100
        const beforeTax = taxPct > 0 ? n(r.line_total) / taxFactor : n(r.line_total)
        if (w > 0) next.gram_price = Number(Math.max(0, (beforeTax / w) - n(next.making_charge)).toFixed(4))
      }
      return next
    }))
  }

  const handleNetChange = (key, v) => {
    if (isFromInvoice) return
    clearRowFieldError(key, 'netRowTotal')
    clearRowFieldError(key, 'gram_price')
    if (v === null || v === undefined || String(v).trim() === '') {
      setRows((prev) => prev.map((r) => (
        r.key === key ? { ...r, is_manual_net: false, line_total: null } : r
      )))
      return
    }
    const val = n(v)
    setRows((prev) => prev.map((r) => {
      if (r.key !== key) return r
      const taxPct = resolveTaxPercent(r, r.karat_id)
      const taxFactor = 1 + taxPct / 100
      const beforeTax = taxPct > 0 ? r2(val / taxFactor) : r2(val)
      const weight = n(r.original_weight)
      const mc = n(r.making_charge)
      const nextGramPrice = weight > 0 ? Number(Math.max(0, (beforeTax / weight) - mc).toFixed(4)) : r.gram_price
      const baseAmt = r2(weight * (n(nextGramPrice) + mc))
      const newDisc = r2(Math.max(0, baseAmt - beforeTax))
      return {
        ...r,
        tax_percent: taxPct,
        is_manual_net: true,
        line_total: val,
        gram_price: nextGramPrice,
        discount_amount: newDisc,
      }
    }))
  }

  const applyItemDataToRow = (key, found) => {
    clearRowFieldError(key, 'item_id')
    clearRowFieldError(key, 'original_weight')
    clearRowFieldError(key, 'gram_price')
    clearRowFieldError(key, 'netRowTotal')
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === key)
      if (idx === -1) return prev
      const next = [...prev]

      if (!found) {
        next[idx] = {
          ...next[idx],
          item_id: null,
          gold_type: GOLD_TYPE,
          original_weight: null,
          gram_price: null,
          making_charge: 0,
          server_tax_percent: 0,
          tax_percent: 0,
          line_total: null,
          is_manual_net: false,
        }
        return next
      }

      const targetKarat = found.karat_id ?? headerKaratId ?? session?.default_karat_id ?? null
      const serverTax = pickItemTax(found)
      const effectiveTax = isKarat24(targetKarat) ? 0 : serverTax

      next[idx] = {
        ...next[idx],
        item_id: found.id,
        gold_type: GOLD_TYPE,
        original_weight: pickItemWeight(found),
        karat_id: targetKarat,
        gram_price: pickItemPrice(found),
        making_charge: n(found.making_charge_sale ?? found.making_charge),
        server_tax_percent: serverTax,
        tax_percent: effectiveTax,
        line_total: null,
        is_manual_net: false,
      }

      if (!isFromInvoice) {
        const emptyCount = next.filter((r) => isRowCompletelyEmpty(r)).length
        if (emptyCount === 0) {
          next.push(makeRow({
            storeId: next[idx].store_id ?? headerStoreId,
            karatId: headerKaratId ?? session?.default_karat_id ?? null,
          }))
        }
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
        params: { default_karat_id: local?.karat_id ?? headerKaratId },
      })
      if (res.data?.success && res.data?.data) {
        applyItemDataToRow(key, {
          ...local,
          ...res.data.data,
          karat_id: res.data.data.karat_id ?? local?.karat_id ?? null,
        })
      }
    } catch {}
  }

  const validateRowsBeforeSubmit = () => {
    const errorsMap = {}
    const emptyIndices = []
    const activeIndices = []

    computedRows.forEach((r, idx) => {
      if (isRowCompletelyEmpty(r)) {
        emptyIndices.push(idx)
      } else {
        activeIndices.push(idx)
      }
    })

    if (!isFromInvoice && emptyIndices.length > 1) {
      emptyIndices.slice(1).forEach((idx) => {
        const r = computedRows[idx]
        errorsMap[r.key] = { ...(errorsMap[r.key] || {}), item_id: true }
      })
    }

    activeIndices.forEach((idx) => {
      const r = computedRows[idx]
      const fieldErrs = { ...(errorsMap[r.key] || {}) }
      if (!r.item_id) fieldErrs.item_id = true
      if (n(r.original_weight) <= 0) fieldErrs.original_weight = true
      if (!Number.isInteger(Number(r.quantity)) || Number(r.quantity) < 1) fieldErrs.quantity = true
      if (n(r.gram_price) <= 0) fieldErrs.gram_price = true
      if (n(r.netRowTotal) <= 0) fieldErrs.netRowTotal = true

      if (isFromInvoice) {
        if (r.remaining_weight != null && n(r.original_weight) > n(r.remaining_weight) + 0.0001) {
          fieldErrs.original_weight = true
        }
        if (r.remaining_qty != null && toIntQty(r.quantity) > n(r.remaining_qty)) {
          fieldErrs.quantity = true
        }
      }

      if (Object.keys(fieldErrs).length > 0) {
        errorsMap[r.key] = fieldErrs
      }
    })

    setRowErrors(errorsMap)

    if (!isFromInvoice && emptyIndices.length > 1) {
      notify.error('يُسمح بصف واحد فارغ فقط، يرجى حذف الصفوف الفارغة الزائدة')
      return null
    }

    if (activeIndices.length === 0) {
      const firstRow = computedRows[0]
      if (firstRow) {
        setRowErrors({
          [firstRow.key]: {
            item_id: true,
            original_weight: true,
            gram_price: true,
            netRowTotal: true,
          },
        })
      }
      notify.error('يرجى إدخال صنف واحد على الأقل مع الوزن والسعر والصافي')
      return null
    }

    if (Object.keys(errorsMap).length > 0) {
      notify.error('يرجى إكمال الوزن والسعر والصافي والتأكد من عدم تجاوز المتبقي')
      return null
    }

    return activeIndices.map((idx) => computedRows[idx])
  }

  const triggerPrint = async (savedRow) => {
    if (!savedRow?.id) return
    try {
      const res = await salesReturnsApi.jewelryPrint(savedRow.id)
      if (res.data?.success) {
        setPrintingPayload(res.data.data)
        setPrintOpen(true)
        return
      }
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
      title: 'تم حفظ مرتجع المصاغ',
      content: `رقم المستند (${savedRow?.doc_no || '—'}). هل تريد طباعة المرتجع؟`,
      footer: (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <Button danger type="primary" onClick={() => confirmInstance.destroy()}>
            إغلاق
          </Button>
          <Button
            onClick={() => {
              confirmInstance.destroy()
              navigate('/sales-return-jewelry')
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
    try {
      values = await form.validateFields()
    } catch {
      notify.error('يرجى تعبئة الحقول الإجبارية في المرتجع')
      return
    }

    const activeRows = validateRowsBeforeSubmit()
    if (!activeRows) return

    setSaving(true)
    try {
      const paidAmount = paymentMethod === 'credit' ? 0 : summary.netTotal
      const remainingAmount = r2(Math.max(0, summary.netTotal - paidAmount))

      const payload = {
        ...values,
        branch_id: values.branch_id || session?.branch_id,
        store_id: values.store_id ?? null,
        safe_id: values.safe_id ?? null,
        bank_id: isBankPayment ? (values.bank_id ?? null) : null,
        cost_center_id: values.cost_center_id ?? null,
        doc_date: values.doc_date ? values.doc_date.format('YYYY-MM-DD HH:mm') : dayjs().format('YYYY-MM-DD HH:mm'),
        gold_type: GOLD_TYPE,
        source_invoice_id: isFromInvoice ? (sourceInvoice?.id ?? Number(sourceInvoiceId)) : undefined,
        price_before_tax: summary.beforeTax,
        tax_amount: summary.totalVat,
        discount_amount: summary.totalDiscountValue,
        price_after_discount: summary.beforeTax,
        price_with_tax: summary.netTotal,
        total_weight: summary.grossWeight,
        total_quantity: summary.totalQty,
        total_original_weight: summary.grossWeight,
        total_gross_weight: summary.calibratedWeight,
        total_making: summary.totalMaking,
        total_amount: summary.netTotal,
        paid_amount: paidAmount,
        remaining_amount: remainingAmount,
        details: activeRows.map((r) => ({
          store_id: r.store_id ?? values.store_id ?? null,
          item_id: r.item_id ?? null,
          karat_id: r.karat_id ?? null,
          gold_type: GOLD_TYPE,
          source_detail_id: r.source_detail_id ?? null,
          quantity: toIntQty(r.quantity),
          weight: r3(r.original_weight),
          original_weight: r3(r.original_weight),
          stone_weight: 0,
          net_weight: r3(r.original_weight),
          gross_weight: r3(r.calibratedWeight),
          gram_price: Number(n(r.gram_price).toFixed(4)),
          making_charge: Number(n(r.making_charge).toFixed(4)),
          discount_amount: r2(r.discount_amount),
          tax_rate: Number(n(r.tax_percent).toFixed(4)),
          tax_amount: r2(r.taxAmount),
          price_before_tax: r2(r.beforeTax),
          price_after_discount: r2(r.beforeTax),
          price_with_tax: r2(r.netRowTotal),
          net_amount: r2(r.netRowTotal),
        })),
      }

      const res = isEdit
        ? await salesReturnsApi.jewelryUpdate(id, payload)
        : await salesReturnsApi.jewelryStore(payload)

      if (res.data?.success) {
        const savedRow = res.data.data
        notify.success(res.data.message || 'تم الحفظ')
        navigate('/sales-return-jewelry', { replace: true })
        if (!isFromInvoice) {
          resetFormAndTable({
            storeId: values.store_id,
            safeId: values.safe_id,
            bankId: values.bank_id,
            costCenterId: values.cost_center_id,
          })
        }
        showSavedConfirm(savedRow)
      } else {
        notify.error(res.data?.message || 'فشل الحفظ')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الحفظ')
    } finally {
      setSaving(false)
    }
  }

  const errStyle = (key, field, base = {}) => (
    rowErrors[key]?.[field]
      ? { ...base, borderColor: '#ff4d4f', boxShadow: '0 0 0 2px rgba(255, 77, 79, 0.2)' }
      : base
  )

  const columns = [
    {
      title: 'اسم الصنف', dataIndex: 'item_id', width: 160,
      render: (val, r) => (
        <Select
          size="small" allowClear showSearch optionFilterProp="label"
          placeholder="اختر الصنف..." value={val}
          disabled={isFromInvoice && Boolean(r.source_detail_id)}
          status={rowErrors[r.key]?.item_id ? 'error' : undefined}
          options={items.map((i) => ({
            value: i.id, label: `${i.name}`,
          }))}
          onChange={(v) => handleItemSelect(r.key, v)}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'الوزن', dataIndex: 'original_weight', width: 110,
      render: (val, r) => (
        <Tooltip title={isFromInvoice && r.remaining_weight != null ? `المتبقي: ${fmtW(r.remaining_weight)} جم` : undefined}>
          <InputNumber
            size="small" min={0.001}
            max={isFromInvoice && r.remaining_weight != null ? r3(r.remaining_weight) : undefined}
            step={0.001} placeholder="—" value={val}
            status={rowErrors[r.key]?.original_weight ? 'error' : undefined}
            {...freeNumProps}
            onChange={(v) => updateRow(r.key, { original_weight: v !== null && v !== undefined && v !== '' ? n(v) : null })}
            style={errStyle(r.key, 'original_weight', { width: '100%' })}
          />
        </Tooltip>
      ),
    },
    {
      title: 'العيار', dataIndex: 'karat_id', width: 70,
      render: (val, r) => (
        <Select
          size="small" allowClear placeholder="—" value={val}
          disabled={isFromInvoice && Boolean(r.source_detail_id)}
          options={karats.map((k) => ({ value: k.id, label: k.name }))}
          onChange={(v) => updateRow(r.key, { karat_id: v })}
          style={{ width: '100%', textAlign: 'center' }}
        />
      ),
    },
    {
      title: 'العدد', dataIndex: 'quantity', width: 60,
      render: (val, r) => (
        <InputNumber
          size="small" min={1}
          max={isFromInvoice && r.remaining_qty != null ? r.remaining_qty : undefined}
          step={1} value={val}
          disabled={isFromInvoice}
          status={rowErrors[r.key]?.quantity ? 'error' : undefined}
          formatter={(v) => (v === null || v === undefined || v === '' ? '' : String(toIntQty(v)))}
          parser={(v) => (v ?? '').toString().replace(/[^\d]/g, '')}
          onChange={(v) => updateRow(r.key, { quantity: toIntQty(v) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'سعر الجرام', dataIndex: 'gram_price', width: 120,
      render: (val, r) => (
        <InputNumber
          size="small" min={0.01} step={0.01} placeholder="—" value={val}
          disabled={isFromInvoice}
          status={rowErrors[r.key]?.gram_price ? 'error' : undefined}
          {...freeNumProps}
          onChange={(v) => updateRow(r.key, { gram_price: v !== null && v !== undefined && v !== '' ? n(v) : null })}
          style={errStyle(r.key, 'gram_price', { width: '100%' })}
        />
      ),
    },
    ...(showWorkedGoldTaxCols ? [
      {
        title: 'ضريبة%', dataIndex: 'tax_percent', width: 65, align: 'center',
        render: (val) => (
          <InputNumber
            size="small" min={0} max={100} step={0.1}
            value={val} {...freeNumProps} disabled style={{ width: '100%' }}
          />
        ),
      },
      {
        title: 'القيمة المضافة', dataIndex: 'taxAmount', width: 105, align: 'center',
        render: (v) => <span style={{ fontWeight: 600 }}>{cleanNumDisplay(n(v))}</span>,
      },
    ] : []),
    {
      title: 'الصافي', dataIndex: 'netRowTotal', width: 170,
      render: (val, r) => (
        <InputNumber
          size="small" min={0.01} step={0.01} value={val}
          disabled={isFromInvoice}
          status={rowErrors[r.key]?.netRowTotal ? 'error' : undefined}
          {...freeNumProps}
          onChange={(v) => handleNetChange(r.key, v)}
          style={errStyle(r.key, 'netRowTotal', {
            width: '100%', fontWeight: 900, fontSize: 16, height: 34, color: '#991b1b', background: '#fef2f2',
          })}
        />
      ),
    },
    {
      title: '', key: 'del', width: 45,
      render: (_, r) => (
        <Button
          type="text" danger size="small" icon={<DeleteOutlined />}
          disabled={rows.length === 1 || isFromInvoice}
          onClick={() => {
            clearRowFieldError(r.key, 'item_id')
            setRows((prev) => prev.filter((x) => x.key !== r.key))
          }}
        />
      ),
    },
  ]

  const fmtMoney = (v) =>
    Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const summaryCards = [
    { label: 'إجمالي المرتجع', value: fmtMoney(summary.grossSales) },
    { label: 'قبل الضريبة', value: fmtMoney(summary.beforeTax) },
    { label: 'القيمة المضافة', value: fmtMoney(summary.totalVat) },
    { label: 'الصافي', value: fmtMoney(summary.netTotal), highlight: true, large: true },
    { label: 'الوزن القائم', value: fmtMoney(summary.grossWeight), highlight: true },
    { label: 'الوزن المعاير', value: fmtMoney(summary.calibratedWeight), highlight: true },
  ]

  return (
    <div className="invoice-page-shell invoice-bottom-dock-layout">
      <Card
        size="small"
        title={
          <span>
            <RollbackOutlined style={{ color: '#b91c1c', marginLeft: 8 }} />
            {isEdit
              ? 'تعديل مرتجع مبيعات مصاغ'
              : (isFromInvoice ? `مرتجع مصاغ — فاتورة ${sourceInvoice?.doc_no || sourceInvoiceId || ''}` : 'مرتجع مبيعات مصاغ')}
          </span>
        }
        extra={
          <Space>
            <Button size="small" icon={<ArrowRightOutlined />} onClick={() => navigate('/sales-return-jewelry')}>
              رجوع
            </Button>
          </Space>
        }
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

        <Form
          form={form}
          layout="horizontal"
          dir="rtl"
          labelAlign="right"
          colon={false}
          disabled={loading || sourceLoading || allFullyReturned}
          className="premium-invoice-form"
        >
          <Row gutter={[12, 12]}>
            <Col xs={24} lg={8}>
              <Card size="small" className="premium-card" style={{ height: '100%' }}>
                <Form.Item label="العميل" required>
                  <Space.Compact style={{ width: '100%' }}>
                    <Form.Item
                      name="contact_id"
                      noStyle
                      rules={[{ required: true, message: 'مطلوب' }]}
                    >
                      <Select
                        size="small" allowClear showSearch optionFilterProp="label"
                        placeholder="اختر العميل"
                        disabled={isFromInvoice}
                        style={{ width: '100%' }}
                        options={contacts.map((c) => ({ value: c.id, label: c.name }))}
                      />
                    </Form.Item>
                    {!isFromInvoice && (
                      <Tooltip title="إضافة عميل">
                        <Button size="small" icon={<UserAddOutlined />} onClick={() => setCustomerModalOpen(true)} />
                      </Tooltip>
                    )}
                  </Space.Compact>
                </Form.Item>

                <Form.Item
                  name="store_id"
                  label="خزينة الذهب"
                  rules={[{ required: true, message: 'مطلوب' }]}
                >
                  <Select
                    size="small" allowClear placeholder="اختر الخزينة"
                    disabled={isFromInvoice}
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
                    <Form.Item name="notes" label="ملاحظات" style={{ marginBottom: 0 }}>
                      <Input.TextArea rows={1} placeholder="ملاحظات..." />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item name="cost_center_id" label="مركز التكلفة" style={{ marginBottom: 0 }}>
                      <Select
                        size="small" allowClear showSearch optionFilterProp="label"
                        placeholder="اختر مركز التكلفة"
                        options={costCenters.map((cc) => ({
                          value: cc.id,
                          label: cc.code ? `${cc.code} - ${cc.name}` : cc.name,
                        }))}
                      />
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
            scroll={{ x: showWorkedGoldTaxCols ? 1180 : 910, y: 260 }}
            dataSource={computedRows}
            columns={columns}
            onRow={(r) => ({
              style: rowErrors[r.key]
                ? { backgroundColor: '#fff2f0', outline: '1.5px solid #ff4d4f' }
                : undefined,
            })}
            style={{ marginTop: 12 }}
          />
        </Form>
      </Card>

      <div className="invoice-bottom-dock" dir="rtl">
        <div className="invoice-dock-action">
          <Button
            type="primary"
            size="large"
            icon={<SaveOutlined />}
            loading={saving}
            disabled={allFullyReturned}
            onClick={handleSubmit}
            className="invoice-dock-save-btn"
          >
            حفظ المرتجع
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