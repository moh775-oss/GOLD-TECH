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
import { useAuth } from '../../contexts/AuthContext.jsx'
import { salesInvoicesApi } from './salesInvoicesApi.jsx'
import '../../styles/invoice-layout.css'

const makeRow = ({ storeId = null, karatId = null, item = null } = {}) => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  item_id: item?.id ?? null,
  original_weight: Number(item?.weight ?? 0),
  karat_id: item?.karat_id ?? karatId ?? null,
  quantity: 1,
  gram_price: Number(item?.sale_price ?? 0),
  discount_amount: 0,
  tax_percent: Number(item?.tax_percent ?? 0),
  line_total: 0,
  is_manual_net: false,
  line_notes: '',
  store_id: storeId,
})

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

  const [contacts, setContacts] = useState([])
  const [stores, setStores] = useState([])
  const [safes, setSafes] = useState([])
  const [karats, setKarats] = useState([])
  const [items, setItems] = useState([])
  const [rows, setRows] = useState([makeRow()])

  const headerStoreId = Form.useWatch('store_id', form) ?? null
  const headerKaratId = Form.useWatch('default_karat_id', form) ?? session?.default_karat_id ?? null
  const headerDiscountAmt = Number(Form.useWatch('discount_amount', form) || 0)

  const karatPurityMap = useMemo(() => {
    const map = {}
    karats.forEach((k) => {
      map[k.id] = Number(k.the_value ?? k.name ?? 0)
    })
    return map
  }, [karats])

  const defaultKaratPurity = useMemo(() => {
    const p = headerKaratId ? karatPurityMap[headerKaratId] : 0
    return p > 0 ? p : 24
  }, [headerKaratId, karatPurityMap])

  useEffect(() => {
    salesInvoicesApi
      .jewelryCreate({ branch_id: session?.branch_id })
      .then((res) => {
        if (res.data?.success) {
          const d = res.data.data || {}
          const fetchedItems = d.items || []
          const fetchedKarats = d.karats || []
          const fetchedStores = d.stores || []
          const fetchedSafes = d.safes || []

          setContacts(d.contacts || [])
          setStores(fetchedStores)
          setSafes(fetchedSafes)
          setKarats(fetchedKarats)
          setItems(fetchedItems)

          if (!isEdit) {
            const firstStore =
              session?.default_worked_store_id ?? session?.default_store_id ?? fetchedStores[0]?.id ?? null
            const defaultKarat = session?.default_karat_id ?? fetchedKarats[0]?.id ?? null

            form.setFieldsValue({
              doc_date: dayjs(),
              doc_no: d.next_doc_no ?? undefined,
              contact_id: session?.default_customer_id ?? undefined,
              store_id: firstStore,
              safe_id: session?.default_safe_id ?? fetchedSafes[0]?.id ?? null,
              default_karat_id: defaultKarat,
              gold_type: 'worked',
              payment_method: 'cash',
              discount_amount: 0,
            })

            const initialItem =
              fetchedItems.find((i) => i.id === session?.default_item_id) ||
              fetchedItems[0] ||
              null

            if (initialItem) {
              setRows([
                makeRow({ storeId: firstStore, karatId: defaultKarat, item: initialItem }),
                makeRow({ storeId: firstStore, karatId: defaultKarat }),
              ])
            } else {
              setRows([makeRow({ storeId: firstStore, karatId: defaultKarat })])
            }
          }
        }
      })
      .catch(() => notify.error('فشل جلب بيانات نموذج المصاغ'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit])

  useEffect(() => {
    if (!isEdit) return
    setLoading(true)
    salesInvoicesApi
      .jewelryEdit(id)
      .then((res) => {
        if (res.data?.success && res.data?.data) {
          const d = res.data.data
          if (d.contacts) setContacts(d.contacts)
          if (d.stores) setStores(d.stores)
          if (d.safes) setSafes(d.safes)
          if (d.karats) setKarats(d.karats)
          if (d.items) setItems(d.items)

          const inv = d.invoice
          if (inv) {
            form.setFieldsValue({
              ...inv,
              doc_date: inv.doc_date ? dayjs(inv.doc_date) : dayjs(),
            })
            const mapped = (inv.details || []).map((det, idx) => ({
              key: det.id || `${idx}-${Date.now()}`,
              item_id: det.item_id ?? null,
              original_weight: Number(det.original_weight ?? det.weight ?? 0),
              karat_id: det.karat_id ?? session?.default_karat_id ?? null,
              quantity: Number(det.quantity ?? 1),
              gram_price: Number(det.gram_price ?? 0),
              discount_amount: Number(det.discount_amount ?? 0),
              tax_percent: Number(det.tax_percent ?? 0),
              line_total: Number(det.line_total ?? 0),
              is_manual_net: false,
              line_notes: det.notes ?? '',
              store_id: det.store_id ?? inv.store_id ?? null,
            }))
            setRows(
              mapped.length
                ? mapped
                : [makeRow({ storeId: inv.store_id, karatId: session?.default_karat_id ?? null })]
            )
          }
        }
      })
      .catch(() => notify.error('فشل جلب بيانات الفاتورة'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  const computedRows = useMemo(() => {
    return rows.map((r) => {
      const weight = Number(r.original_weight || 0)
      const qty = Number(r.quantity || 1)
      const gramPrice = Number(r.gram_price || 0)
      const taxPct = Number(r.tax_percent || 0)
      const taxFactor = 1 + taxPct / 100

      let baseAmount = Number((weight * gramPrice).toFixed(2))
      let discAmt = Number(r.discount_amount || 0)
      let beforeTax = 0
      let taxAmount = 0
      let netLineTotal = 0

      if (r.is_manual_net) {
        netLineTotal = Number(Math.max(0, r.line_total || 0).toFixed(2))
        beforeTax = taxPct > 0 ? Number((netLineTotal / taxFactor).toFixed(2)) : netLineTotal
        taxAmount = Number((netLineTotal - beforeTax).toFixed(2))
        discAmt = Math.max(0, Number((baseAmount - beforeTax).toFixed(2)))
      } else {
        beforeTax = Math.max(0, Number((baseAmount - discAmt).toFixed(2)))
        taxAmount = Number(((beforeTax * taxPct) / 100).toFixed(2))
        netLineTotal = Number((beforeTax + taxAmount).toFixed(2))
      }

      const currentPurity = r.karat_id ? karatPurityMap[r.karat_id] : defaultKaratPurity
      const calibratedWeight =
        currentPurity > 0 && defaultKaratPurity > 0
          ? Number(((weight * currentPurity) / defaultKaratPurity).toFixed(3))
          : Number(weight.toFixed(3))

      return {
        ...r,
        quantity: qty,
        grossAmount: baseAmount,
        discount_amount: discAmt,
        beforeTax,
        taxAmount,
        netRowTotal: netLineTotal,
        calibratedWeight,
      }
    })
  }, [rows, karatPurityMap, defaultKaratPurity])

  const summary = useMemo(() => {
    const grossSales = Number(computedRows.reduce((s, r) => s + r.grossAmount, 0).toFixed(2))
    const linesDisc = Number(computedRows.reduce((s, r) => s + r.discount_amount, 0).toFixed(2))
    const totalDiscountValue = Number((linesDisc + headerDiscountAmt).toFixed(2))
    const afterDiscount = Math.max(0, Number((grossSales - totalDiscountValue).toFixed(2)))
    const beforeTax = afterDiscount
    const totalVat = Number(computedRows.reduce((s, r) => s + r.taxAmount, 0).toFixed(2))
    const netTotal = Number((beforeTax + totalVat).toFixed(2))

    const grossWeight = Number(
      computedRows.reduce((s, r) => s + Number(r.original_weight || 0), 0).toFixed(3)
    )
    const calibratedWeight = Number(
      computedRows.reduce((s, r) => s + Number(r.calibratedWeight || 0), 0).toFixed(3)
    )

    return {
      grossSales,
      totalDiscountValue,
      afterDiscount,
      beforeTax,
      totalVat,
      netTotal,
      grossWeight,
      calibratedWeight,
    }
  }, [computedRows, headerDiscountAmt])

  const updateRow = (key, patch) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r
        const next = { ...r, ...patch }
        if (
          'original_weight' in patch ||
          'gram_price' in patch ||
          'discount_amount' in patch ||
          'tax_percent' in patch
        ) {
          next.is_manual_net = false
        }
        return next
      })
    )
  }

  const handleNetTotalChange = (key, newNetVal) => {
    const val = Number(newNetVal || 0)
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r
        const taxPct = Number(r.tax_percent || 0)
        const taxFactor = 1 + taxPct / 100
        const beforeTax = taxPct > 0 ? Number((val / taxFactor).toFixed(2)) : val
        const baseAmt = Number((Number(r.original_weight || 0) * Number(r.gram_price || 0)).toFixed(2))
        const newDisc = Math.max(0, Number((baseAmt - beforeTax).toFixed(2)))
        return {
          ...r,
          is_manual_net: true,
          line_total: val,
          discount_amount: newDisc,
        }
      })
    )
  }

  const handleItemSelect = (key, itemId) => {
    const found = items.find((i) => i.id === itemId)
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === key)
      if (idx === -1) return prev

      const next = [...prev]
      if (!found) {
        next[idx] = { ...next[idx], item_id: null, is_manual_net: false }
        return next
      }

      const resolvedKaratId = found.karat_id ?? headerKaratId ?? session?.default_karat_id ?? null

      next[idx] = {
        ...next[idx],
        item_id: found.id,
        original_weight: Number(found.weight ?? 0),
        karat_id: resolvedKaratId,
        gram_price: Number(found.sale_price ?? 0),
        tax_percent: Number(found.tax_percent ?? next[idx].tax_percent ?? 0),
        is_manual_net: false,
      }

      if (idx === next.length - 1) {
        next.push(
          makeRow({
            storeId: next[idx].store_id ?? headerStoreId,
            karatId: headerKaratId ?? session?.default_karat_id ?? null,
          })
        )
      }
      return next
    })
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
      return
    }

    setSaving(true)
    try {
      const activeRows = computedRows.filter(
        (r) => r.item_id || Number(r.original_weight || 0) > 0 || Number(r.netRowTotal || 0) > 0
      )
      const detailsSource = activeRows.length ? activeRows : computedRows

      const payload = {
        ...values,
        branch_id: values.branch_id || session?.branch_id,
        store_id: values.store_id ?? null,
        doc_date: values.doc_date
          ? values.doc_date.format('YYYY-MM-DD HH:mm')
          : dayjs().format('YYYY-MM-DD HH:mm'),
        gold_type: 'worked',
        total_weight: summary.grossWeight,
        total_original_weight: summary.grossWeight,
        total_gross_weight: summary.calibratedWeight,
        total_amount: summary.netTotal,
        details: detailsSource.map((r) => ({
          store_id: r.store_id ?? values.store_id ?? null,
          item_id: r.item_id ?? null,
          karat_id: r.karat_id ?? null,
          gold_type: 'worked',
          quantity: Number(r.quantity || 1),
          weight: Number(r.original_weight || 0),
          original_weight: Number(r.original_weight || 0),
          net_weight: Number(r.beforeTax || 0),
          gross_weight: Number(r.calibratedWeight || 0),
          gram_price: Number(r.gram_price || 0),
          discount_amount: Number(r.discount_amount || 0),
          tax_percent: Number(r.tax_percent || 0),
          tax_amount: Number(r.taxAmount || 0),
          line_total: Number(r.netRowTotal || 0),
          notes: r.line_notes || '',
        })),
      }

      const res = isEdit
        ? await salesInvoicesApi.jewelryUpdate(id, payload)
        : await salesInvoicesApi.jewelryStore(payload)

      if (res.data?.success) {
        const savedRow = res.data.data
        notify.success(res.data.message || 'تم الحفظ بنجاح')
        Modal.confirm({
          centered: true,
          title: 'تم حفظ فاتورة المصاغ بنجاح',
          content: `رقم المستند (${savedRow?.doc_no || '—'}). هل تريد الطباعة الآن؟`,
          okText: 'طباعة',
          cancelText: 'العودة للقائمة',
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

  const columns = [
    {
      title: 'اسم الصنف',
      dataIndex: 'item_id',
      width: 210,
      render: (val, r) => (
        <Select
          size="small"
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="اختر الصنف..."
          value={val}
          options={items.map((i) => ({
            value: i.id,
            label: `${i.code ? i.code + ' - ' : ''}${i.name}`,
          }))}
          onChange={(v) => handleItemSelect(r.key, v)}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'الوزن',
      dataIndex: 'original_weight',
      width: 105,
      render: (val, r) => (
        <InputNumber
          size="small"
          min={0}
          step={0.001}
          precision={3}
          value={val}
          onChange={(v) => updateRow(r.key, { original_weight: Number(v || 0) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'العيار',
      dataIndex: 'karat_id',
      width: 100,
      render: (val, r) => (
        <Select
          size="small"
          allowClear
          placeholder="العيار"
          value={val}
          options={karats.map((k) => ({ value: k.id, label: k.name }))}
          onChange={(v) => updateRow(r.key, { karat_id: v })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'العدد',
      dataIndex: 'quantity',
      width: 85,
      render: (val, r) => (
        <InputNumber
          size="small"
          min={1}
          step={1}
          precision={0}
          value={val}
          onChange={(v) => updateRow(r.key, { quantity: Number(v || 1) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'سعر الجرام',
      dataIndex: 'gram_price',
      width: 110,
      render: (val, r) => (
        <InputNumber
          size="small"
          min={0}
          step={0.01}
          precision={2}
          value={val}
          onChange={(v) => updateRow(r.key, { gram_price: Number(v || 0) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'الإجمالي',
      dataIndex: 'grossAmount',
      width: 105,
      render: (v) => <strong>{Number(v || 0).toFixed(2)}</strong>,
    },
    {
      title: 'قيمة الخصم',
      dataIndex: 'discount_amount',
      width: 105,
      render: (val, r) => (
        <InputNumber
          size="small"
          min={0}
          step={0.01}
          precision={2}
          value={val}
          onChange={(v) => updateRow(r.key, { discount_amount: Number(v || 0) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'ضريبة%',
      dataIndex: 'tax_percent',
      width: 90,
      render: (val, r) => (
        <InputNumber
          size="small"
          min={0}
          max={100}
          step={0.1}
          precision={2}
          value={val}
          onChange={(v) => updateRow(r.key, { tax_percent: Number(v || 0) })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'القيمة المضافة',
      dataIndex: 'taxAmount',
      width: 110,
      render: (v) => <span>{Number(v || 0).toFixed(2)}</span>,
    },
    {
      title: 'الصافي',
      dataIndex: 'netRowTotal',
      width: 120,
      render: (val, r) => (
        <InputNumber
          size="small"
          min={0}
          step={0.01}
          precision={2}
          value={val}
          onChange={(v) => handleNetTotalChange(r.key, v)}
          style={{ width: '100%', fontWeight: 700 }}
        />
      ),
    },
    {
      title: 'الملاحظات',
      dataIndex: 'line_notes',
      width: 140,
      render: (val, r) => (
        <Input
          size="small"
          placeholder="ملاحظة..."
          value={val}
          onChange={(e) => updateRow(r.key, { line_notes: e.target.value })}
        />
      ),
    },
    {
      title: '',
      key: 'del',
      width: 45,
      render: (_, r) => (
        <Button
          type="text"
          danger
          size="small"
          icon={<DeleteOutlined />}
          disabled={rows.length === 1}
          onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
        />
      ),
    },
  ]

  const desktopSummaryRows = [
    { label: 'إجمالي المبيعات', value: summary.grossSales.toFixed(2), highlight: false },
    { label: 'الخصم بقيمة', value: summary.totalDiscountValue.toFixed(2), highlight: false },
    { label: 'الإجمالي بعد الخصم', value: summary.afterDiscount.toFixed(2), highlight: false },
    { label: 'الإجمالي قبل الضريبة', value: summary.beforeTax.toFixed(2), highlight: false },
    { label: 'إجمالي القيمة المضافة', value: summary.totalVat.toFixed(2), highlight: false },
    { label: 'الصافي', value: summary.netTotal.toFixed(2), highlight: true },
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
            {isEdit ? 'تعديل فاتورة مبيعات مصاغ' : 'فاتورة مبيعات مصاغ'}
          </span>
        }
        extra={
          <Space>
            <Button size="small" icon={<ArrowRightOutlined />} onClick={() => navigate('/sales-jewelry')}>
              رجوع
            </Button>
            <Button
              size="small"
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              onClick={handleSubmit}
              style={{ background: '#b8860b', borderColor: '#b8860b' }}
            >
              حفظ
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" dir="rtl" disabled={loading}>
          <Row gutter={[10, 8]}>
            <Col xs={24} lg={19}>
              <Row gutter={[8, 6]}>
                <Col xs={12} sm={8} md={6}>
                  <Form.Item label="العميل" style={{ marginBottom: 4 }}>
                    <Space.Compact size="small" style={{ width: '100%' }}>
                      <Form.Item name="contact_id" noStyle>
                        <Select
                          size="small"
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          placeholder="اختر العميل"
                          style={{ width: '100%' }}
                          options={contacts.map((c) => ({ value: c.id, label: c.name }))}
                        />
                      </Form.Item>
                      <Tooltip title="إضافة عميل">
                        <Button size="small" icon={<UserAddOutlined />} onClick={() => setCustomerModalOpen(true)} />
                      </Tooltip>
                    </Space.Compact>
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="doc_no" label="رقم الفاتورة" style={{ marginBottom: 4 }}>
                    <InputNumber size="small" style={{ width: '100%' }} placeholder="تلقائي" />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="doc_date" label="تاريخ الفاتورة" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 4 }}>
                    <DatePicker size="small" showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="reference_no" label="رقم المرجع" style={{ marginBottom: 4 }}>
                    <Input size="small" placeholder="رقم المرجع" />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="store_id" label="خزينة الذهب" style={{ marginBottom: 4 }}>
                    <Select size="small" allowClear placeholder="اختر الخزينة" options={stores.map((s) => ({ value: s.id, label: s.name }))} />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="safe_id" label="صندوق نقدية" style={{ marginBottom: 4 }}>
                    <Select size="small" allowClear placeholder="اختر الصندوق" options={safes.map((s) => ({ value: s.id, label: s.name }))} />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="default_karat_id" label="العيار الافتراضي" style={{ marginBottom: 4 }}>
                    <Select size="small" allowClear placeholder="العيار" options={karats.map((k) => ({ value: k.id, label: k.name }))} />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="gold_type" label="نوع الذهب" style={{ marginBottom: 4 }}>
                    <Select size="small" disabled options={[{ value: 'worked', label: 'ذهب مشغول / مصاغ' }]} />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="payment_method" label="الدفع" style={{ marginBottom: 4 }}>
                    <Select
                      size="small"
                      options={[
                        { value: 'cash', label: 'نقدي' },
                        { value: 'credit', label: 'آجل' },
                        { value: 'bank', label: 'شبكة / بنك' },
                      ]}
                    />
                  </Form.Item>
                </Col>

                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="discount_amount" label="الخصم بقيمة" style={{ marginBottom: 4 }}>
                    <InputNumber size="small" min={0} step={0.01} precision={2} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={16} md={12}>
                  <Form.Item name="notes" label="ملاحظات أخرى" style={{ marginBottom: 4 }}>
                    <Input size="small" placeholder="ملاحظات أخرى..." />
                  </Form.Item>
                </Col>
              </Row>

              <Table
                bordered
                size="small"
                pagination={false}
                scroll={{ x: 1220 }}
                dataSource={computedRows}
                columns={columns}
                style={{ marginTop: 6 }}
              />
            </Col>

            <Col xs={24} lg={5}>
              <div className="invoice-totals-sticky-wrap">
                <div className="classic-totals-panel desktop-full-totals">
                  {desktopSummaryRows.map((item) => (
                    <div key={item.label} className={`classic-total-row ${item.highlight ? 'is-highlight' : ''}`}>
                      <span className="classic-total-label">{item.label}</span>
                      <span className="classic-total-value">{item.value}</span>
                    </div>
                  ))}
                  <div className="classic-total-net-banner">
                    <span>الإجمالي النهائي</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {summary.netTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      <RiyalIcon width={13} height={13} />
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
                </div>
              </div>
            </Col>
          </Row>
        </Form>
      </Card>

      <ContactFormModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        contact={null}
        type="customer"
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