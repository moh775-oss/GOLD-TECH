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
import { costCentersApi } from '../costCenters/costCentersApi'
import '../../styles/invoice-layout.css'

const GOLD_TYPE = 'worked'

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

const isPureItem = (item) => {
  if (!item) return false
  return item?.is_pure_gold === true || item?.gold_type === 'pure'
}

const extractList = (res) => {
  const raw = res?.data?.data ?? res?.data ?? []
  if (Array.isArray(raw)) return raw
  if (Array.isArray(raw?.data)) return raw.data
  if (Array.isArray(raw?.items)) return raw.items
  return []
}

const makeRow = ({ storeId = null, karatId = null, item = null } = {}) => {
  const serverTax = item ? pickItemTax(item) : 0
  const pureFlag = isPureItem(item)
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    item_id: item?.id ?? null,
    is_pure_item: pureFlag,
    original_weight: item ? pickItemWeight(item) : null,
    karat_id: item?.karat_id ?? karatId ?? null,
    quantity: 1,
    gram_price: item ? pickItemPrice(item) : null,
    discount_amount: 0,
    server_tax_percent: serverTax,
    tax_percent: pureFlag ? 0 : serverTax,
    line_total: null,
    is_manual_net: false,
    store_id: storeId,
  }
}

const isRowEmpty = (r) =>
  !r.item_id &&
  (r.original_weight === null || r.original_weight === undefined || n(r.original_weight) <= 0) &&
  (r.gram_price === null || r.gram_price === undefined || n(r.gram_price) <= 0) &&
  n(r.discount_amount) <= 0 &&
  (r.line_total === null || r.line_total === undefined || n(r.line_total) <= 0)

