import { useEffect, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import dayjs from 'dayjs'
import { useAuth } from '../../../contexts/AuthContext.jsx'
import PrintHeader from '../../../components/PrintHeader.jsx'
import { openPrintWindow, fmtMoney } from '../../../lib/printHtml.jsx'

const fmtWeight = (v) => Number(v || 0).toFixed(3)

const getStatus = (row) => {
  const d = Number(row.total_debit)
  const c = Number(row.total_credit)
  if (d === c) return { text: 'متزن', color: '#15803d' }
  if (d > c) return { text: 'مدين', color: '#1d4ed8' }
  return { text: 'دائن', color: '#b45309' }
}

export default function AccountBalancesPrint({ open, onClose, payload }) {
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

    const { data = [], totals = {}, filters = {} } = payload
    const balanceType = filters.balance_type || 'all'

    const headerHTML = session?.company_info
      ? renderToStaticMarkup(<PrintHeader info={session.company_info} />)
      : ''

    const rowsHTML = data
      .map((r) => {
        const { text, color } = getStatus(r)
        
        const showDebit = r.total_debit !== 0 ? fmtMoney(r.total_debit) : ''
        const showCredit = r.total_credit !== 0 ? fmtMoney(r.total_credit) : ''
        const showBalance = r.balance !== 0 ? fmtMoney(Math.abs(r.balance)) : ''
        const showGoldDebit = r.total_gold_debit !== 0 ? fmtWeight(r.total_gold_debit) : ''
        const showGoldCredit = r.total_gold_credit !== 0 ? fmtWeight(r.total_gold_credit) : ''
        const showGoldBalance = r.gold_balance !== 0 ? fmtWeight(r.gold_balance) : ''

        return `
          <tr>
            <td>${r.acc_no || ''}</td>
            <td style="text-align:right;font-weight:${r.account_level < 4 ? '800' : '700'};">${r.name || ''}</td>
            ${balanceType !== 'gold' ? `
              <td style="color:#1d4ed8;font-weight:800;">${showDebit}</td>
              <td style="color:#b45309;font-weight:800;">${showCredit}</td>
              <td style="font-weight:800;">${showBalance}</td>
            ` : ''}
            ${balanceType !== 'cash' ? `
              <td>${showGoldDebit}</td>
              <td>${showGoldCredit}</td>
              <td>${showGoldBalance}</td>
            ` : ''}
            <td style="font-weight:800;">${r.type || '—'}</td>
            <td style="color:${color};font-weight:800;">${text}</td>
          </tr>
        `
      })
      .join('')

    const bodyHTML = `
      <div class="print-sheet">
        ${headerHTML}

        <div class="doc-title">تقرير أرصدة الحسابات</div>

        <div class="doc-strip">
          <div class="strip-right"><strong>من تاريخ:</strong> ${filters.from || '—'}</div>
          <div class="strip-center"><strong>إلى تاريخ:</strong> ${filters.to || '—'}</div>
          <div class="strip-left"><strong>عدد الحسابات:</strong> ${data.length}</div>
        </div>

        <table class="je-table accounts-table">
          <thead>
            <tr>
              <th>رقم الحساب</th>
              <th>اسم الحساب</th>
              ${balanceType !== 'gold' ? `
                <th>إجمالي مدين</th>
                <th>إجمالي دائن</th>
                <th>الرصيد</th>
              ` : ''}
              ${balanceType !== 'cash' ? `
                <th>ذهب مدين</th>
                <th>ذهب دائن</th>
                <th>رصيد الذهب</th>
              ` : ''}
              <th>النوع</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
            <tr class="totals-row">
              <td colspan="2">الإجمالي</td>
              ${balanceType !== 'gold' ? `
                <td>${totals.debit !== 0 ? fmtMoney(totals.debit) : ''}</td>
                <td>${totals.credit !== 0 ? fmtMoney(totals.credit) : ''}</td>
                <td></td>
              ` : ''}
              ${balanceType !== 'cash' ? `
                <td>${totals.gold_debit !== 0 ? fmtWeight(totals.gold_debit) : ''}</td>
                <td>${totals.gold_credit !== 0 ? fmtWeight(totals.gold_credit) : ''}</td>
                <td></td>
              ` : ''}
              <td colspan="2"></td>
            </tr>
          </tbody>
        </table>

        <div class="foot">
          <div>طُبع بواسطة: ${payload.printed_by || '—'}</div>
          <div>بتاريخ: ${dayjs(payload.print_at || new Date()).format('YYYY-MM-DD HH:mm')}</div>
        </div>
      </div>
    `

    const extraStyles = `
      /* ✅ إجبار الطباعة على الوضع الأفقي (Landscape) لمنع قص الأعمدة */
      @page {
        size: A4 landscape;
        margin: 5mm;
      }
      .print-sheet { max-width: 100%; margin: 0 auto; font-weight: 700; }
      .doc-strip {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 6px 10px; margin: 10px 0 12px;
        background: rgba(184, 134, 11, 0.12); border: 1px solid rgba(184, 134, 11, 0.45);
        border-radius: 8px; font-size: 12px; font-weight: 800; color: #1f2937;
      }
      .accounts-table th {
        background: rgba(184, 134, 11, 0.16) !important; color: #7a5d00 !important;
        font-weight: 800 !important; text-align: center !important;
        border: 1px solid rgba(184, 134, 11, 0.45) !important; padding: 6px 4px !important; font-size: 11px;
        white-space: nowrap; /* منع النص من الالتفاف */
      }
      .accounts-table td { 
        padding: 5px 4px !important; 
        font-size: 11px; 
        font-weight: 700; 
        text-align: center; 
        border: 1px solid #d1d5db; 
        white-space: nowrap;
      }
      .totals-row { background: #fffdf6 !important; font-weight: 800 !important; }
      .totals-row td { color: #7a5d00; font-size: 11.5px; }
      .foot { font-weight: 700; font-size: 11px; }
    `

    openPrintWindow({ title: 'أرصدة الحسابات', bodyHTML, extraStyles })
  }

  return null
}