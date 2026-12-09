import { useEffect, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import dayjs from 'dayjs'
import { useAuth } from '../../../contexts/AuthContext.jsx'
import PrintHeader from '../../../components/PrintHeader.jsx'
import { openPrintWindow, fmtMoney } from '../../../lib/printHtml.jsx'

const fmtWeight = (v) => `${Number(v || 0).toFixed(3)} جم`

export default function GoldCenterPrint({ open, onClose, payload }) {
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

    const companyInfo = session?.company_info || {}
    const summary = payload.summary || {}
    const byKarat = Array.isArray(payload.by_karat) ? payload.by_karat : []
    const operations = Array.isArray(payload.operations) ? payload.operations : []
    const modeLabel =
      payload.mode === 'sales'
        ? 'المبيعات فقط'
        : payload.mode === 'purchases'
          ? 'المشتريات فقط'
          : 'مبيعات ومشتريات'

    const headerHTML = companyInfo
      ? renderToStaticMarkup(<PrintHeader info={companyInfo} />)
      : ''

    const karatRowsHTML = byKarat.length
      ? byKarat
          .map(
            (k, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td style="font-weight:800;color:#5c4500;">${k.karat_name || ''}</td>
            <td style="font-weight:900;">${fmtWeight(k.required_weight)}</td>
            <td style="color:#166534;font-weight:800;">${fmtWeight(k.covered_weight)}</td>
            <td>${fmtMoney(k.total_amount)}</td>
            <td>${Number(k.count || 0)}</td>
          </tr>
        `
          )
          .join('')
      : `<tr><td colspan="6" style="padding:14px;"></td></tr>`

    const opRowsHTML = operations.length
      ? operations
          .map(
            (op, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${op.source_label || ''}</td>
            <td style="font-weight:800;">${op.doc_no || ''}</td>
            <td>${op.contact_name || ''}</td>
            <td>${op.karat_name || ''}</td>
            <td style="font-weight:800;color:#5c4500;">${fmtWeight(op.weight)}</td>
            <td>${fmtMoney(op.gram_price)}</td>
            <td style="font-weight:900;">${fmtMoney(op.total_amount)}</td>
            <td>${op.doc_date ? dayjs(op.doc_date).format('YYYY-MM-DD') : ''}</td>
          </tr>
        `
          )
          .join('')
      : `<tr><td colspan="9" style="padding:14px;"></td></tr>`

    const printNotesRaw = session?.print_notes ?? companyInfo?.print_notes ?? ''
    const printNotesHTML = String(printNotesRaw || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `<div>${line}</div>`)
      .join('')

    const bodyHTML = `
      <div class="print-sheet">
        ${headerHTML}

        <div class="top-meta-bar">
          <div>النطاق: <span>${modeLabel}</span></div>
          <div class="doc-title">لوحة متابعة مركز الذهب</div>
          <div>التاريخ: <span>${dayjs().format('YYYY-MM-DD HH:mm')}</span></div>
        </div>

        <table class="kpi-table">
          <tbody>
            <tr>
              <td class="k">وزن مطلوب تغطيته</td>
              <td class="v">${fmtWeight(summary.required_weight)}</td>
              <td class="k">وزن تم تغطيته</td>
              <td class="v" style="color:#166534;">${fmtWeight(summary.covered_weight)}</td>
            </tr>
            <tr>
              <td class="k">متبقي للتغطية</td>
              <td class="v">${fmtWeight(summary.remaining_weight)}</td>
              <td class="k">إجمالي العمليات (متأخر: ${Number(summary.overdue_count || 0)})</td>
              <td class="v">${Number(summary.operations_count || 0)}</td>
            </tr>
          </tbody>
        </table>

        <div class="sec-title">متابعة الالتزامات حسب العيار</div>
        <table class="rep-table">
          <thead>
            <tr>
              <th style="width:7%;">#</th>
              <th style="width:18%;">العيار</th>
              <th style="width:22%;">الوزن المطلوب تغطيته</th>
              <th style="width:20%;">الوزن المغطى</th>
              <th style="width:21%;">إجمالي المبالغ</th>
              <th style="width:12%;">العمليات</th>
            </tr>
          </thead>
          <tbody>${karatRowsHTML}</tbody>
        </table>

        <div class="sec-title">سجل عمليات التسكيرات</div>
        <table class="rep-table">
          <thead>
            <tr>
              <th style="width:6%;">#</th>
              <th style="width:10%;">المصدر</th>
              <th style="width:11%;">المستند</th>
              <th style="width:18%;">الطرف</th>
              <th style="width:10%;">العيار</th>
              <th style="width:13%;">الوزن</th>
              <th style="width:11%;">السعر</th>
              <th style="width:13%;">الإجمالي</th>
              <th style="width:11%;">التاريخ</th>
            </tr>
          </thead>
          <tbody>${opRowsHTML}</tbody>
        </table>

        ${printNotesHTML ? `<div class="print-notes-box">${printNotesHTML}</div>` : ''}

        <div class="foot">
          <div>طُبع بواسطة: <strong>${session?.name || ''}</strong></div>
          <div>بتاريخ: <strong>${dayjs().format('YYYY-MM-DD HH:mm')}</strong></div>
        </div>
      </div>
    `

    const extraStyles = `
      @page { size: A4 portrait; margin: 8mm; }
      .print-sheet { max-width: 960px; margin: 0 auto; direction: rtl; font-weight: 700; color: #1f2937; }
      .top-meta-bar {
        display: flex; align-items: center; justify-content: space-between;
        padding: 8px 14px; margin-top: 8px;
        background: rgba(184, 134, 11, 0.06);
        border: 1px solid rgba(184, 134, 11, 0.22);
        border-radius: 6px; font-size: 12.5px; font-weight: 800; color: #5c4500;
      }
      .doc-title { font-size: 15.5px; font-weight: 900; color: #7a5d00; }
      .kpi-table, .rep-table {
        width: 100%; border-collapse: collapse; margin-top: 8px;
        border: 1px solid rgba(184, 134, 11, 0.22); font-size: 12px;
      }
      .kpi-table td { padding: 6px 10px; border: 1px solid rgba(184, 134, 11, 0.14); }
      .kpi-table td.k { width: 24%; background: rgba(184, 134, 11, 0.035); color: #5c4500; font-weight: 800; }
      .kpi-table td.v { width: 26%; font-weight: 900; color: #111827; }
      .sec-title {
        margin-top: 10px; margin-bottom: 4px; font-size: 12.5px; font-weight: 900;
        color: #5c4500; padding-right: 8px; border-right: 3px solid rgba(184, 134, 11, 0.45);
      }
      .rep-table th {
        background: rgba(184, 134, 11, 0.08) !important; color: #5c4500 !important;
        font-weight: 900 !important; text-align: center !important; padding: 6px 5px !important;
        border: 1px solid rgba(184, 134, 11, 0.22) !important;
      }
      .rep-table td {
        padding: 6px 5px; text-align: center;
        border: 1px solid rgba(184, 134, 11, 0.14); font-weight: 700;
      }
      .print-notes-box {
        margin-top: 10px; padding: 7px 12px; font-size: 11.5px; line-height: 1.6;
        border-right: 3px solid rgba(184, 134, 11, 0.35);
        background: rgba(184, 134, 11, 0.03); border-radius: 4px;
      }
      .foot {
        display: flex; justify-content: space-between; margin-top: 14px; padding-top: 8px;
        border-top: 1px dashed rgba(184, 134, 11, 0.3); font-size: 11.5px; color: #5c4500;
      }
    `

    openPrintWindow({
      title: 'لوحة متابعة مركز الذهب',
      bodyHTML,
      extraStyles,
    })
  }

  return null
}