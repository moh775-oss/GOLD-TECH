import { useEffect, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import dayjs from 'dayjs'
import QRCode from 'qrcode'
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
    return `${text} ريال سعودي لا غير`
  } catch (error) {
    console.error(error)
    return ''
  }
}

function buildZatcaTlvBase64({ sellerName, vatNumber, timestamp, totalWithVat, vatTotal }) {
  const encoder = new TextEncoder()
  const fields = [
    { tag: 1, value: String(sellerName || '').trim() },
    { tag: 2, value: String(vatNumber || '').trim() },
    { tag: 3, value: String(timestamp || '').trim() },
    { tag: 4, value: Number(totalWithVat || 0).toFixed(2) },
    { tag: 5, value: Number(vatTotal || 0).toFixed(2) },
  ]

  const chunks = []
  let totalLength = 0

  for (const field of fields) {
    const valBytes = encoder.encode(field.value)
    const part = new Uint8Array(2 + valBytes.length)
    part[0] = field.tag
    part[1] = valBytes.length
    part.set(valBytes, 2)
    chunks.push(part)
    totalLength += part.length
  }

  const merged = new Uint8Array(totalLength)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.length
  }

  let binary = ''
  for (let i = 0; i < merged.length; i += 1) {
    binary += String.fromCharCode(merged[i])
  }
  return btoa(binary)
}

const TYPE_CONFIG = {
  pure:   { title: 'فاتورة مبيعات ذهب صافي', sideBadge: 'فاتورة مبيعات ذهب صافي' },
  worked: { title: 'فاتورة مبيعات مصاغ',      sideBadge: 'فاتورة مبيعات مصاغ' },
  gold:   { title: 'فاتورة مبيعات ذهب',        sideBadge: 'فاتورة مبيعات ذهب' },
  scrap:  { title: 'فاتورة مبيعات ذهب',        sideBadge: 'فاتورة مبيعات ذهب' },
}

const PAYMENT_LABELS = {
  cash: 'نقدي',
  credit: 'آجل',
  bank: 'تحويل بنكي',
  transfer: 'تحويل بنكي',
}

