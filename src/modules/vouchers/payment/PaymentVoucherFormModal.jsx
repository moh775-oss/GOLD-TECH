import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Form, Input, InputNumber, Select, Row, Col, DatePicker, Button, Card, Modal } from 'antd'
import { ArrowRightOutlined, SaveOutlined, GoldOutlined, DollarOutlined, PrinterOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAuth } from '../../../contexts/AuthContext.jsx'
import notify from '../../../lib/notify.jsx'
import AppModal from '../../../components/AppModal.jsx'
import { paymentVouchersApi } from './paymentVouchersApi.jsx'
import PaymentVoucherPrintModal from './PaymentVoucherPrintModal.jsx'
import '../shared/VoucherFormModal.css'

const PAYMENT_METHODS = [
  { value: 'cash', label: 'نقدي' },
  { value: 'bank', label: 'تحويل بنكي' },
]

export default function PaymentVoucherForm({ open, onClose, voucher, helpers = {}, onSaved }) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const { id } = useParams()

  const isModal = typeof open === 'boolean'
  const recordId = voucher?.id || id
  const isEdit = Boolean(recordId)

  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [loadingRecord, setLoadingRecord] = useState(false)

  const [includeCash, setIncludeCash] = useState(false)
  const [includeGold, setIncludeGold] = useState(true)

  const [printOpen, setPrintOpen] = useState(false)
  const [printingPayload, setPrintingPayload] = useState(null)

  const [localContacts, setLocalContacts] = useState(helpers.contacts || [])
  const [localSafes, setLocalSafes] = useState(helpers.safes || [])
  const [localBanks, setLocalBanks] = useState(helpers.banks || [])
  const [localStores, setLocalStores] = useState(helpers.stores || [])
  const [localKarats, setLocalKarats] = useState(helpers.karats || [])
  const [localCostCenters, setLocalCostCenters] = useState(helpers.costCenters || [])

  useEffect(() => {
    paymentVouchersApi.options().then(res => {
      if (res.data?.success) {
        const d = res.data.data || {}
        setLocalContacts(prev => prev.length ? prev : (d.contacts || []))
        setLocalSafes(prev => prev.length ? prev : (d.safes || []))
        setLocalBanks(prev => prev.length ? prev : (d.banks || []))
        setLocalStores(prev => prev.length ? prev : (d.stores || []))
        setLocalKarats(prev => prev.length ? prev : (d.karats || []))
        setLocalCostCenters(prev => prev.length ? prev : (d.cost_centers || []))

        if (!isEdit) {
          form.setFieldsValue({
            safe_id: form.getFieldValue('safe_id') ?? (session?.default_safe_id || d.safes?.[0]?.id || null),
            bank_id: form.getFieldValue('bank_id') ?? (session?.default_bank_id || d.banks?.[0]?.id || null),
            store_id: form.getFieldValue('store_id') ?? (session?.default_store_id || d.stores?.[0]?.id || null),
            cost_center_id: form.getFieldValue('cost_center_id') ?? (session?.default_cost_center_id || d.cost_centers?.[0]?.id || null),
            karat_id: form.getFieldValue('karat_id') ?? (session?.default_karat_id || d.karats?.[0]?.id || null),
          })
        }
      }
    }).catch(() => { })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, form])

  const paymentMethod = Form.useWatch('payment_method', form) || 'cash'
  const goldWeight = Form.useWatch('gold_weight', form)
  const karatId = Form.useWatch('karat_id', form)
  const cashAmt = Form.useWatch('cash_amount', form) || 0
  const goldAmt = Form.useWatch('gold_amount', form) || 0

  const hasCash = includeCash
  const hasGold = includeGold
  const isGoldOnly = hasGold && !hasCash
  const canUsePayment = !isGoldOnly
  const useSafe = canUsePayment && paymentMethod === 'cash'
  const useBank = canUsePayment && paymentMethod === 'bank'
  const total = (hasCash ? Number(cashAmt) : 0) + (hasGold ? Number(goldAmt) : 0)

  // حساب الوزن المعاير بالاعتماد على العيار الافتراضي للشركة
  useEffect(() => {
    if (!hasGold) return
    const w = Number(goldWeight || 0)
    const selectedKarat = localKarats.find((x) => String(x.id) === String(karatId))
    if (!selectedKarat) return

    const defaultKaratName = session?.default_karat_name || '24'
    const getKaratNum = (k) => {
      if (!k) return 0
      if (k.karat && Number(k.karat) > 0) return Number(k.karat)
      const fromName = Number(String(k.name || '').replace(/[^\d.]/g, ''))
      if (fromName > 0 && fromName <= 24) return fromName
      const tv = Number(k.the_value || 0)
      if (tv > 0) return Math.round(tv * 24)
      return 0
    }

    const sk = getKaratNum(selectedKarat)
    const dk = Number(defaultKaratName) || 24

    if (sk > 0 && dk > 0) {
      form.setFieldValue('gold_net_weight', Number((w * (sk / dk)).toFixed(3)))
    }
  }, [goldWeight, karatId, hasGold, localKarats, form, session?.default_karat_name])

  // تهيئة النموذج مرة واحدة فقط عند فتح صفحة/مودل جديد أو تعديل سجل
  useEffect(() => {
    if (isModal && !open) return

    if (voucher?.id) {
      const isCash = voucher.transaction_type === 'cash' || voucher.transaction_type === 'cash_gold'
      const isGold = voucher.transaction_type === 'gold' || voucher.transaction_type === 'cash_gold'
      setIncludeCash(isCash)
      setIncludeGold(isGold || !isCash)
      form.setFieldsValue({
        ...voucher,
        payment_method: voucher.payment_method || 'cash',
        doc_date: voucher.doc_date ? dayjs(voucher.doc_date) : null,
      })
      return
    }

    if (!isModal && id) {
      setLoadingRecord(true)
      paymentVouchersApi.show(id)
        .then((res) => {
          if (res.data?.success && res.data?.data) {
            const v = res.data.data
            const isCash = v.transaction_type === 'cash' || v.transaction_type === 'cash_gold'
            const isGold = v.transaction_type === 'gold' || v.transaction_type === 'cash_gold'
            setIncludeCash(isCash)
            setIncludeGold(isGold || !isCash)
            form.setFieldsValue({
              ...v,
              payment_method: v.payment_method || 'cash',
              doc_date: v.doc_date ? dayjs(v.doc_date) : null,
            })
          }
        })
        .catch(() => notify.error('فشل جلب بيانات السند'))
        .finally(() => setLoadingRecord(false))
      return
    }

    setIncludeCash(false)
    setIncludeGold(true)
    form.resetFields()
    form.setFieldsValue({
      doc_date: dayjs(),
      payment_method: 'cash',
      exchange_rate: 1,
      safe_id: session?.default_safe_id || null,
      bank_id: session?.default_bank_id || null,
      store_id: session?.default_store_id || null,
      cost_center_id: session?.default_cost_center_id || null,
      karat_id: session?.default_karat_id || null,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModal, open, voucher?.id, id, form])

  const handleToggleGold = (checked) => {
    if (!checked && !includeCash) {
      notify.warning('يجب اختيار ذهب أو ريال على الأقل')
      return
    }
    setIncludeGold(checked)
  }

  const handleToggleCash = (checked) => {
    if (!checked && !includeGold) {
      notify.warning('يجب اختيار ذهب أو ريال على الأقل')
      return
    }
    setIncludeCash(checked)
  }

  const triggerPrintModal = async (savedRow) => {
    try {
      const res = await paymentVouchersApi.print(savedRow.id)
      if (res.data?.success) {
        setPrintingPayload(res.data.data)
        setPrintOpen(true)
        return
      }
    } catch { }
    setPrintingPayload({ voucher: savedRow, print_at: dayjs().format('YYYY-MM-DD HH:mm:ss'), printed_by: session?.name || '' })
    setPrintOpen(true)
  }

  const promptPrintAfterSave = (savedRow) => {
    Modal.confirm({
      centered: true,
      title: 'تم حفظ السند بنجاح',
      content: `رقم المستند (${savedRow?.doc_no || '—'}). هل تريد طباعة المستند الآن؟`,
      okText: 'طباعة',
      cancelText: 'متابعة',
      icon: <PrinterOutlined style={{ color: '#b8860b' }} />,
      onOk: () => triggerPrintModal(savedRow),
    })
  }

  const handleSubmit = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    if (!includeCash && !includeGold) {
      notify.error('يجب اختيار ذهب أو ريال على الأقل')
      return
    }

    setSaving(true)
    try {
      let transactionType = 'cash'
      if (includeCash && includeGold) transactionType = 'cash_gold'
      else if (includeGold) transactionType = 'gold'

      const payload = {
        ...values,
        branch_id: values.branch_id || voucher?.branch_id || session?.branch_id,
        transaction_type: transactionType,
        doc_date: values.doc_date ? values.doc_date.format('YYYY-MM-DD') : undefined,
        exchange_rate: values.exchange_rate ?? 1,
        cash_amount: includeCash ? Number(values.cash_amount || 0) : 0,
        gold_amount: includeGold ? Number(values.gold_amount || 0) : 0,
        gold_weight: includeGold ? Number(values.gold_weight || 0) : 0,
        gold_net_weight: includeGold ? Number(values.gold_net_weight || 0) : 0,
        total_amount: (includeCash ? Number(values.cash_amount || 0) : 0) + (includeGold ? Number(values.gold_amount || 0) : 0),
      }

      const res = isEdit
        ? await paymentVouchersApi.update(recordId, payload)
        : await paymentVouchersApi.create(payload)

      if (res.data.success) {
        const savedRow = res.data.data
        notify.success(res.data.message)

        if (isModal) {
          onSaved?.(savedRow)
        } else {
          promptPrintAfterSave(savedRow)
          if (isEdit) navigate('/payments')
          else {
            form.resetFields()
            setIncludeCash(false)
            setIncludeGold(true)
            form.setFieldsValue({
              doc_date: dayjs(),
              payment_method: 'cash',
              exchange_rate: 1,
              safe_id: session?.default_safe_id || localSafes[0]?.id || null,
              bank_id: session?.default_bank_id || localBanks[0]?.id || null,
              store_id: session?.default_store_id || localStores[0]?.id || null,
              cost_center_id: session?.default_cost_center_id || localCostCenters[0]?.id || null,
              karat_id: session?.default_karat_id || localKarats[0]?.id || null,
            })
          }
        }
      } else {
        notify.error(res.data.message)
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الحفظ')
    } finally {
      setSaving(false)
    }
  }

  const formContent = (
    <>
      <Form form={form} layout="vertical" dir="rtl" size="small" disabled={loadingRecord}>
        <div className="voucher-form-grid">
          <div className="voucher-col right">
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="doc_date" label="التاريخ" rules={[{ required: true }]}>
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item label="نوع السند" required>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, height: 32, padding: '0 12px', borderRadius: 8, border: '1px solid rgba(212, 160, 23, 0.45)', background: 'rgba(212, 160, 23, 0.06)' }}>
                    <label className="rg-native-check-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', margin: 0 }}>
                      <input type="checkbox" className="rg-native-check" checked={includeGold} onChange={(e) => handleToggleGold(e.target.checked)} />
                      <span className="rg-native-check-text"><strong style={{ color: includeGold ? '#92400e' : '#6b7280' }}>ذهب</strong></span>
                    </label>
                    <label className="rg-native-check-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', margin: 0 }}>
                      <input type="checkbox" className="rg-native-check" checked={includeCash} onChange={(e) => handleToggleCash(e.target.checked)} />
                      <span className="rg-native-check-text"><strong style={{ color: includeCash ? '#1d4ed8' : '#6b7280' }}>ريال</strong></span>
                    </label>
                  </div>
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="contact_id" label="الحساب" rules={[{ required: true }]}>
              <Select allowClear showSearch optionFilterProp="label" placeholder="اختر" size="large" options={localContacts.map((c) => ({ value: c.id, label: c.name }))} />
            </Form.Item>

            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="safe_id" label="الصندوق">
                  <Select allowClear disabled={!useSafe} placeholder={useSafe ? 'اختر الصندوق' : 'غير مطلوب'} options={localSafes.map((s) => ({ value: s.id, label: s.name }))} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="store_id" label="الخزينة">
                  <Select allowClear disabled={!hasGold} placeholder={hasGold ? 'اختر الخزينة' : 'غير مطلوب'} options={localStores.map((s) => ({ value: s.id, label: s.name }))} />
                </Form.Item>
              </Col>
            </Row>

            <div className="voucher-cards">
              <div className={`voucher-card ${hasCash ? '' : 'disabled'}`}>
                <div className="card-title"><DollarOutlined /> الريال</div>
                <Form.Item name="cash_amount" label="المبلغ">
                  <InputNumber min={0} step={0.01} style={{ width: '100%' }} disabled={!hasCash} placeholder="0.00" />
                </Form.Item>
              </div>
              <div className={`voucher-card ${hasGold ? '' : 'disabled'}`}>
                <div className="card-title"><GoldOutlined /> الذهب</div>
                <Row gutter={8}>
                  <Col span={8}>
                    <Form.Item name="gold_weight" label="الوزن القائم">
                      <InputNumber min={0} step={0.001} style={{ width: '100%' }} disabled={!hasGold} />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name="karat_id" label="العيار">
                      <Select allowClear disabled={!hasGold} options={localKarats.map((k) => ({ value: k.id, label: k.name }))} />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name="gold_net_weight" label="الوزن المعاير">
                      <InputNumber min={0} step={0.001} style={{ width: '100%' }} disabled={!hasGold} />
                    </Form.Item>
                  </Col>
                </Row>
              </div>
            </div>
          </div>

          <div className="voucher-col left">
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="cost_center_id" label="مركز التكلفة">
                  <Select allowClear placeholder="اختر مركز التكلفة" options={localCostCenters.map((c) => ({ value: c.id, label: c.name }))} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="reference_no" label="رقم المرجع">
                  <Input placeholder="شيك / حوالة..." />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="payment_method" label="طريقة الدفع">
                  <Select options={PAYMENT_METHODS} onChange={(value) => {
                    if (value === 'bank') form.setFieldValue('safe_id', null)
                    else form.setFieldValue('bank_id', null)
                  }} disabled={!canUsePayment} placeholder={canUsePayment ? '' : 'غير مطلوب للذهب'} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="bank_id" label="البنك">
                  <Select allowClear disabled={!useBank} placeholder={useBank ? 'اختر البنك' : 'غير مطلوب'} options={localBanks.map((b) => ({ value: b.id, label: b.name }))} />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={10}>
              <Col span={24}>
                <Form.Item name="agent_name" label="المندوب">
                  <Input placeholder="اسم المندوب" />
                </Form.Item>
              </Col>
              <Col span={24}>
                <Form.Item name="description" label="البيان" className="statement-field">
                  <Input.TextArea rows={2} placeholder="بيان السند..." />
                </Form.Item>
              </Col>
            </Row>

            <div className="voucher-total-footer">
              <span>الإجمالي</span>
              <strong>{Number(total).toFixed(2)}</strong>
            </div>
          </div>
        </div>
      </Form>
      <PaymentVoucherPrintModal open={printOpen} onClose={() => setPrintOpen(false)} payload={printingPayload} />
    </>
  )

  if (isModal) {
    return (
      <AppModal open={open} onCancel={onClose} onOk={handleSubmit} title={isEdit ? 'تعديل سند صرف' : 'سند صرف جديد'} okText="حفظ" cancelText="إغلاق" confirmLoading={saving} width={1050}>
        {formContent}
      </AppModal>
    )
  }

  return (
    <div className="page-container-pad">
      <Card
        title={isEdit ? 'تعديل سند صرف' : 'إضافة سند صرف'}
        extra={
          <Button icon={<ArrowRightOutlined />} onClick={() => navigate('/payments')}>رجوع</Button>
        }
      >
        {formContent}
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSubmit} style={{ background: '#b8860b', borderColor: '#b8860b' }}>
            حفظ
          </Button>
        </div>
      </Card>
    </div>
  )
}