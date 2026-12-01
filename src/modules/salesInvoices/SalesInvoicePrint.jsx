import { useEffect, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import dayjs from 'dayjs'
import { Tafgeet } from 'tafgeet-arabic'
import { useAuth } from '../../contexts/AuthContext.jsx'
import PrintHeader from '../../components/PrintHeader.jsx'
import { openPrintWindow, fmtMoney } from '../../lib/printHtml.jsx'

function amountToArabicWords(amount) {
  try {
    const num = Number(amount || 0)
    if (num <= 0) return ''
    let text = String(new Tafgeet(String(num), 'SAR').parse() || '').trim()
    if (!text) return ''
    text = text
      .replace(/^فقط\s+/u, '')
      .replace(/\s*(فقط\s*)?لا\s*غير\.?$/u, '')
      .trim()
    return `فقط ${text} لا غير.`
  } catch (error) {
    console.error(error)
    return ''
  }
}

export default function SalesInvoicePrint({ open, onClose, payload }) {
  const { session } = useAuth()
  const printedRef = useRef(false)

  useEffect(() => {
    if (!open || !payload) {
      printedRef.current = false
      return
    }
    if (printedRef.current) return
    printedRef.current = true

    const timer = setTimeout(() => {
      triggerPrint()
      onClose?.()
    }, 80)

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, payload])

  const triggerPrint = () => {
    if (!payload) return

    const inv = payload.invoice || payload
    const contact = inv.contact || {}
    const details = Array.isArray(inv.details) ? inv.details : []
    const totalAmount = Number(inv.total_amount || 0)
    const totalWords = totalAmount > 0 ? amountToArabicWords(totalAmount) : ''
    const isPure = inv.gold_type === 'pure'
    const docTitle = isPure ? 'فاتورة مبيعات ذهب صافي' : 'فاتورة مبيعات مصاغ'

    const headerHTML = session?.company_info
      ? renderToStaticMarkup(<PrintHeader info={session.company_info} />)
      : ''

    const rowsHTML = details.length
      ? details
          .map(
            (d, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td style="text-align:right;font-weight:700;">${d.item?.name || d.description || '—'}</td>
            <td>${d.karat?.name || '—'}</td>
            <td>${Number(d.original_weight || d.weight || 0).toFixed(3)}</td>
            ${!isPure ? `<td>${Number(d.stone_weight || 0).toFixed(3)}</td>` : ''}
            <td style="color:#8f6200;font-weight:800;">${Number(d.net_weight || d.weight || 0).toFixed(3)}</td>
            <td style="color:#8f6200;font-weight:800;">${Number(d.gross_weight || 0).toFixed(3)}</td>
            <td>${fmtMoney(d.gram_price)}</td>
            ${!isPure ? `<td>${fmtMoney(d.making_charge)}</td>` : ''}
            <td style="color:#166534;font-weight:800;">${fmtMoney(d.net_amount || d.price_with_tax)}</td>
          </tr>
        `
          )
          .join('')
      : `<tr><td colspan="10">لا توجد سطور</td></tr>`

    const bodyHTML = `
      <div class="print-sheet">
        ${headerHTML}

        <div class="doc-title">${docTitle}</div>

        <div class="doc-strip">
          <div class="strip-right"><strong>رقم المستند:</strong> ${inv.doc_no || '—'}</div>
          <div class="strip-center"><strong>المخزن:</strong> ${inv.store?.name || '—'}</div>
          <div class="strip-left"><strong>التاريخ:</strong> ${inv.doc_date ? dayjs(inv.doc_date).format('YYYY-MM-DD') : '—'}</div>
        </div>

        <table class="party-table">
          <thead>
            <tr><th colspan="4">بيانات العميل</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="k">اسم العميل</td>
              <td class="v">${contact.name || '—'}</td>
              <td class="k">الجوال</td>
              <td class="v">${contact.mobile || contact.phone || '—'}</td>
            </tr>
          </tbody>
        </table>

        <div class="block-label gold-label">تفاصيل الأصناف والأوزان</div>
        <table class="je-table gold-table">
          <thead>
            <tr>
              <th>#</th>
              <th>الصنف</th>
              <th>العيار</th>
              <th>وزن الميزان</th>
              ${!isPure ? '<th>الأحجار</th>' : ''}
              <th>الصافي</th>
              <th>المعاير</th>
              <th>سعر الجرام</th>
              ${!isPure ? '<th>الأجرة</th>' : ''}
              <th>الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>

        <table class="party-table" style="margin-top:12px;">
          <tbody>
            <tr>
              <td class="k">إجمالي الوزن الصافي</td>
              <td class="v">${Number(inv.total_weight || 0).toFixed(3)} جم</td>
              <td class="k">إجمالي الوزن المعاير</td>
              <td class="v">${Number(inv.total_gross_weight || 0).toFixed(3)} جم</td>
            </tr>
            <tr>
              <td class="k">${!isPure ? 'إجمالي الأجور' : 'المدفوع'}</td>
              <td class="v">${!isPure ? fmtMoney(inv.total_making) : fmtMoney(inv.paid_amount)}</td>
              <td class="k">الإجمالي النهائي</td>
              <td class="v" style="color:#166534;font-size:14px;">${fmtMoney(totalAmount)}</td>
            </tr>
          </tbody>
        </table>

        ${totalWords ? `<div class="total-words"><strong>الإجمالي كتابةً:</strong> ${totalWords}</div>` : ''}
        ${inv.notes ? `<div class="doc-desc"><strong>البيان / ملاحظات:</strong> ${inv.notes}</div>` : ''}

        <div class="foot">
          <div>طُبع بواسطة: ${payload.printed_by || session?.name || '—'}</div>
          <div>بتاريخ: ${dayjs(payload.print_at || new Date()).format('YYYY-MM-DD HH:mm')}</div>
        </div>
      </div>
    `

    const extraStyles = `
      .print-sheet { max-width: 980px; margin: 0 auto; font-weight: 700; }
      .doc-strip {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 9px 14px; margin: 10px 0 12px;
        background: rgba(184, 134, 11, 0.12); border: 1px solid rgba(184, 134, 11, 0.45);
        border-radius: 8px; font-size: 13px; font-weight: 800; color: #1f2937;
      }
      .strip-right { flex: 1; text-align: right; }
      .strip-center { flex: 1; text-align: center; }
      .strip-left { flex: 1; text-align: left; }
      .party-table { width: 100%; border-collapse: collapse; margin: 10px 0 14px; font-size: 12.5px; }
      .party-table th {
        background: rgba(184, 134, 11, 0.16) !important; color: #7a5d00 !important;
        font-weight: 800 !important; text-align: right; padding: 8px 12px;
        border: 1px solid rgba(184, 134, 11, 0.45);
      }
      .party-table td { padding: 8px 12px; border: 1px solid #d1d5db; text-align: right; font-weight: 700; }
      .party-table td.k { background: rgba(184, 134, 11, 0.08); color: #5c4500; font-weight: 800; width: 17%; }
      .party-table td.v { color: #111827; font-weight: 800; width: 33%; }
      .block-label {
        margin-top: 14px; margin-bottom: 6px; font-size: 13px; font-weight: 800; padding-right: 8px;
        color: #7a5d00; border-right: 4px solid #b8860b;
      }
      .je-table { width: 100%; border-collapse: collapse; }
      .gold-table th {
        background: rgba(184, 134, 11, 0.16) !important; color: #7a5d00 !important;
        font-weight: 800 !important; text-align: center !important;
        border: 1px solid rgba(184, 134, 11, 0.45) !important; padding: 8px 8px !important; font-size: 12px;
      }
      .je-table td { padding: 8px 8px !important; font-size: 12px; font-weight: 700; text-align: center; border: 1px solid #d1d5db; }
      .total-words {
        margin-top: 12px; padding: 10px 16px;
        background: rgba(184, 134, 11, 0.10); border: 1px solid rgba(184, 134, 11, 0.45);
        border-radius: 8px; font-size: 13px; font-weight: 800; color: #5c4500; text-align: center;
      }
      .doc-desc {
        background: rgba(184, 134, 11, 0.08); border: 1px solid rgba(184, 134, 11, 0.4);
        border-radius: 8px; padding: 10px 14px; margin-top: 12px; font-size: 12.5px; font-weight: 800;
      }
      .foot { font-weight: 700; }
    `

    openPrintWindow({
      title: `${docTitle} ${inv.doc_no || ''}`,
      bodyHTML,
      extraStyles,
    })
  }

  return null
}