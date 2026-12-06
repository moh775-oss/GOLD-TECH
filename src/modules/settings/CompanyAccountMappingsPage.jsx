import { useEffect, useState, useCallback } from 'react'
import {
    Card,
    Tabs,
    Form,
    Select,
    Button,
    Row,
    Col,
    Space,
    Divider,
    Spin,
} from 'antd'
import {
    SaveOutlined,
    ReloadOutlined,
    BookOutlined,
} from '@ant-design/icons'
import notify from '../../lib/notify.jsx'
import { companyAccountMappingsApi } from './companyAccountMappingsApi.jsx'

// ✅ نفس ستايل الـ Tabs المستخدم في CompanySettingsPage
const tabsStyles = {
    root: { borderWidth: 2, borderStyle: 'none', padding: 8, marginBottom: 10 },
    header: { backgroundColor: 'rgba(250, 228, 167, 0.96)' },
    item: { fontWeight: 700, color: '#022325', padding: '6px 10px' },
    indicator: { backgroundColor: 'rgba(77, 255, 126, 0.95)', height: 4 },
    body: { backgroundColor: 'rgb(235, 254, 255)' },
    content: { padding: 12 },
}

const SALE_FIELDS = [
    { name: 'sale_cash_settlement_acc_no', label: 'تسكير مبيعات مبالغ' },
    { name: 'sale_gold_settlement_acc_no', label: 'تسكير مبيعات ذهب' },
    { name: 'sale_pure_acc_no',            label: 'مبيعات ذهب صافي' },
    { name: 'sale_worked_acc_no',          label: 'مبيعات ذهب مصاغ' },
    { name: 'sale_gold_acc_no',            label: 'مبيعات ذهب كسر' },
    { name: 'sale_return_pure_acc_no',     label: 'مرتجع مبيعات صافي' },
    { name: 'sale_return_worked_acc_no',   label: 'مرتجع مبيعات مصاغ' },
    { name: 'sale_return_gold_acc_no',     label: 'مرتجع مبيعات كسر' },
]

const PURCHASE_FIELDS = [
    { name: 'purchase_cash_settlement_acc_no', label: 'تسكير مشتريات مبالغ' },
    { name: 'purchase_gold_settlement_acc_no', label: 'تسكير مشتريات ذهب' },
    { name: 'purchase_pure_acc_no',            label: 'مشتريات ذهب صافي' },
    { name: 'purchase_worked_acc_no',          label: 'مشتريات ذهب مصاغ' },
    { name: 'purchase_gold_acc_no',            label: 'مشتريات ذهب كسر' },
    { name: 'purchase_return_pure_acc_no',     label: 'مرتجع مشتريات صافي' },
    { name: 'purchase_return_worked_acc_no',   label: 'مرتجع مشتريات مصاغ' },
    { name: 'purchase_return_gold_acc_no',     label: 'مرتجع مشتريات كسر' },
]

export default function CompanyAccountMappingsPage() {
    const [form] = Form.useForm()
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [activeTab, setActiveTab] = useState('sales')
    const [accounts, setAccounts] = useState([])

    const fetchData = useCallback(async () => {
        setLoading(true)
        try {
            const res = await companyAccountMappingsApi.show()
            if (res.data?.success) {
                const d = res.data.data || {}
                setAccounts(d.accounts || [])
                if (d.mapping) form.setFieldsValue(d.mapping)
            } else {
                notify.error(res.data?.message || 'فشل جلب البيانات')
            }
        } catch (e) {
            notify.error(e.response?.data?.message || 'فشل جلب البيانات')
        } finally {
            setLoading(false)
        }
    }, [form])

    useEffect(() => {
        fetchData()
    }, [fetchData])

    const handleSaveAll = async () => {
        let values
        try {
            values = await form.validateFields()
        } catch {
            notify.error('يرجى تعبئة جميع الحقول الإجبارية')
            return
        }

        setSaving(true)
        try {
            const res = await companyAccountMappingsApi.update(values)
            if (res.data?.success) {
                notify.success(res.data.message || 'تم حفظ الحسابات الوسيطة بنجاح')
                const updated = res.data.data || {}
                if (updated) form.setFieldsValue(updated)
            } else {
                notify.error(res.data?.message || 'فشل الحفظ')
            }
        } catch (e) {
            notify.error(e.response?.data?.message || 'فشل الحفظ')
        } finally {
            setSaving(false)
        }
    }

    // value = acc_no, label = "acc_no - name"
    const accountOptions = accounts.map((a) => ({
        value: a.acc_no,
        label: `${a.acc_no} - ${a.name}`,
    }))

    const renderField = (f) => (
        <Col xs={24} sm={12} md={8} key={f.name}>
            <Form.Item
                name={f.name}
                label={f.label}
                rules={[{ required: true, message: 'مطلوب' }]}
            >
                <Select
                    allowClear={false}
                    showSearch
                    optionFilterProp="label"
                    placeholder="اختر الحساب"
                    options={accountOptions}
                />
            </Form.Item>
        </Col>
    )

    // =========================================================
    // تبويب المبيعات
    // =========================================================
    const salesTabContent = (
        <div>
            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                حسابات المبيعات والمرتجعات
            </Divider>
            <Row gutter={[12, 8]}>
                {SALE_FIELDS.map(renderField)}
            </Row>
        </div>
    )

    // =========================================================
    // تبويب المشتريات
    // =========================================================
    const purchasesTabContent = (
        <div>
            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                حسابات المشتريات والمرتجعات
            </Divider>
            <Row gutter={[12, 8]}>
                {PURCHASE_FIELDS.map(renderField)}
            </Row>
        </div>
    )

    // =========================================================
    // التبويبات
    // =========================================================
    const tabItems = [
        {
            key: 'sales',
            label: (
                <span>
                    <BookOutlined style={{ marginLeft: 6 }} />
                    المبيعات والمرتجعات
                </span>
            ),
            children: salesTabContent,
            forceRender: true,
        },
        {
            key: 'purchases',
            label: (
                <span>
                    <BookOutlined style={{ marginLeft: 6 }} />
                    المشتريات والمرتجعات
                </span>
            ),
            children: purchasesTabContent,
            forceRender: true,
        },
    ]

    return (
        <div className="page-container-pad" dir="rtl">
            <Card
                title="الحسابات الوسيطة"
                extra={
                    <Space>
                        <Button icon={<ReloadOutlined />} onClick={fetchData} loading={loading}>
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
                        حفظ الحسابات الوسيطة
                    </Button>
                </Space>
            </Card>
        </div>
    )
}