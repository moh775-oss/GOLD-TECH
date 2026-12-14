import { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Form, Input, Switch, InputNumber, Select, Row, Col, Button, Tooltip, Card, Space, Spin } from 'antd'
import { ReloadOutlined, PrinterFilled, ArrowRightOutlined, SaveOutlined } from '@ant-design/icons'
import { useAuth } from '../../contexts/AuthContext.jsx'
import notify from '../../lib/notify.jsx'
import { itemsApi } from './itemsApi.jsx'
import AppModal from '../../components/AppModal.jsx'
import ItemPrintModal from './ItemPrintModal.jsx'
import './ItemFormModal.css'

export default function ItemForm({ open, onClose, item, onSaved }) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const { id } = useParams()

  const isModal = typeof open === 'boolean'
  const recordId = item?.id || id
  const isEdit = Boolean(recordId)

  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [loadingRecord, setLoadingRecord] = useState(false)
  const [loadedItem, setLoadedItem] = useState(item || null)
  const [printOpen, setPrintOpen] = useState(false)
  const [printData, setPrintData] = useState({ barcode: '', name: '', price: '', unit: '' })
  const barcodeRef = useRef(null)

  const [options, setOptions] = useState({
    categories: [], karats: [], taxes: [], currencies: [], stores: [],
    units: [], item_types: [], gold_types: [],
  })

  const watchedGoldType = Form.useWatch('gold_type', form)
  const watchedKaratId = Form.useWatch('karat_id', form)

  const isKarat24 = useCallback((karatId) => {
    if (!karatId) return false;
    const karat = options.karats.find(k => k.id === karatId);
    if (!karat) return false;
    return Number(karat.name) === 24 || Number(karat.the_value) === 24;
  }, [options.karats]);

  // ✅ التعديل هنا: منطق الضريبة (0% للصافي و 24، و 15% للمصاغ)
  useEffect(() => {
    if (!options.karats.length || !options.taxes.length) return;

    const zeroTax = options.taxes.find(t => Number(t.rate) === 0);
    const standardTax = options.taxes.find(t => Number(t.rate) === 15) || options.taxes.find(t => Number(t.rate) > 0);

    if (watchedGoldType === 'pure' || watchedGoldType === 'scrap') {
      const karat24 = options.karats.find(k => Number(k.name) === 24 || Number(k.the_value) === 24);
      if (karat24) {
        form.setFieldsValue({ karat_id: karat24.id });
      }
      form.setFieldsValue({ 
        tax_id: zeroTax ? zeroTax.id : null, 
        tax_rate: 0 
      });
    } else if (isKarat24(watchedKaratId)) {
      // لو العيار 24 في أي نوع آخر
      form.setFieldsValue({ 
        tax_id: zeroTax ? zeroTax.id : null, 
        tax_rate: 0 
      });
    } else if (watchedGoldType === 'worked') {
      // ✅ لو كان مصاغ وعياره ليس 24، نختار ضريبة 15%
      if (standardTax) {
        form.setFieldsValue({ 
          tax_id: standardTax.id, 
          tax_rate: Number(standardTax.rate) 
        });
      }
    }
  }, [watchedGoldType, watchedKaratId, options.karats, options.taxes, form, isKarat24]);

  const loadOptions = useCallback(async () => {
    try {
      const res = await itemsApi.meta()
      if (res.data.success) {
        setOptions(res.data.data)
        return res.data.data
      }
    } catch (e) {
      console.error('meta:', e.response?.data || e.message)
    }
    return null
  }, [])

  const fetchNextBarcode = useCallback(async () => {
    try {
      const res = await itemsApi.nextBarcode()
      if (res.data.success) {
        form.setFieldValue('barcode', res.data.data.barcode)
      }
    } catch (e) {
      console.error('nextBarcode:', e.response?.data || e.message)
    }
  }, [form])

  const resetForm = useCallback((data) => {
    const firstTax = data?.taxes?.[0] || null
    const firstKarat = data?.karats?.[0] || null
    form.resetFields()
    form.setFieldsValue({
      item_type: session?.default_item_type || 'worked',
      gold_type: session?.default_gold_type || 'worked',
      unit: 'جرام',
      is_active: true,
      is_sellable: true,
      is_purchasable: true,
      is_trackable: true,
      category_id: session?.default_category_id || null,
      tax_id: session?.default_tax_id || firstTax?.id || null,
      tax_rate: firstTax ? Number(firstTax.rate) : 0,
      karat_id: session?.default_karat_id || firstKarat?.id || null,
    })
  }, [form, session])

  const applyItemToForm = useCallback((srcItem) => {
    setLoadedItem(srcItem)
    form.setFieldsValue({
      ...srcItem,
      is_active: srcItem.is_active === 1 || srcItem.is_active === true,
      is_sellable: srcItem.is_sellable === 1 || srcItem.is_sellable === true,
      is_purchasable: srcItem.is_purchasable === 1 || srcItem.is_purchasable === true,
      is_trackable: srcItem.is_trackable === 1 || srcItem.is_trackable === true,
    })
  }, [form])

  useEffect(() => {
    if (isModal && !open) return

    loadOptions().then((data) => {
      if (item?.id) {
        applyItemToForm(item)
        return
      }

      if (!isModal && id) {
        setLoadingRecord(true)
        itemsApi.show(id)
          .then((res) => {
            if (res.data?.success && res.data?.data) {
              applyItemToForm(res.data.data)
            }
          })
          .catch(() => notify.error('فشل جلب بيانات الصنف'))
          .finally(() => setLoadingRecord(false))
        return
      }

      setLoadedItem(null)
      resetForm(data)
      fetchNextBarcode()
      setTimeout(() => barcodeRef.current?.focus(), 250)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModal, open, item?.id, id])

  const handleBarcodeBlur = async () => {
    const current = form.getFieldValue('barcode')
    if (!current || String(current).trim() === '') {
      await fetchNextBarcode()
    }
  }

  const handleOk = async () => {
    let values
    try { values = await form.validateFields() } catch { return }

    setSaving(true)
    try {
      const payload = {
        ...values,
        branch_id: session?.branch_id,
        is_active: values.is_active ? 1 : 0,
        is_sellable: values.is_sellable ? 1 : 0,
        is_purchasable: values.is_purchasable ? 1 : 0,
        is_trackable: values.is_trackable ? 1 : 0,
      }

      const res = isEdit
        ? await itemsApi.update(recordId, payload)
        : await itemsApi.create(payload)

      if (res.data.success) {
        notify.success(res.data.message)
        if (isModal) {
          onSaved?.(res.data.data)
          if (!isEdit) {
            const data = await loadOptions()
            resetForm(data)
            fetchNextBarcode()
            setTimeout(() => barcodeRef.current?.focus(), 200)
          }
        } else if (isEdit) {
          navigate('/items')
        } else {
          const data = await loadOptions()
          resetForm(data)
          fetchNextBarcode()
          setTimeout(() => barcodeRef.current?.focus(), 200)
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

  const openPrint = () => {
    setPrintData({
      barcode: form.getFieldValue('barcode') || '',
      name: form.getFieldValue('name') || '',
      price: form.getFieldValue('sale_price_with_tax') || '',
      unit: form.getFieldValue('unit') || '',
    })
    setPrintOpen(true)
  }

  const currentTaxRate = Form.useWatch('tax_rate', form) || 0
  const saleWithTax = Form.useWatch('sale_price_with_tax', form) || 0
  const purchaseWithTax = Form.useWatch('purchase_price_with_tax', form) || 0
  const makingSale = Form.useWatch('making_charge_sale', form) || 0
  const makingPurchase = Form.useWatch('making_charge_purchase', form) || 0

  const totalSale = Number(saleWithTax) + Number(makingSale)
  const totalPurchase = Number(purchaseWithTax) + Number(makingPurchase)

  const formContent = (
    <>
      <Spin spinning={loadingRecord}>
        <Form form={form} layout="vertical" dir="rtl" size="small">
          {/* ✅ إضافة align="stretch" لتساوي الكاردين */}
          <Row gutter={10} align="stretch">
            <Col xs={24} md={14} style={{ display: 'flex', flexDirection: 'column' }}>
              <Row gutter={6}>
                <Col xs={24} md={10}>
                  <Form.Item label="الباركود" style={{ marginBottom: 6 }}>
                    <div className="barcode-input-wrap">
                      <Form.Item name="barcode" noStyle>
                        <Input ref={barcodeRef} placeholder="تلقائياً" onBlur={handleBarcodeBlur} />
                      </Form.Item>
                      <Tooltip title="توليد جديد">
                        <Button size="small" icon={<ReloadOutlined />} onClick={fetchNextBarcode} />
                      </Tooltip>
                      <Tooltip title="طباعة ملصق">
                        <Button size="small" icon={<PrinterFilled />} onClick={openPrint} />
                      </Tooltip>
                    </div>
                  </Form.Item>
                </Col>
                <Col xs={24} md={14}>
                  <Form.Item name="category_id" label="المجموعة" rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                    <Select allowClear placeholder="اختر المجموعة" options={options.categories.map(c => ({ value: c.id, label: c.parent_id ? `— ${c.name}` : c.name }))} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={6}>
                <Col xs={12}>
                  <Form.Item name="name" label="اسم الصنف (عربي)" rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                    <Input placeholder="اسم الصنف" />
                  </Form.Item>
                </Col>
                <Col xs={12}>
                  <Form.Item name="name_en" label="اسم الصنف (إنجليزي)" style={{ marginBottom: 6 }}>
                    <Input placeholder="English name" />
                  </Form.Item>
                </Col>
              </Row>

              <div className="info-card" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div className="info-card-title">الأسعار والأجور</div>

                <Row gutter={6}>
                  <Col xs={12}>
                    <Form.Item name="sale_price_with_tax" label="إجمالي سعر البيع" style={{ marginBottom: 6 }}>
                      <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item name="purchase_price_with_tax" label="إجمالي سعر الشراء" style={{ marginBottom: 6 }}>
                      <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={6}>
                  <Col xs={12}>
                    <Form.Item name="making_charge_sale" label="أجرة البيع" style={{ marginBottom: 6 }}>
                      <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item name="making_charge_purchase" label="أجرة الشراء" style={{ marginBottom: 6 }}>
                      <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                {/* دفع المربع للأسفل لملء الفراغ */}
                <div className="totals-box" style={{ marginTop: 'auto' }}>
                  <div className="total-item">
                    <span className="total-label">إجمالي البيع</span>
                    <span className="total-value green">{Number(totalSale).toFixed(2)}</span>
                  </div>
                  <div className="total-divider" />
                  <div className="total-item">
                    <span className="total-label">إجمالي الشراء</span>
                    <span className="total-value blue">{Number(totalPurchase).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </Col>

            <Col xs={24} md={10} style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="info-card" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div className="info-card-title">النوع والتصنيف</div>

                <Form.Item label="الضريبة" style={{ marginBottom: 6 }}>
                  <div className="tax-wrap">
                    <Form.Item name="tax_id" noStyle>
                      <Select
                        allowClear
                        placeholder="اختر الضريبة"
                        className="tax-select"
                        disabled={watchedGoldType === 'pure' || watchedGoldType === 'scrap' || isKarat24(watchedKaratId)}
                        onChange={(taxId) => {
                          const tax = options.taxes.find(t => t.id === taxId)
                          form.setFieldValue('tax_rate', tax ? Number(tax.rate) : 0)
                        }}
                        options={options.taxes.map(t => ({ value: t.id, label: t.name }))}
                      />
                    </Form.Item>
                    <span className="tax-rate-text">{Number(currentTaxRate).toFixed(0)}%</span>
                  </div>
                </Form.Item>

                <Row gutter={6}>
                  <Col xs={12}>
                    <Form.Item name="item_type" label="نوع الصنف" rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                      <Select options={options.item_types.map(t => ({ value: t.value, label: t.label }))} />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item name="gold_type" label="نوع الذهب" style={{ marginBottom: 6 }}>
                      <Select allowClear options={options.gold_types.map(t => ({ value: t.value, label: t.label }))} />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={6}>
                  <Col xs={12}>
                    <Form.Item name="unit" label="الوحدة" style={{ marginBottom: 6 }}>
                      <Select options={options.units.map(u => ({ value: u, label: u }))} />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item name="karat_id" label="العيار" style={{ marginBottom: 6 }}>
                      <Select 
                        allowClear 
                        options={options.karats.map(k => ({ value: k.id, label: k.name }))} 
                        disabled={watchedGoldType === 'pure' || watchedGoldType === 'scrap'} 
                      />
                    </Form.Item>
                  </Col>
                </Row>

                {/* دفع شريط الحالة للأسفل لملء الفراغ */}
                <div className="status-row" style={{ marginTop: 'auto' }}>
                  <span className="status-label">الحالة:</span>
                  <Form.Item name="is_active" valuePropName="checked" noStyle>
                    <Switch checkedChildren="نشط" unCheckedChildren="موقوف" size="small" />
                  </Form.Item>
                  <Form.Item name="is_sellable" valuePropName="checked" noStyle>
                    <Switch checkedChildren="بيع" unCheckedChildren="بيع" size="small" />
                  </Form.Item>
                  <Form.Item name="is_purchasable" valuePropName="checked" noStyle>
                    <Switch checkedChildren="شراء" unCheckedChildren="شراء" size="small" />
                  </Form.Item>
                  <Form.Item name="is_trackable" valuePropName="checked" noStyle>
                    <Switch checkedChildren="تتبع" unCheckedChildren="تتبع" size="small" />
                  </Form.Item>
                </div>
              </div>
            </Col>
          </Row>

          {/* ✅ زر الحفظ أصبح على اليمين (بسبب اتجاه RTL) */}
          <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: 20 }}>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              onClick={handleOk}
              style={{ background: '#b8860b', borderColor: '#b8860b', width: '220px', height: '40px', fontSize: '15px', fontWeight: 'bold' }}
            >
              حفظ الصنف
            </Button>
          </div>
        </Form>
      </Spin>

      <ItemPrintModal open={printOpen} onClose={() => setPrintOpen(false)} data={printData} />
    </>
  )

  if (isModal) {
    return (
      <AppModal
        open={open}
        onCancel={onClose}
        onOk={handleOk}
        title={isEdit ? 'تعديل صنف' : 'إضافة صنف'}
        okText="حفظ"
        cancelText="إغلاق"
        confirmLoading={saving}
        width={980}
      >
        {formContent}
      </AppModal>
    )
  }

  return (
    <div className="page-container-pad">
      <Card
        title={isEdit ? `تعديل صنف: ${loadedItem?.name || recordId}` : 'إضافة صنف'}
        extra={
          <Space>
            <Button icon={<ArrowRightOutlined />} onClick={() => navigate('/items')}>رجوع</Button>
          </Space>
        }
      >
        {formContent}
      </Card>
    </div>
  )
}