const emptyOr = (v) => (v === null || v === undefined ? '' : String(v).trim())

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

    const timer = setTimeout(async () => {
      await triggerPrint()
      onClose?.()
    }, 80)

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, payload])

  const triggerPrint = async () => {
    if (!payload) return

    const inv = payload.invoice || payload
    const contact = inv.contact || {}
    const companyInfo = session?.company_info || {}
    const details = Array.isArray(inv.details) ? inv.details : []

    const goldType = inv.gold_type || 'worked'
    const cfg = TYPE_CONFIG[goldType] || TYPE_CONFIG.worked
    const isGoldOnly = goldType === 'gold' || goldType === 'scrap'

    const totalBeforeTax = Number(
      inv.price_before_tax ??
      details.reduce(
        (s, d) =>
          s +
          Number(
            d.price_before_tax ??
              (Number(d.original_weight || d.weight || 0) * Number(d.gram_price || 0))
          ),
        0
      )
    )
    const totalDiscount = Number(
      inv.discount_amount ??
      details.reduce((s, d) => s + Number(d.discount_amount || 0), 0)
    )
    const totalVat = Number(
      inv.tax_amount ??
      details.reduce((s, d) => s + Number(d.tax_amount || 0), 0)
    )
    const totalAmount = Number(
      inv.total_amount ?? inv.price_with_tax ?? (totalBeforeTax + totalVat)
    )
    const totalWeight = Number(
      inv.total_weight ??
      inv.total_original_weight ??
      details.reduce((s, d) => s + Number(d.original_weight || d.weight || 0), 0)
    )
    const totalCalibratedWeight = Number(
      inv.total_gross_weight ??
      details.reduce((s, d) => s + Number(d.gross_weight || 0), 0)
    )
    const totalCount = details.reduce((s, d) => s + Number(d.quantity || 1), 0)

    const totalWords = totalAmount > 0 ? amountToArabicWords(totalAmount) : ''

    const printNotesRaw =
      session?.print_notes ??
      companyInfo?.print_notes ??
      payload?.print_notes ??
      ''

    const printNotesHTML = String(printNotesRaw || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `<div>${line}</div>`)
      .join('')

    const sellerName =
      companyInfo?.name || companyInfo?.company_name || session?.company_name || 'المنشأة'
    const vatNumber =
      companyInfo?.tax_no || companyInfo?.vat_no || session?.tax_no || '300000000000003'
    const isoTimestamp = inv.doc_date
      ? dayjs(inv.doc_date).format('YYYY-MM-DDTHH:mm:ss[Z]')
      : dayjs().format('YYYY-MM-DDTHH:mm:ss[Z]')

    const zatcaBase64 =
      inv.zatca_qr ||
      buildZatcaTlvBase64({
        sellerName,
        vatNumber,
        timestamp: isoTimestamp,
        totalWithVat: totalAmount,
        vatTotal: totalVat,
      })

    let qrDataUrl = ''
    try {
      qrDataUrl = await QRCode.toDataURL(zatcaBase64, {
        width: 142,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#1f2937', light: '#ffffff' },
      })
    } catch (err) {
      console.error('QR generation error:', err)
    }

    const headerHTML = companyInfo
      ? renderToStaticMarkup(<PrintHeader info={companyInfo} />)
      : ''

    const branchName = emptyOr(inv.branch?.name || session?.branch_name)
    const payLabel = PAYMENT_LABELS[inv.payment_method] || emptyOr(inv.payment_method)
    const formattedDate = inv.doc_date ? dayjs(inv.doc_date).format('DD/MM/YYYY') : ''
    const formattedTime = inv.doc_date ? dayjs(inv.doc_date).format('hh:mm:ss A') : ''

    const customerName = emptyOr(contact.name)
    const customerTaxNo = emptyOr(contact.tax_no || contact.vat_no)
    const customerContactLine = [emptyOr(contact.mobile || contact.phone), emptyOr(contact.address)]
      .filter(Boolean)
      .join(' - ')
    const headerStatement = emptyOr(inv.notes)

    const goldSimpleTableHTML = `
      <table class="items-grid gold-simple-grid">
        <thead>
          <tr>
            <th style="width:20%;">الوزن<div class="th-en">Weight</div></th>
            <th style="width:18%;">العيار<div class="th-en">Karat</div></th>
            <th style="width:16%;">العدد<div class="th-en">Count</div></th>
            <th style="width:22%;">السعر<div class="th-en">Price</div></th>
            <th style="width:24%;">الإجمالي<div class="th-en">Total</div></th>
          </tr>
        </thead>
        <tbody>
          ${
            details.length
              ? details
                  .map((d) => {
                    const weightVal = Number(d.original_weight || d.weight || 0).toFixed(3)
                    const karatLabel = emptyOr(d.karat?.name)
                    const countVal = Number(d.quantity || 1)
                    const priceVal = fmtMoney(d.gram_price)
                    const totalVal = fmtMoney(
                      d.net_amount ?? d.price_with_tax ?? d.line_total ?? 0
                    )
                    return `
                      <tr>
                        <td style="font-weight:900;color:#5c4500;">${weightVal}</td>
                        <td style="font-weight:800;">${karatLabel}</td>
                        <td style="font-weight:800;">${countVal}</td>
                        <td style="font-weight:800;">${priceVal}</td>
                        <td style="font-weight:900;color:#166534;">${totalVal}</td>
                      </tr>
                    `
                  })
                  .join('')
              : `<tr><td colspan="5" style="padding:18px;"></td></tr>`
          }
        </tbody>
      </table>
    `

    const detailedItemsTableHTML = `
      <table class="items-grid">
        <thead>
          <tr>
            <th style="width:10%;">رقم الصنف<div class="th-en">Item Code</div></th>
            <th style="width:24%;">اسم الصنف<div class="th-en">Item Name</div></th>
            <th style="width:7%;">العيار<div class="th-en">Karat</div></th>
            <th style="width:7%;">العدد<div class="th-en">Count</div></th>
            <th style="width:10%;">الوزن<div class="th-en">Weight</div></th>
            <th style="width:11%;">سعر الجرام<div class="th-en">Price</div></th>
            <th style="width:9%;">الخصم<div class="th-en">Discount</div></th>
            <th style="width:10%;">مبلغ الضريبة<div class="th-en">Tax</div></th>
            <th style="width:12%;">المجموع شامل الضريبة<div class="th-en">Total</div></th>
          </tr>
        </thead>
        <tbody>
          ${
            details.length
              ? details
                  .map((d) => {
                    const itemCode = emptyOr(d.item?.code || d.item_id)
                    const itemName = emptyOr(d.item?.name || d.description)
                    const karatName = emptyOr(d.karat?.name)
                    const qty = Number(d.quantity || 1)
                    const weight = Number(d.original_weight || d.weight || 0).toFixed(2)
                    const gramPrice = fmtMoney(d.gram_price)
                    const disc = fmtMoney(d.discount_amount || 0)
                    const tax = fmtMoney(d.tax_amount || 0)
                    const rowTotal = fmtMoney(
                      d.net_amount ?? d.price_with_tax ?? d.line_total ?? 0
                    )

                    return `
                      <tr>
                        <td>${itemCode}</td>
                        <td style="text-align:right;padding-right:8px;font-weight:800;">${itemName}</td>
                        <td>${karatName}</td>
                        <td>${qty}</td>
                        <td>${weight}</td>
                        <td>${gramPrice}</td>
                        <td>${disc}</td>
                        <td>${tax}</td>
                        <td style="font-weight:900;color:#5c4500;">${rowTotal}</td>
                      </tr>
                    `
                  })
                  .join('')
              : `<tr><td colspan="9" style="padding:18px;"></td></tr>`
          }
        </tbody>
      </table>
    `

    const bodyHTML = `
      <div class="print-sheet">
        ${headerHTML}

        <div class="top-meta-bar">
          <div class="meta-right">${branchName}</div>
          <div class="meta-center">${cfg.title}</div>
          <div class="meta-left">طريقة الدفع: <span>${payLabel}</span></div>
        </div>

        <table class="info-box-table">
          <tbody>
            <tr>
              <td class="lbl">رقم الفاتورة <span class="en">Inv No:</span></td>
              <td class="val highlight-num">${emptyOr(inv.doc_no)}</td>
              <td class="lbl">تاريخ الفاتورة <span class="en">Date:</span></td>
              <td class="val" dir="ltr" style="text-align:right;">${[formattedDate, formattedTime].filter(Boolean).join(' ')}</td>
            </tr>
            <tr>
              <td class="lbl">اسم العميل <span class="en">Customer:</span></td>
              <td class="val">${customerName}</td>
              <td class="lbl">الرقم الضريبي للعميل:</td>
              <td class="val">${customerTaxNo}</td>
            </tr>
            <tr>
              <td class="lbl">الجوال / العنوان:</td>
              <td class="val">${customerContactLine}</td>
              <td class="lbl">البيان:</td>
              <td class="val">${headerStatement}</td>
            </tr>
          </tbody>
        </table>

        <div class="items-area">
          ${isGoldOnly ? goldSimpleTableHTML : detailedItemsTableHTML}
        </div>

        <div class="bottom-section">
          <div class="summary-sheet">
            <div class="weights-pane">
              <div class="pane-head">
                <span>ملخص الأوزان</span>
                <span class="en-sub">Weights</span>
              </div>
              <div class="pane-line">
                <span>إجمالي الوزن:</span>
                <strong>${totalWeight.toFixed(3)} جم</strong>
              </div>
              <div class="pane-line">
                <span>الوزن المعاير:</span>
                <strong>${totalCalibratedWeight.toFixed(3)} جم</strong>
              </div>
              <div class="pane-line">
                <span>إجمالي العدد:</span>
                <strong>${totalCount}</strong>
              </div>
              <div class="pane-badge">${cfg.sideBadge}</div>
            </div>

            <div class="totals-pane">
              <div class="t-row">
                <span class="t-ar">إجمالي مبلغ الفاتورة</span>
                <span class="t-en">Total Amount Invoice</span>
                <span class="t-num">${fmtMoney(totalBeforeTax + totalDiscount)}</span>
              </div>
              <div class="t-row">
                <span class="t-ar">إجمالي مبلغ الخصم</span>
                <span class="t-en">Discount</span>
                <span class="t-num">${fmtMoney(totalDiscount)}</span>
              </div>
              <div class="t-row">
                <span class="t-ar">إجمالي ضريبة القيمة المضافة</span>
                <span class="t-en">Total VAT</span>
                <span class="t-num">${fmtMoney(totalVat)}</span>
              </div>
              <div class="t-row t-due">
                <span class="t-ar">إجمالي المبلغ شامل الضريبة</span>
                <span class="t-en">Total Amount Due</span>
                <span class="t-num">${fmtMoney(totalAmount)}</span>
              </div>
              <div class="tafgeet-line">${totalWords}</div>
            </div>

            <div class="qr-pane">
              ${qrDataUrl ? `<img src="${qrDataUrl}" alt="ZATCA QR" class="zatca-qr-img" />` : ''}
            </div>
          </div>

          ${printNotesHTML ? `<div class="print-notes-box">${printNotesHTML}</div>` : ''}

          <div class="signatures-row">
            <div>التوقيع: ........................................</div>
            <div>تمت بواسطة: <strong>${emptyOr(payload.printed_by || session?.name)}</strong></div>
            <div>البائع: <strong>${emptyOr(inv.user?.name || session?.name)}</strong></div>
          </div>
        </div>
      </div>
    `

    const extraStyles = `
      @page {
        size: A4 portrait;
        margin: 8mm;
      }

      .print-sheet {
        max-width: 960px;
        min-height: 274mm;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        font-weight: 700;
        color: #1f2937;
        direction: rtl;
      }

      .top-meta-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 14px;
        margin-top: 8px;
        background: rgba(184, 134, 11, 0.06);
        border: 1px solid rgba(184, 134, 11, 0.22);
        border-radius: 6px;
        font-size: 13px;
        font-weight: 900;
        color: #5c4500;
      }
      .top-meta-bar .meta-right { flex: 1; text-align: right; }
      .top-meta-bar .meta-center { flex: 1.4; text-align: center; font-size: 14.5px; color: #7a5d00; }
      .top-meta-bar .meta-left { flex: 1; text-align: left; }
      .top-meta-bar .meta-left span { color: #111827; }

      .info-box-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 6px;
        border: 1px solid rgba(184, 134, 11, 0.22);
        font-size: 12.5px;
      }
      .info-box-table td {
        padding: 6px 10px;
        border: 1px solid rgba(184, 134, 11, 0.14);
      }
      .info-box-table td.lbl {
        width: 20%;
        background: rgba(184, 134, 11, 0.035);
        color: #5c4500;
        font-weight: 800;
        white-space: nowrap;
      }
      .info-box-table td.lbl .en {
        font-size: 11px;
        color: #8f6200;
        margin-right: 4px;
      }
      .info-box-table td.val {
        width: 30%;
        color: #111827;
        font-weight: 800;
      }
      .info-box-table td.highlight-num {
        font-size: 14px;
        font-weight: 900;
        color: #7a5d00;
      }

      .items-area {
        margin-top: 8px;
        flex: 1;
        display: flex;
        flex-direction: column;
      }
      .items-grid {
        width: 100%;
        height: 100%;
        border-collapse: collapse;
        border: 1px solid rgba(184, 134, 11, 0.22);
        font-size: 12.5px;
      }
      .items-grid thead th {
        background: rgba(184, 134, 11, 0.08) !important;
        color: #5c4500 !important;
        font-weight: 900 !important;
        text-align: center !important;
        padding: 7px 6px !important;
        border: 1px solid rgba(184, 134, 11, 0.22) !important;
        line-height: 1.25;
      }
      .items-grid .th-en {
        font-size: 10px;
        font-weight: 700;
        color: #8f6200;
      }
      .items-grid tbody td {
        padding: 7px 6px;
        text-align: center;
        border: 1px solid rgba(184, 134, 11, 0.14);
        font-weight: 700;
        color: #111827;
        vertical-align: top;
      }
      .gold-simple-grid tbody td {
        padding: 9px 8px;
        font-size: 13px;
      }

      .bottom-section {
        margin-top: auto;
        padding-top: 10px;
      }

      .summary-sheet {
        display: flex;
        align-items: stretch;
        border: 1px solid rgba(184, 134, 11, 0.22);
        border-radius: 6px;
        overflow: hidden;
        background: #ffffff;
      }

      .weights-pane {
        flex: 0 0 22%;
        min-width: 165px;
        border-left: 1px solid rgba(184, 134, 11, 0.22);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background: rgba(184, 134, 11, 0.02);
      }
      .pane-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 6px 10px;
        background: rgba(184, 134, 11, 0.08);
        border-bottom: 1px solid rgba(184, 134, 11, 0.16);
        font-size: 12px;
        font-weight: 900;
        color: #5c4500;
      }
      .pane-head .en-sub {
        font-size: 10.5px;
        color: #8f6200;
      }
      .pane-line {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-bottom: 1px solid rgba(184, 134, 11, 0.12);
        font-size: 11.5px;
        color: #374151;
      }
      .pane-line strong {
        color: #7a5d00;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .pane-badge {
        padding: 8px 10px;
        text-align: center;
        font-size: 12.5px;
        font-weight: 900;
        color: #7a5d00;
        background: rgba(184, 134, 11, 0.07);
      }

      .totals-pane {
        flex: 1 1 auto;
        min-width: 0;
        border-left: 1px solid rgba(184, 134, 11, 0.22);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .t-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 10px;
        border-bottom: 1px solid rgba(184, 134, 11, 0.14);
        font-size: 12px;
      }
      .t-row .t-ar {
        flex: 1 1 auto;
        min-width: 0;
        text-align: right;
        font-weight: 800;
        color: #1f2937;
      }
      .t-row .t-en {
        flex: 0 0 auto;
        text-align: left;
        font-weight: 700;
        color: #8f6200;
        font-size: 10.5px;
        white-space: nowrap;
      }
      .t-row .t-num {
        flex: 0 0 auto;
        min-width: 118px;
        text-align: left;
        font-weight: 900;
        font-size: 12px;
        color: #111827;
        border-right: 1px solid rgba(184, 134, 11, 0.16);
        padding-right: 8px;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.2px;
      }
      .t-row.t-due {
        background: rgba(184, 134, 11, 0.08);
        font-weight: 900;
        color: #5c4500;
      }
      .t-row.t-due .t-num {
        font-size: 13px;
        color: #166534;
      }
      .tafgeet-line {
        padding: 8px 12px;
        text-align: center;
        font-size: 12px;
        font-weight: 900;
        color: #5c4500;
        background: rgba(184, 134, 11, 0.035);
        line-height: 1.5;
      }

      .qr-pane {
        flex: 0 0 150px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px;
        background: #ffffff;
      }
      .zatca-qr-img {
        width: 124px;
        height: 124px;
        object-fit: contain;
        display: block;
      }

      .print-notes-box {
        margin-top: 8px;
        padding: 7px 12px;
        font-size: 11.5px;
        line-height: 1.6;
        font-weight: 800;
        color: #374151;
        text-align: right;
        border-right: 3px solid rgba(184, 134, 11, 0.35);
        background: rgba(184, 134, 11, 0.03);
        border-radius: 4px;
      }

      .signatures-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 12px;
        padding-top: 8px;
        border-top: 1px dashed rgba(184, 134, 11, 0.3);
        font-size: 12px;
        font-weight: 800;
        color: #4a3b10;
      }

      @media print {
        .items-grid { page-break-inside: auto; }
        .items-grid thead { display: table-header-group; }
        .items-grid tbody tr { page-break-inside: avoid; }
        .bottom-section, .summary-sheet, .info-box-table { page-break-inside: avoid; }
      }
    `

    openPrintWindow({
      title: `${cfg.title} ${emptyOr(inv.doc_no)}`.trim(),
      bodyHTML,
      extraStyles,
    })
  }

  return null
}