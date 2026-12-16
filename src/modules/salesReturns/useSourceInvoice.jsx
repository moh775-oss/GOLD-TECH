import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { salesReturnsApi } from './salesReturnsApi.jsx'

const n = (v) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

const r3 = (v) => Number(n(v).toFixed(3))

export function pickDetailWeight(detail) {
  for (const field of ['original_weight', 'net_weight', 'weight', 'gross_weight']) {
    const val = n(detail?.[field])
    if (val > 0) return r3(val)
  }
  return 0
}

export function computeRemaining(sourceDetail, returned) {
  const sw = pickDetailWeight(sourceDetail)
  const sq = Math.max(1, Math.floor(n(sourceDetail?.quantity) || 1))
  const rw = r3(returned?.weight)
  const rq = Math.max(0, Math.floor(n(returned?.qty)))

  const remainingWeight = Math.max(0, r3(sw - rw))
  const remainingQty = Math.max(0, sq - rq)

  const weightExhausted = sw > 0 && remainingWeight <= 0.0001
  const qtyExhausted = sq > 0 && remainingQty <= 0

  return {
    sourceWeight: sw,
    sourceQty: sq,
    returnedWeight: rw,
    returnedQty: rq,
    remainingWeight,
    remainingQty,
    isFullyReturned: sw > 0 ? weightExhausted : qtyExhausted,
  }
}

function extractInvoiceFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return null
  if (payload.invoice && typeof payload.invoice === 'object') return payload.invoice
  if (payload.data?.invoice && typeof payload.data.invoice === 'object') return payload.data.invoice
  if (payload.data && typeof payload.data === 'object' && payload.data.id) return payload.data
  if (payload.id) return payload
  return null
}

function extractReturnedSummaryFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return {}
  const raw =
    payload.returned_summary ??
    payload.returnedSummary ??
    payload.data?.returned_summary ??
    payload.data?.returnedSummary ??
    {}
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
}

export function useSourceInvoice(type, { enabled = true } = {}) {
  const [params] = useSearchParams()
  const invoiceId = params.get('invoice_id') || params.get('source_invoice_id')
  const isFromInvoice = Boolean(invoiceId)

  const [sourceInvoice, setSourceInvoice] = useState(null)
  const [returnedSummary, setReturnedSummary] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {


    if (!enabled || !invoiceId) {
      setSourceInvoice(null)
      setReturnedSummary({})
      setError(null)
      return
    }

    const fetcher =
      type === 'net'
        ? salesReturnsApi.netSource
        : type === 'jewelry'
          ? salesReturnsApi.jewelrySource
          : salesReturnsApi.goldSource

    let active = true
    setLoading(true)
    setError(null)

    fetcher(invoiceId)
      .then((res) => {
        if (!active) return

        const topData = res?.data ?? null
        const payload = topData?.data ?? topData ?? null
        const inv = extractInvoiceFromPayload(payload)
        const summary = extractReturnedSummaryFromPayload(payload)

        setSourceInvoice(inv)
        setReturnedSummary(summary)
      })
      .catch((err) => {
        if (!active) return

        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'تعذر جلب بيانات الفاتورة المصدر'

        setSourceInvoice(null)
        setReturnedSummary({})
        setError(msg)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [enabled, invoiceId, type, params])

  return { invoiceId, isFromInvoice, sourceInvoice, returnedSummary, loading, error }
}