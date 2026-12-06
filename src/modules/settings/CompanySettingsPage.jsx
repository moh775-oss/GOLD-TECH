import { useEffect, useState, useCallback, useRef } from 'react'
import {
    Card,
    Tabs,
    Form,
    Select,
    Input,
    InputNumber,
    Switch,
    Button,
    Row,
    Col,
    Space,
    Divider,
    TimePicker,
    Spin,
} from 'antd'
import {
    SaveOutlined,
    ReloadOutlined,
    SettingOutlined,
    BellOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import notify from '../../lib/notify.jsx'
import { companySettingsApi } from './companySettingsApi.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'

const tabsStyles = {
    root: { borderWidth: 2, borderStyle: 'none', padding: 8, marginBottom: 10 },
    header: { backgroundColor: 'rgba(250, 228, 167, 0.96)' },
    item: { fontWeight: 700, color: '#022325', padding: '6px 10px' },
    indicator: { backgroundColor: 'rgba(77, 255, 126, 0.95)', height: 4 },
    body: { backgroundColor: 'rgb(235, 254, 255)' },
    content: { padding: 12 },
}

const toOptions = (list = [], extraLabel) =>
    list.map((item) => ({
        value: item.id,
        label: extraLabel ? extraLabel(item) : item.name,
    }))

export default function CompanySettingsPage() {
    const { updateSessionSettings } = useAuth()
    const updateSessionRef = useRef(updateSessionSettings)
    updateSessionRef.current = updateSessionSettings

    const [form] = Form.useForm()
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [activeTab, setActiveTab] = useState('general')
    const [options, setOptions] = useState({
        branches: [],
        users: [],
        stores: [],
        items: [],
        karats: [],
        categories: [],
        safes: [],
        banks: [],
        customers: [],
        suppliers: [],
        currencies: [],
        taxes: [],
        fiscal_years: [],
        cost_centers: [],
    })

    const applySettingsToForm = useCallback((s = {}) => {
        form.setFieldsValue({
            ...s,
            default_tax_rate: s.default_tax_rate != null ? Number(s.default_tax_rate) : 0,
            show_tax_pure_gold: s.show_tax_pure_gold ?? true,
            show_tax_worked_gold: s.show_tax_worked_gold ?? true,
            show_tax_making_wage: s.show_tax_making_wage ?? true,
            wage_notify_at_time: s.wage_notify_at_time ? dayjs(s.wage_notify_at_time, 'HH:mm') : null,
        })
    }, [form])

    const fetchSettings = useCallback(async () => {
        setLoading(true)
        try {
            const res = await companySettingsApi.get()
            if (res.data?.success) {
                const s = res.data.data || {}
                setOptions((prev) => ({ ...prev, ...(res.data.options || {}) }))
                applySettingsToForm(s)
                updateSessionRef.current?.(s)
            } else {
                notify.error(res.data?.message || 'فشل جلب الإعدادات')
            }
        } catch (e) {
            notify.error(e.response?.data?.message || 'فشل جلب الإعدادات')
        } finally {
            setLoading(false)
        }
    }, [applySettingsToForm])

    useEffect(() => {
        fetchSettings()
    }, [fetchSettings])

    const handleSaveAll = async () => {
        let values
        try {
            values = await form.validateFields()
        } catch {
            return
        }

        setSaving(true)
        try {
            const payload = {
                ...values,
                wage_notify_at_time: values.wage_notify_at_time
                    ? dayjs(values.wage_notify_at_time).format('HH:mm')
                    : null,
            }

            const res = await companySettingsApi.update(payload)
            if (res.data?.success) {
                notify.success(res.data.message || 'تم حفظ الإعدادات وتحديثها بنجاح')
                const updated = res.data.data || {}
                applySettingsToForm(updated)
                updateSessionRef.current?.(updated)
            } else {
                notify.error(res.data?.message || 'فشل حفظ الإعدادات')
            }
        } catch (e) {
            notify.error(e.response?.data?.message || 'فشل حفظ الإعدادات')
        } finally {
            setSaving(false)
        }
    }

    const notificationsEnabled = Form.useWatch('notifications_enabled', form)
    const wageNotificationsEnabled = Form.useWatch('wage_notifications_enabled', form)
    const taxEnabled = Form.useWatch('tax_enabled', form)

    // =========================================================
    // التبويب الأول: الإعدادات العامة والافتراضية
    // =========================================================
    const generalTabContent = (
        <div>
            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                القيم الافتراضية
            </Divider>
            <Row gutter={[12, 8]}>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_branch_id" label="الفرع الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر الفرع" options={toOptions(options.branches)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_user_id" label="المستخدم الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر المستخدم" options={toOptions(options.users)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_store_id" label="الخزينة الافتراضية">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر الخزينة" options={toOptions(options.stores)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_pure_store_id" label="خزينة الذهب الصافي (الخام)">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر الخزينة" options={toOptions(options.stores)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_scrap_store_id" label="خزينة الكسر">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر الخزينة" options={toOptions(options.stores)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_worked_store_id" label="خزينة المشغول">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر الخزينة" options={toOptions(options.stores)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_category_id" label="المجموعة / الفئة الافتراضية">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر المجموعة" options={toOptions(options.categories)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_karat_id" label="العيار الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر العيار" options={toOptions(options.karats)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_item_id" label="الصنف الافتراضي">
                        <Select
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الصنف"
                            options={toOptions(options.items, (i) => (i.code ? `${i.code} - ${i.name}` : i.name))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_safe_id" label="الصندوق الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر الصندوق" options={toOptions(options.safes)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_bank_id" label="البنك الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر البنك" options={toOptions(options.banks)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_customer_id" label="العميل الافتراضي (النقدي)">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر العميل" options={toOptions(options.customers)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_supplier_id" label="المورد الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر المورد" options={toOptions(options.suppliers)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="base_currency_id" label="العملة الأساسية">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر العملة" options={toOptions(options.currencies)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_fiscal_year_id" label="السنة المالية الافتراضية">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر السنة المالية" options={toOptions(options.fiscal_years)} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="default_cost_center_id" label="مركز التكلفة الافتراضي">
                        <Select allowClear showSearch optionFilterProp="label" placeholder="اختر مركز التكلفة" options={toOptions(options.cost_centers)} />
                    </Form.Item>
                </Col>
            </Row>

            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                بادئات المستندات والضرائب
            </Divider>
            <Row gutter={[12, 8]}>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="invoice_prefix_sale" label="بادئة المبيعات">
                        <Input placeholder="SAL-" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="invoice_prefix_purchase" label="بادئة المشتريات">
                        <Input placeholder="PUR-" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="voucher_prefix_receipt" label="بادئة سند القبض">
                        <Input placeholder="RCV-" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="voucher_prefix_payment" label="بادئة سند الصرف">
                        <Input placeholder="PAY-" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="journal_prefix" label="بادئة القيود">
                        <Input placeholder="JRN-" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="gold_price_source" label="مصدر سعر الذهب">
                        <Input placeholder="يدوي / البورصة" />
                    </Form.Item>
                </Col>

                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="tax_enabled" label="تفعيل الضريبة" valuePropName="checked">
                        <Switch checkedChildren="مفعل" unCheckedChildren="معطل" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="default_tax_rate" label="نسبة الضريبة (%)">
                        <InputNumber disabled={!taxEnabled} min={0} max={100} precision={2} style={{ width: '100%' }} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="auto_assign_store_by_karat" label="توجيه الخزينة بالعيار" valuePropName="checked">
                        <Switch checkedChildren="نعم" unCheckedChildren="لا" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="allow_negative_stock" label="السماح بالرصيد السالب" valuePropName="checked">
                        <Switch checkedChildren="نعم" unCheckedChildren="لا" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="allow_negative_gold" label="السماح بالذهب السالب" valuePropName="checked">
                        <Switch checkedChildren="نعم" unCheckedChildren="لا" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="print_show_tax" label="إظهار الضريبة بالطباعة" valuePropName="checked">
                        <Switch checkedChildren="نعم" unCheckedChildren="لا" />
                    </Form.Item>
                </Col>

                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="show_tax_pure_gold" label="إظهار الضرائب في الذهب الصافي" valuePropName="checked">
                        <Switch disabled={!taxEnabled} checkedChildren="إظهار" unCheckedChildren="إخفاء" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="show_tax_worked_gold" label="إظهار الضرائب في المصاغ" valuePropName="checked">
                        <Switch disabled={!taxEnabled} checkedChildren="إظهار" unCheckedChildren="إخفاء" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                    <Form.Item name="show_tax_making_wage" label="إظهار الضرائب في الأجور" valuePropName="checked">
                        <Switch disabled={!taxEnabled} checkedChildren="إظهار" unCheckedChildren="إخفاء" />
                    </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                    <Form.Item name="print_notes" label="ملاحظات الطباعة الافتراضية">
                        <Input.TextArea rows={2} placeholder="ملاحظات تظهر أسفل الفواتير والسندات..." />
                    </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                    <Form.Item name="custom_note" label="ملاحظات عامة للنظام">
                        <Input.TextArea rows={2} placeholder="ملاحظات إضافية..." />
                    </Form.Item>
                </Col>
            </Row>
        </div>
    )

    // =========================================================
    // التبويب الثاني: الإشعارات وتنبيهات الأجور
    // =========================================================
    const notificationsTabContent = (
        <div>
            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                التحكم العام بالإشعارات
            </Divider>
            <Row gutter={[16, 8]}>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="notifications_enabled" label="تفعيل نظام الإشعارات" valuePropName="checked">
                        <Switch checkedChildren="مفعل" unCheckedChildren="معطل" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="notification_sound_enabled" label="صوت الإشعارات والتنبيهات" valuePropName="checked">
                        <Switch disabled={!notificationsEnabled} checkedChildren="مفعل" unCheckedChildren="صامت" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="wage_notifications_enabled" label="تفعيل تنبيهات الأجور" valuePropName="checked">
                        <Switch disabled={!notificationsEnabled} checkedChildren="مفعل" unCheckedChildren="معطل" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="invoice_notifications_enabled" label="إشعارات الفواتير" valuePropName="checked">
                        <Switch disabled={!notificationsEnabled} checkedChildren="مفعل" unCheckedChildren="معطل" />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="voucher_notifications_enabled" label="إشعارات السندات" valuePropName="checked">
                        <Switch disabled={!notificationsEnabled} checkedChildren="مفعل" unCheckedChildren="معطل" />
                    </Form.Item>
                </Col>
            </Row>

            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                إعدادات التنبيهات
            </Divider>
            <Row gutter={[12, 8]}>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="wage_notify_after_days" label="التنبيه بعد (أيام)">
                        <InputNumber
                            disabled={!notificationsEnabled || !wageNotificationsEnabled}
                            min={0}
                            style={{ width: '100%' }}
                            placeholder="مثال: 3"
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="wage_notify_after_hours" label="التنبيه بعد (ساعات)">
                        <InputNumber
                            disabled={!notificationsEnabled || !wageNotificationsEnabled}
                            min={0}
                            style={{ width: '100%' }}
                            placeholder="مثال: 12"
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="wage_notify_at_time" label="وقت إرسال التنبيه اليومي">
                        <TimePicker
                            disabled={!notificationsEnabled || !wageNotificationsEnabled}
                            format="HH:mm"
                            style={{ width: '100%' }}
                            placeholder="اختر الوقت"
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                    <Form.Item name="wage_notify_rule_text" label="وصف قاعدة التنبيه">
                        <Input
                            disabled={!notificationsEnabled || !wageNotificationsEnabled}
                            placeholder="مثال: تنبيه عند تأخر سداد أجور الصياغة"
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                    <Form.Item name="wage_notify_message" label="نص رسالة التنبيه">
                        <Input.TextArea
                            disabled={!notificationsEnabled || !wageNotificationsEnabled}
                            rows={2}
                            placeholder="اكتب نص الإشعار الذي سيظهر للمستخدم..."
                        />
                    </Form.Item>
                </Col>
            </Row>
        </div>
    )

    // =========================================================
    // التبويبات
    // =========================================================
    const tabItems = [
        {
            key: 'general',
            label: (
                <span>
                    <SettingOutlined style={{ marginLeft: 6 }} />
                    الإعدادات العامة
                </span>
            ),
            children: generalTabContent,
            forceRender: true,
        },
        {
            key: 'notifications',
            label: (
                <span>
                    <BellOutlined style={{ marginLeft: 6 }} />
                    الإشعارات والتنبيهات
                </span>
            ),
            children: notificationsTabContent,
            forceRender: true,
        },
    ]

    return (
        <div className="page-container-pad" dir="rtl">
            <Card
                title="الإعدادات"
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchSettings} loading={loading}>
                            تحديث
                        </Button>
                    </Space>
                }
            >
                <Spin spinning={loading}>
                    <Form form={form} layout="vertical" dir="rtl">
                        <Tabs
                            direction="rtl"
                            activeKey={activeTab}
                            onChange={setActiveTab}
                            items={tabItems}
                            styles={tabsStyles}
                        />
                    </Form>
                </Spin>
                <Space>
                    <Button
                        type="primary"
                        icon={<SaveOutlined />}
                        loading={saving}
                        onClick={handleSaveAll}
                        style={{
                            background: 'linear-gradient(135deg, #d4a017, #b8860b)',
                            borderColor: '#b8860b',
                            fontWeight: 700,
                        }}
                    >
                        حفظ الإعدادات
                    </Button>
                </Space>
            </Card>
        </div>
    )
}