export default function SalesJewelryForm() {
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
    return Number(karat.name) === 24 || purity === 24
  }

  // الضريبة: 0 إذا كان الصنف صافي أو العيار 24، وإلا الضريبة القادمة من السيرفر
  const resolveTaxPercent = (row, nextKaratId = row.karat_id) => {
    if (row?.is_pure_item) return 0
    if (isKarat24(nextKaratId)) return 0
    return n(row?.server_tax_percent ?? row?.tax_percent)
  }

  const defaultKaratPurity = useMemo(() => {
    const p = headerKaratId ? karatPurityMap[headerKaratId] : 0
    return p > 0 ? p : 24
  }, [headerKaratId, karatPurityMap])

  // مراكز التكلفة
  useEffect(() => {
    costCentersApi.list({ branch_id: session?.branch_id })
      .then((res) => {
        const list = extractList(res)
        if (list.length > 0) setCostCenters((prev) => (list.length ? list : prev))
      })
      .catch(() => {})
  }, [session?.branch_id])

  // إنشاء
  useEffect(() => {
    if (isEdit) return

    salesInvoicesApi.jewelryCreate({ branch_id: session?.branch_id })
      .then((res) => {
        if (!res.data?.success) return
        const d = res.data.data || {}
        const fItems = d.items || []
        const fKarats = d.karats || []
        const fStores = d.stores || []
        const fSafes = d.safes || []
        const fBanks = d.banks || []
        const fCostCenters = d.cost_centers || d.costCenters || []

        setContacts(d.contacts || [])
        setStores(fStores)
        setSafes(fSafes)
        setBanks(fBanks)
        setKarats(fKarats)
        if (fCostCenters.length > 0) setCostCenters(fCostCenters)
        setItems(fItems)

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
        const initPure = isPureItem(initialItem)
        const seed = {
          ...makeRow({ storeId: defStore, karatId: initKaratId, item: initialItem }),
          is_pure_item: initPure,
          server_tax_percent: initServerTax,
          tax_percent: initPure ? 0 : initServerTax,
        }
        setRows([seed, makeRow({ storeId: defStore, karatId: defKarat })])

        api.get(`/items/${initialItem.id}/details`, { params: { default_karat_id: defKarat } })
          .then((dres) => {
            if (!dres.data?.success || !dres.data?.data) return
            const detail = dres.data.data
            const mergedItem = { ...initialItem, ...detail }
            const pureFlag = isPureItem(mergedItem)
            const serverTax = pickItemTax(mergedItem)
            const targetKarat = mergedItem.karat_id ?? defKarat

            setRows((prev) => {
              if (!prev.length) return prev
              const next = [...prev]
              const idx = next.findIndex((r) => String(r.item_id) === String(initialItem.id))
              if (idx === -1) return prev
              next[idx] = {
                ...next[idx],
                is_pure_item: pureFlag,
                original_weight: pickItemWeight(mergedItem),
                karat_id: targetKarat,
                gram_price: pickItemPrice(mergedItem),
                server_tax_percent: serverTax,
                tax_percent: pureFlag ? 0 : serverTax,
                line_total: null,
                is_manual_net: false,
              }
              return next
            })
          })
          .catch((err) => console.error('itemDetails error:', err))
      })
      .catch(() => notify.error('فشل جلب بيانات نموذج المصاغ'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit])

  // تعديل
  useEffect(() => {
    if (!isEdit) return
    setLoading(true)
    salesInvoicesApi.jewelryEdit(id)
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
          const pureFlag = isPureItem(det) || isPureItem(matchedItem)
          const rawTax = pickItemTax(det) || pickItemTax(matchedItem)
          return {
            key: det.id || `${idx}-${Date.now()}`,
            item_id: det.item_id ?? null,
            is_pure_item: pureFlag,
            original_weight: w > 0 ? w : null,
            karat_id: kId,
            quantity: toIntQty(det.quantity),
            gram_price: n(det.gram_price) > 0 ? n(det.gram_price) : null,
            discount_amount: n(det.discount_amount),
            server_tax_percent: rawTax,
            tax_percent: pureFlag ? 0 : rawTax,
            line_total: det.line_total !== undefined ? n(det.line_total) : null,
            is_manual_net: false,
            store_id: det.store_id ?? inv.store_id ?? null,
          }
        })
        setRows(mapped.length
          ? mapped
          : [makeRow({ storeId: inv.store_id, karatId: session?.default_karat_id ?? null })])
      })
      .catch(() => notify.error('فشل جلب بيانات الفاتورة'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  // إعادة تقييم الضريبة عند توفر العيارات دون تصفير ضريبة السيرفر للعيارات غير 24
  useEffect(() => {
    if (!karats.length) return
    setRows((prev) => prev.map((r) => {
      const baseServerTax = n(r.server_tax_percent ?? r.tax_percent)
      const nextTax = (r.is_pure_item || isKarat24(r.karat_id)) ? 0 : baseServerTax
      if (nextTax === n(r.tax_percent) && r.server_tax_percent !== undefined) return r
      return {
        ...r,
        server_tax_percent: baseServerTax,
        tax_percent: nextTax,
      }
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [karats])

  // اختيار صندوق/بنك افتراضي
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
      const taxPct = resolveTaxPercent(r, r.karat_id)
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
    const grossSales = Number(
      computedRows.reduce((s, r) => s + n(r.original_weight) * n(r.gram_price), 0).toFixed(2)
    )
    const linesDisc = Number(computedRows.reduce((s, r) => s + r.discount_amount, 0).toFixed(2))
    const totalDiscountValue = linesDisc
    const afterDiscount = Math.max(0, Number((grossSales - totalDiscountValue).toFixed(2)))
    const beforeTax = afterDiscount
    const totalVat = Number(computedRows.reduce((s, r) => s + r.taxAmount, 0).toFixed(2))
    const netTotal = Number((beforeTax + totalVat).toFixed(2))
    const grossWeight = Number(computedRows.reduce((s, r) => s + n(r.original_weight), 0).toFixed(3))
    const calibratedWeight = Number(computedRows.reduce((s, r) => s + n(r.calibratedWeight), 0).toFixed(3))
    return { grossSales, totalDiscountValue, afterDiscount, beforeTax, totalVat, netTotal, grossWeight, calibratedWeight }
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
      const next = { ...r, ...patch }
      if ('quantity' in patch) next.quantity = toIntQty(patch.quantity)

      if ('karat_id' in patch) {
        const baseServerTax = n(r.server_tax_percent ?? r.tax_percent)
        next.server_tax_percent = baseServerTax
        next.tax_percent = resolveTaxPercent(next, patch.karat_id)
      }

      if ('original_weight' in patch || 'gram_price' in patch || 'discount_amount' in patch || 'karat_id' in patch) {
        next.is_manual_net = false
      }

      if ('original_weight' in patch && r.is_manual_net && r.line_total !== null && r.line_total !== undefined) {
        const w = n(patch.original_weight)
        const taxPct = n(next.tax_percent)
        const taxFactor = 1 + taxPct / 100
        const beforeTax = taxPct > 0 ? n(r.line_total) / taxFactor : n(r.line_total)
        if (w > 0) next.gram_price = Number((beforeTax / w).toFixed(4))
      }
      return next
    }))
  }

  const handleNetChange = (key, v) => {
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
      const beforeTax = taxPct > 0 ? Number((val / taxFactor).toFixed(2)) : val
      const weight = n(r.original_weight)
      const nextGramPrice = weight > 0 ? Number((beforeTax / weight).toFixed(4)) : r.gram_price
      const baseAmt = Number((weight * n(nextGramPrice)).toFixed(2))
      const newDisc = Math.max(0, Number((baseAmt - beforeTax).toFixed(2)))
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
          is_pure_item: false,
          gram_price: null,
          server_tax_percent: 0,
          tax_percent: 0,
          line_total: null,
          is_manual_net: false,
        }
        return next
      }

      const pureFlag = isPureItem(found)
      const targetKarat = found.karat_id ?? headerKaratId ?? session?.default_karat_id ?? null
      const serverTax = pickItemTax(found)
      const effectiveTax = pureFlag || isKarat24(targetKarat) ? 0 : serverTax

      next[idx] = {
        ...next[idx],
        item_id: found.id,
        is_pure_item: pureFlag,
        original_weight: pickItemWeight(found),
        karat_id: targetKarat,
        gram_price: pickItemPrice(found),
        server_tax_percent: serverTax,
        tax_percent: effectiveTax,
        line_total: null,
        is_manual_net: false,
      }

      const hasEmptyRow = next.some((r, i) => i > idx && isRowEmpty(r))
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

  const validateRowsBeforeSubmit = () => {
    const errorsMap = {}
    const nonEmptyIndices = []

    computedRows.forEach((r, idx) => {
      if (!isRowEmpty(r)) nonEmptyIndices.push(idx)
    })

    const extraEmptyIndices = []
    if (computedRows.length > 1) {
      const lastIdx = computedRows.length - 1
      computedRows.forEach((r, idx) => {
        if (isRowEmpty(r) && idx !== lastIdx) extraEmptyIndices.push(idx)
      })
    }

    extraEmptyIndices.forEach((idx) => {
      const r = computedRows[idx]
      errorsMap[r.key] = { ...(errorsMap[r.key] || {}), item_id: true, extra_empty: true }
    })

    const rowsToCheck = nonEmptyIndices.length > 0
      ? nonEmptyIndices.map((idx) => computedRows[idx])
      : [computedRows[0]]

    rowsToCheck.forEach((r) => {
      const fieldErrs = { ...(errorsMap[r.key] || {}) }
      if (!r.item_id) fieldErrs.item_id = true
      if (!Number.isInteger(Number(r.quantity)) || Number(r.quantity) < 1) fieldErrs.quantity = true
      const hasPrice = r.gram_price !== null && r.gram_price !== undefined && n(r.gram_price) > 0
      const hasNet = n(r.netRowTotal) > 0
      if (!hasPrice && !hasNet) {
        fieldErrs.gram_price = true
        fieldErrs.netRowTotal = true
      }
      if (Object.keys(fieldErrs).length > 0) errorsMap[r.key] = fieldErrs
    })

    setRowErrors(errorsMap)

    if (extraEmptyIndices.length > 0) {
      notify.error('يُسمح بصف واحد فارغ فقط في نهاية الجدول، يرجى حذف الصفوف الفارغة الزائدة')
      return null
    }
    if (Object.keys(errorsMap).length > 0) {
      notify.error('يرجى إكمال الحقول المطلوبة في الأصناف (الصنف، الكمية الصحيحة، والمبالغ)')
      return null
    }
    return nonEmptyIndices.length > 0
      ? nonEmptyIndices.map((idx) => computedRows[idx])
      : []
  }

  const triggerPrint = async (savedRow) => {
    if (!savedRow?.id) return
    try {
      const res = await salesInvoicesApi.jewelryPrint(savedRow.id)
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

    const activeRows = validateRowsBeforeSubmit()
    if (!activeRows) return
    if (activeRows.length === 0) {
      const firstKey = computedRows[0]?.key
      if (firstKey) {
        setRowErrors({ [firstKey]: { item_id: true, gram_price: true, netRowTotal: true } })
      }
      notify.error('يجب اختيار صنف واحد على الأقل مع تحديد المبالغ')
      return
    }

    setSaving(true)
    try {
      const payload = {
        ...values,
        branch_id: values.branch_id || session?.branch_id,
        store_id: values.store_id ?? null,
        safe_id: isCashPayment ? (values.safe_id ?? null) : (values.safe_id ?? null),
        bank_id: isBankPayment ? (values.bank_id ?? null) : null,
        cost_center_id: values.cost_center_id ?? null,
        discount_amount: 0,
        doc_date: values.doc_date ? values.doc_date.format('YYYY-MM-DD HH:mm') : dayjs().format('YYYY-MM-DD HH:mm'),
        gold_type: GOLD_TYPE,
        total_weight: summary.grossWeight,
        total_original_weight: summary.grossWeight,
        total_gross_weight: summary.calibratedWeight,
        total_amount: summary.netTotal,
        details: activeRows.map((r) => ({
          store_id: r.store_id ?? values.store_id ?? null,
          item_id: r.item_id ?? null,
          karat_id: r.karat_id ?? null,
          gold_type: GOLD_TYPE,
          quantity: toIntQty(r.quantity),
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
        ? await salesInvoicesApi.jewelryUpdate(id, payload)
        : await salesInvoicesApi.jewelryStore(payload)

      if (res.data?.success) {
        const savedRow = res.data.data
        setRowErrors({})
        notify.success(res.data.message || 'تم الحفظ')
        Modal.confirm({
          centered: true,
          title: 'تم حفظ فاتورة المصاغ',
          content: `رقم المستند (${savedRow?.doc_no || '—'}). طباعة الآن؟`,
          okText: 'طباعة',
          cancelText: 'عودة للقائمة',
          icon: <PrinterOutlined style={{ color: '#b8860b' }} />,
          onOk: () => triggerPrint(savedRow),
          onCancel: () => navigate('/sales-jewelry'),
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
          status={rowErrors[r.key]?.item_id ? 'error' : undefined}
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
          size="small" min={0} step={0.001} placeholder="—" value={val}
          {...freeNumProps}
          onChange={(v) => updateRow(r.key, { original_weight: v !== null && v !== undefined && v !== '' ? n(v) : null })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'العيار', dataIndex: 'karat_id', width: 70,
      render: (val, r) => (
        <Select
          size="small" allowClear placeholder="—" value={val}
          disabled={Boolean(r.is_pure_item)}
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
          size="small" min={1} step={1} value={val}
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
          size="small" min={0} step={0.01} placeholder="—" value={val}
          status={rowErrors[r.key]?.gram_price ? 'error' : undefined}
          {...freeNumProps}
          onChange={(v) => updateRow(r.key, { gram_price: v !== null && v !== undefined && v !== '' ? n(v) : null })}
          style={{ width: '100%' }}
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
          size="small" min={0} step={0.01} value={val}
          status={rowErrors[r.key]?.netRowTotal ? 'error' : undefined}
          {...freeNumProps}
          onChange={(v) => handleNetChange(r.key, v)}
          style={errStyle(r.key, 'netRowTotal', {
            width: '100%', fontWeight: 900, fontSize: 16, height: 34, color: '#b8860b', background: '#fffbe6',
          })}
        />
      ),
    },
    {
      title: '', key: 'del', width: 45,
      render: (_, r) => (
        <Button
          type="text" danger size="small" icon={<DeleteOutlined />}
          disabled={rows.length === 1}
          onClick={() => {
            clearRowFieldError(r.key, 'item_id')
            setRows((prev) => prev.filter((x) => x.key !== r.key))
          }}
        />
      ),
    },
  ]

  const summaryCards = [
    { label: 'إجمالي المبيعات', value: summary.grossSales.toFixed(2) },
    { label: 'قبل الضريبة', value: summary.beforeTax.toFixed(2) },
    { label: 'القيمة المضافة', value: summary.totalVat.toFixed(2) },
    { label: 'الصافي', value: summary.netTotal.toFixed(2), highlight: true, large: true },
    { label: 'الوزن القائم', value: summary.grossWeight.toFixed(3), highlight: true },
    { label: 'الوزن المعاير', value: summary.calibratedWeight.toFixed(3), highlight: true },
  ]

  return (
    <div className="invoice-page-shell invoice-bottom-dock-layout">
      <Card
        size="small"
        title={
          <span>
            <GoldOutlined style={{ color: '#b8860b', marginLeft: 8 }} />
            {isEdit ? 'تعديل فاتورة مبيعات مصاغ' : 'فاتورة مبيعات مصاغ'}
          </span>
        }
        extra={
          <Space>
            <Button size="small" icon={<ArrowRightOutlined />} onClick={() => navigate('/sales-jewelry')}>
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
                  <Col xs={24} sm={12}>
                    <Form.Item name="notes" label="ملاحظات" style={{ marginBottom: 0 }}>
                      <Input.TextArea rows={1} placeholder="ملاحظات..." />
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
            scroll={{ x: showWorkedGoldTaxCols ? 1120 : 910, y: 260 }}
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