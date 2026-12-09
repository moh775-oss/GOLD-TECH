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

    // =========================================================
    // تبويب المبيعات
    // =========================================================
    const salesTabContent = (
        <div>
            <Divider orientation="left" style={{ color: '#8f6200', fontWeight: 700 }}>
                حسابات المبيعات والمرتجعات
            </Divider>
            <Row gutter={[12, 8]}>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_cash_settlement_acc_no" label="تسكير مبيعات مبالغ" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_gold_settlement_acc_no" label="تسكير مبيعات ذهب" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_pure_acc_no" label="مبيعات ذهب صافي" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_worked_acc_no" label="مبيعات ذهب مصاغ" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_gold_acc_no" label="مبيعات ذهب كسر" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_return_pure_acc_no" label="مرتجع مبيعات صافي" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_return_worked_acc_no" label="مرتجع مبيعات مصاغ" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="sale_return_gold_acc_no" label="مرتجع مبيعات كسر" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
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
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_cash_settlement_acc_no" label="تسكير مشتريات مبالغ" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_gold_settlement_acc_no" label="تسكير مشتريات ذهب" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_pure_acc_no" label="مشتريات ذهب صافي" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_worked_acc_no" label="مشتريات ذهب مصاغ" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_gold_acc_no" label="مشتريات ذهب كسر" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_return_pure_acc_no" label="مرتجع مشتريات صافي" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_return_worked_acc_no" label="مرتجع مشتريات مصاغ" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="purchase_return_gold_acc_no" label="مرتجع مشتريات كسر" rules={[{ required: true, message: 'مطلوب' }]} style={{ marginBottom: 10 }}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="اختر الحساب"
                            options={accounts.map((a) => ({ value: a.acc_no, label: `${a.acc_no} - ${a.name}` }))}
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
            key: 'sales',
            label: (
                <span>
                    <BookOutlined style={{ marginLeft: 6 }} />
                    المبيعات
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
                    المشتريات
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