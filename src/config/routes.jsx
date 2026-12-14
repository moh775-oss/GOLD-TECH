import { Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { DashboardOutlined, BookOutlined, RollbackOutlined, TeamOutlined, TruckOutlined, ApartmentOutlined, UserOutlined, SafetyOutlined, AppstoreOutlined, ShopOutlined, BankOutlined, CalculatorOutlined,GoldOutlined , DollarOutlined, InboxOutlined, ShoppingCartOutlined, WalletOutlined, FileTextOutlined, BarChartOutlined, SettingOutlined, AuditOutlined, TagsOutlined, HomeOutlined, FileDoneOutlined, FileExcelOutlined } from '@ant-design/icons'

import DashboardPage from '../modules/dashboard/DashboardPage'
import RegisterPage from '../modules/auth/RegisterPage'
import LoginPage from '../modules/auth/LoginPage'
import CompanyPage from '../modules/companies/CompaniesPage'
import CompanyInfoPage from '../modules/settings/CompanyInfoPage'
import CompanyReportPage from '../modules/companies/CompanyReportPage'
import AccountsPage from '../modules/accounts/ChartOfAccounts'
import CustomersPage from '../modules/contacts/CustomersPage'
import SuppliersPage from '../modules/contacts/SuppliersPage'
import SafesPage from '../modules/safes/SafesPage'
import BanksPage from '../modules/banks/BanksPage'
import TaxesPage from '../modules/taxes/TaxesPage'
import CurrenciesPage from '../modules/currencies/CurrenciesPage'
import CostCentersPage from '../modules/costCenters/CostCentersPage'
import ItemsPage from '../modules/items/ItemsPage'
import ItemForm from '../modules/items/ItemFormModal'
import ItemCategoriesPage from '../modules/itemCategories/ItemCategoriesPage'
import KaratsPage from '../modules/karats/KaratsPage'
import Branches from '../modules/branches/BranchesPage'
import UsersPage from '../modules/users/UsersPage'
import UsersPermissionsPage from '../modules/permissions/UsersPermissionsPage'
import JournalEntriesPage from '../modules/journalEntries/JournalEntriesPage'
import JournalEntryForm from '../modules/journalEntries/JournalEntryFormModal.jsx'
import ReceiptVouchersPage from '../modules/vouchers/receipt/ReceiptVouchersPage'
import PaymentVouchersPage from '../modules/vouchers/payment/PaymentVouchersPage'
import PaymentVoucherForm from '../modules/vouchers/payment/PaymentVoucherFormModal.jsx'
import ReceiptVoucherForm from '../modules/vouchers/receipt/ReceiptVoucherFormModal.jsx'
import AccountStatementPage from '../modules/accountStatement/AccountStatementPage'
import GoldOpeningBalancesPage from '../modules/goldOpeningBalances/GoldOpeningBalancesPage'
import CompanySettingsPage from '../modules/settings/CompanySettingsPage'
import CompanyAccountMappingsPage from '../modules/settings/CompanyAccountMappingsPage'
import AccountBalancesPage from '../modules/reports/accountBalances/AccountBalancesPage'
import GoldCenterPage from '../modules/reports/goldCenter/GoldCenterPage'
import FinancialMovement from '../modules/reports/financialMovement/FinancialMovementsPage'


// ==================== المبيعات ====================

  // تسكير المبيعات
  import SalesClosingsPage from '../modules/salesClosings/SalesClosingsPage'
  import SalesClosingForm from '../modules/salesClosings/SalesClosingForm'

  import SalesGoldReport from '../modules/salesInvoices/SalesGoldReport'
// مبيعات المصاغ
import SalesJewelryReport from '../modules/salesInvoices/SalesJewelryReport'
import SalesJewelryForm from '../modules/salesInvoices/SalesJewelryForm'

// مبيعات الصافي
import SalesNetReport from '../modules/salesInvoices/SalesNetReport'
import SalesNetForm from '../modules/salesInvoices/SalesNetForm'

import SalesGoldForm from '../modules/salesInvoices/SalesGoldForm'

// // مبيعات الأجور
// import SalesWagesReport from '../modules/salesInvoices/SalesWagesReport'
// import SalesWagesForm from '../modules/salesInvoices/SalesWagesForm'


// مرتجعات المبيعات
import SalesReturnGoldForm from '../modules/salesReturns/SalesReturnGoldForm'
import SalesReturnGoldReport from '../modules/salesReturns/SalesReturnGoldReport'
import SalesReturnJewelryForm from '../modules/salesReturns/SalesReturnJewelryForm'
import SalesReturnJewelryReport from '../modules/salesReturns/SalesReturnJewelryReport'
import SalesReturnNetForm from '../modules/salesReturns/SalesReturnNetForm'
import SalesReturnNetReport from '../modules/salesReturns/SalesReturnNetReport'

// ==================== المشتريات ====================

// تسكير المشتريات
import PurchaseClosingsPage from '../modules/purchaseClosings/PurchaseClosingsPage'
import PurchaseClosingForm from '../modules/purchaseClosings/PurchaseClosingForm'

// // مشتريات المصاغ
// import PurchaseJewelryReport from '../modules/purchaseInvoices/PurchaseJewelryReport'
// import PurchaseJewelryForm from '../modules/purchaseInvoices/PurchaseJewelryForm'

// // مشتريات الصافي
// import PurchaseNetReport from '../modules/purchaseInvoices/PurchaseNetReport'
// import PurchaseNetAddPage from '../modules/purchaseInvoices/PurchaseNetAddPage'
// import PurchaseNetForm from '../modules/purchaseInvoices/PurchaseNetForm'

// // مشتريات الأجور
// import PurchaseWagesReport from '../modules/purchaseInvoices/PurchaseWagesReport'
// import PurchaseWagesForm from '../modules/purchaseInvoices/PurchaseWagesForm'


// // مرتجعات المشتريات
// import PurchaseReturnJewelryReport from '../modules/purchaseReturnJewelry/PurchaseReturnJewelryReport'
// import PurchaseReturnJewelryForm from '../modules/purchaseReturnJewelry/PurchaseReturnJewelryForm'

// import PurchaseReturnNetReport from '../modules/purchaseReturnNet/PurchaseReturnNetReport'
// import PurchaseReturnNetForm from '../modules/purchaseReturnNet/PurchaseReturnNetForm'

// import PurchaseReturnWagesReport from '../modules/purchaseReturnWages/PurchaseReturnWagesReport'
// import PurchaseReturnWagesForm from '../modules/purchaseReturnWages/PurchaseReturnWagesForm'

// import PurchaseReturnClosingReport from '../modules/purchaseReturnClosing/PurchaseReturnClosingReport'
// import PurchaseReturnClosingForm from '../modules/purchaseReturnClosing/PurchaseReturnClosingForm'



const CompanyGuard = ({ children }) => {
  const { user } = useAuth()
  const { id } = useParams()
  if (id && String(id) !== '1') return <Navigate to="/" replace />
  if (!id && String(user?.company_id) !== '1') return <Navigate to="/" replace />
  return children
}

export const ROUTES = [
  { path: '/login', key: 'login', label: 'تسجيل الدخول', icon: null, component: LoginPage, showInMenu: false, public: true, withLayout: false },
  { path: '/register', key: 'register', label: 'إنشاء حساب', icon: null, component: RegisterPage, showInMenu: false, public: true, withLayout: false },
  { path: '/', key: 'dashboard', label: 'الرئيسية', icon: <DashboardOutlined />, component: DashboardPage, showInMenu: true, public: false, withLayout: true },
  
  // الشركات (محمية بـ CompanyGuard)
  { path: '/company', key: 'company', label: 'إدارة الشركات', icon: <ApartmentOutlined />, component: () => <CompanyGuard><CompanyPage /></CompanyGuard>, showInMenu: true, public: false, withLayout: false },
  { path: '/companies/:id/report', key: 'company-report', label: 'تقرير شركة', icon: <BarChartOutlined />, component: () => <CompanyGuard><CompanyReportPage /></CompanyGuard>, showInMenu: false, public: false, withLayout: false },
  { path: '/company-info', key: 'company-info', label: 'بيانات الشركة', icon: <ApartmentOutlined />, component: CompanyInfoPage, showInMenu: true, public: false, withLayout: false, permission: 'company_info.manage' },
  
  // الإعدادات
  { path: '/settings', key: 'settings', label: 'الإعدادات', icon: <SettingOutlined />, component: CompanySettingsPage, showInMenu: true, public: false, withLayout: false, permission: 'settings.manage', },
  {path: '/company-account-mappings',key: 'company-account-mappings',label: 'الحسابات الوسيطة',icon: <BookOutlined />,component: CompanyAccountMappingsPage,showInMenu: true,public: false,withLayout: false,permission: 'accounts.view',},
  // المستخدمون والأدوار
  { path: '/users', key: 'users', label: 'المستخدمون', icon: <UserOutlined />, component: UsersPage, showInMenu: true, public: false, withLayout: false, permission: 'users.view' },
  { path: '/permissions', key: 'permissions', label: 'صلاحيات المستخدمين', icon: <SafetyOutlined />, component: UsersPermissionsPage, showInMenu: true, public: false, withLayout: false, permission: 'roles.view' },
  
  // الحسابات والعملاء
  { path: '/accounts', key: 'accounts', label: 'دليل الحسابات', icon: <BookOutlined />, component: AccountsPage, showInMenu: true, public: false, withLayout: false, permission: 'accounts.view' },
  { path: '/customers', key: 'customers', label: 'العملاء', icon: <TeamOutlined />, component: CustomersPage, showInMenu: true, public: false, withLayout: false, permission: 'contacts.view' },
  { path: '/suppliers', key: 'suppliers', label: 'الموردين', icon: <TruckOutlined />, component: SuppliersPage, showInMenu: true, public: false, withLayout: false, permission: 'contacts.view' },
  { path: '/reports/account-balances', key: 'account-balances', label: 'أرصدة الحسابات', icon: <CalculatorOutlined />, component: AccountBalancesPage, showInMenu: true, public: false, withLayout: false, permission: 'accounts.view' },

  // الصناديق والبنوك والضرائب والعملات
  { path: '/safes', key: 'safes', label: 'الصناديق', icon: <ShopOutlined />, component: SafesPage, showInMenu: true, public: false, withLayout: false, permission: 'safes.view' },
  { path: '/banks', key: 'banks', label: 'البنوك', icon: <BankOutlined />, component: BanksPage, showInMenu: true, public: false, withLayout: false, permission: 'banks.view' },
  { path: '/taxes', key: 'taxes', label: 'الضرائب', icon: null, component: TaxesPage, showInMenu: true, public: false, withLayout: false, permission: 'taxes.view' },
  { path: '/currencies', key: 'currencies', label: 'العملات', icon: null, component: CurrenciesPage, showInMenu: true, public: false, withLayout: false, permission: 'currencies.view' },
  { path: '/cost-centers', key: 'cost-centers', label: 'مراكز التكلفة', icon: <ApartmentOutlined />, component: CostCentersPage, showInMenu: true, public: false, withLayout: false, permission: 'cost_centers.view' },
  { path: '/branches', key: 'branches', label: 'الفروع', icon: <ApartmentOutlined />, component: Branches, showInMenu: true, public: false, withLayout: false, permission: 'branches.view' },
  
  // الأصناف
  { path: '/items', key: 'items', label: 'الأصناف', icon: <AppstoreOutlined />, component: ItemsPage, showInMenu: true, public: false, withLayout: false, permission: 'items.view' },
  { path: '/items/new', key: 'items-new', label: 'إضافة صنف', icon: null, component: ItemForm, showInMenu: false, public: false, withLayout: false, permission: 'items.view' },
  { path: '/items/:id/edit', key: 'items-edit', label: 'تعديل صنف', icon: null, component: ItemForm, showInMenu: false, public: false, withLayout: false, permission: 'items.view' },
  { path: '/itemCategories', key: 'itemCategories', label: 'مجموعة الأصناف', icon: <AppstoreOutlined />, component: ItemCategoriesPage, showInMenu: true, public: false, withLayout: false, permission: 'item_categories.view' },
  { path: '/karats', key: 'karats', label: 'العيارات', icon: null, component: KaratsPage, showInMenu: true, public: false, withLayout: false, permission: 'karats.view' },
  
  // التقارير والقيود
  { path: '/reports/statement', key: 'account-statement', label: 'كشف حساب', icon: <FileTextOutlined />, component: AccountStatementPage, showInMenu: true, public: false, withLayout: false, permission: 'reports.contacts' },
  { path: '/journal-entries', key: 'journal-entries', label: 'القيود اليومية', icon: <FileTextOutlined />, component: JournalEntriesPage, showInMenu: true, public: false, withLayout: false, permission: 'journal.view' },
  { path: '/journal-entries/new', key: 'journal-entries-new', label: 'إضافة قيد يومي', icon: null, component: JournalEntryForm, showInMenu: false, public: false, withLayout: false, permission: 'journal.view' },
  { path: '/journal-entries/:id/edit', key: 'journal-entries-edit', label: 'تعديل قيد يومي', icon: null, component: JournalEntryForm, showInMenu: false, public: false, withLayout: false, permission: 'journal.view' },
  { path: '/gold-opening-balances', key: 'gold-opening-balances', label: 'رصيد افتتاحي', icon: <FileDoneOutlined />, component: GoldOpeningBalancesPage, showInMenu: true, public: false, withLayout: false, permission: 'gold_opening_balances.view' },
  
    // السندات
  { path: '/receipts', key: 'receipt', label: 'سندات القبض', icon: <AuditOutlined />, component: ReceiptVouchersPage, showInMenu: true, public: false, withLayout: false, permission: 'receipt_vouchers.view' },
  { path: '/receipt-vouchers/new', key: 'receipt-new', label: 'إضافة سند قبض', icon: null, component: ReceiptVoucherForm, showInMenu: false, public: false, withLayout: false, permission: 'receipt_vouchers.view' },
  { path: '/receipt-vouchers/:id/edit', key: 'receipt-edit', label: 'تعديل سند قبض', icon: null, component: ReceiptVoucherForm, showInMenu: false, public: false, withLayout: false, permission: 'receipt_vouchers.view' },

  { path: '/payments', key: 'payment', label: 'سندات الصرف', icon: <WalletOutlined />, component: PaymentVouchersPage, showInMenu: true, public: false, withLayout: false, permission: 'payment_vouchers.view' },
  { path: '/payment-vouchers/new', key: 'payment-new', label: 'إضافة سند صرف', icon: null, component: PaymentVoucherForm, showInMenu: false, public: false, withLayout: false, permission: 'payment_vouchers.view' },
  { path: '/payment-vouchers/:id/edit', key: 'payment-edit', label: 'تعديل سند صرف', icon: null, component: PaymentVoucherForm, showInMenu: false, public: false, withLayout: false, permission: 'payment_vouchers.view' },


  // تسكير المبيعات والمشتريات
  { path: '/sales-closings', key: 'sales-closings', label: 'تسكير المبيعات', icon: <DollarOutlined />, component: SalesClosingsPage, showInMenu: true, public: false, withLayout: false, permission: 'sales_closing.view' },
  { path: '/sales-closings/new', key: 'sales-closings-new', label: 'إضافة تسكير مبيعات', icon: null, component: SalesClosingForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_closing.view' },
  { path: '/sales-closings/:id/edit', key: 'sales-closings-edit', label: 'تعديل تسكير مبيعات', icon: null, component: SalesClosingForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_closing.view' },
  { path: '/purchase-closings', key: 'purchase-closings', label: 'تسكير المشتريات', icon: <ShoppingCartOutlined />, component: PurchaseClosingsPage, showInMenu: true, public: false, withLayout: false, permission: 'purchase_closing.view' },
  { path: '/purchase-closings/new', key: 'purchase-closings-new', label: 'إضافة تسكير مشتريات', icon: null, component: PurchaseClosingForm, showInMenu: false, public: false, withLayout: false, permission: 'purchase_closing.view' },
  { path: '/purchase-closings/:id/edit', key: 'purchase-closings-edit', label: 'تعديل تسكير مشتريات', icon: null, component: PurchaseClosingForm, showInMenu: false, public: false, withLayout: false, permission: 'purchase_closing.view' },

  // وأضف هذا العنصر داخل مصفوفة ROUTES:
  { path: '/reports/gold-center', key: 'gold-center', label: 'متابعة تسكيرات الذهب', icon: <GoldOutlined />, component: GoldCenterPage, showInMenu: true, public: false, withLayout: false, permission: 'reports.accounts' },

  { path: '/reports/financial-movements', key: 'financial-movements', label: 'مركز الحركة المالية', icon: <GoldOutlined />, component: FinancialMovement, showInMenu: true, public: false, withLayout: false, permission: 'reports.accounts' },

  // مبيعات المصاغ
  {path: '/sales-jewelry',key: 'sales-jewelry',label: 'قائمة مبيعات مصاغ',icon: <DollarOutlined />,component: SalesJewelryReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_jewelry.view',},
  {path: '/sales-jewelry/new',key: 'sales-jewelry-new',label: 'إضافة مبيعات مصاغ',icon: null,component: SalesJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_jewelry.create',},
  {path: '/sales-jewelry/:id/edit',key: 'sales-jewelry-edit',label: 'تعديل مبيعات مصاغ',icon: null,component: SalesJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_jewelry.edit',},
  // مبيعات الصافي
  {path: '/sales-net',key: 'sales-net',label: 'قائمة مبيعات صافي',icon: <DollarOutlined />,component: SalesNetReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_net.view',},
  {path: '/sales-net/new',key: 'sales-net-new',label: 'إضافة مبيعات صافي',icon: null,component: SalesNetForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_net.create',},
  {path: '/sales-net/:id/edit',key: 'sales-net-edit',label: 'تعديل مبيعات صافي',icon: null,component: SalesNetForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_net.edit',},
  
  {path: '/sales-gold',key: 'sales-gold',label: 'قائمة مبيعات ذهب',icon: <DollarOutlined />,component: SalesGoldReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_net.view',},
  {path: '/sales-gold/new',key: 'sales-gold-new',label: 'إضافة مبيعات ذهب',icon: null,component: SalesGoldForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_net.create',},
  {path: '/sales-gold/:id/edit',key: 'sales-gold-edit',label: 'تعديل مبيعات ذهب',icon: null,component: SalesGoldForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_net.edit',},
  

    // ============ مرتجعات المبيعات ============
  // مرتجع ذهب
  { path: '/sales-return-gold', key: 'sales-return-gold', label: 'قائمة مرتجع ذهب', icon: <RollbackOutlined />, component: SalesReturnGoldReport, showInMenu: true, public: false, withLayout: false, permission: 'sales_return_net.view' },
  { path: '/sales-return-gold/new', key: 'sales-return-gold-new', label: 'إضافة مرتجع ذهب', icon: null, component: SalesReturnGoldForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_return_net.create' },
  { path: '/sales-return-gold/:id/edit', key: 'sales-return-gold-edit', label: 'تعديل مرتجع ذهب', icon: null, component: SalesReturnGoldForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_return_net.edit' },

  // مرتجع صافي
  { path: '/sales-return-net', key: 'sales-return-net', label: 'قائمة مرتجع صافي', icon: <RollbackOutlined />, component: SalesReturnNetReport, showInMenu: true, public: false, withLayout: false, permission: 'sales_return_net.view' },
  { path: '/sales-return-net/new', key: 'sales-return-net-new', label: 'إضافة مرتجع صافي', icon: null, component: SalesReturnNetForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_return_net.create' },
  { path: '/sales-return-net/:id/edit', key: 'sales-return-net-edit', label: 'تعديل مرتجع صافي', icon: null, component: SalesReturnNetForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_return_net.edit' },

  // مرتجع مصاغ
  { path: '/sales-return-jewelry', key: 'sales-return-jewelry', label: 'قائمة مرتجع مصاغ', icon: <RollbackOutlined />, component: SalesReturnJewelryReport, showInMenu: true, public: false, withLayout: false, permission: 'sales_return_jewelry.view' },
  { path: '/sales-return-jewelry/new', key: 'sales-return-jewelry-new', label: 'إضافة مرتجع مصاغ', icon: null, component: SalesReturnJewelryForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_return_jewelry.create' },
  { path: '/sales-return-jewelry/:id/edit', key: 'sales-return-jewelry-edit', label: 'تعديل مرتجع مصاغ', icon: null, component: SalesReturnJewelryForm, showInMenu: false, public: false, withLayout: false, permission: 'sales_return_jewelry.edit' },



  // // مبيعات الأجور
  // {path: '/sales-wages',key: 'sales-wages',label: 'قائمة مبيعات أجور',icon: <DollarOutlined />,component: SalesWagesReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_wages.view',},
  // {path: '/sales-wages/new',key: 'sales-wages-new',label: 'إضافة مبيعات أجور',icon: null,component: SalesWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_wages.create',},
  // {path: '/sales-wages/:id/edit',key: 'sales-wages-edit',label: 'تعديل مبيعات أجور',icon: null,component: SalesWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_wages.edit',},
  // // مرتجع مبيعات المصاغ
  // {path: '/sales-return-jewelry',key: 'sales-return-jewelry',label: 'قائمة مرتجع مصاغ',icon: <RollbackOutlined />,component: SalesReturnJewelryReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_return_jewelry.view',},
  // {path: '/sales-return-jewelry/new',key: 'sales-return-jewelry-new',label: 'إضافة مرتجع مصاغ',icon: null,component: SalesReturnJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_jewelry.create',},
  // {path: '/sales-return-jewelry/:id/edit',key: 'sales-return-jewelry-edit',label: 'تعديل مرتجع مصاغ',icon: null,component: SalesReturnJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_jewelry.edit',},
  // // مرتجع مبيعات الصافي
  // {path: '/sales-return-net',key: 'sales-return-net',label: 'قائمة مرتجع صافي',icon: <RollbackOutlined />,component: SalesReturnNetReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_return_net.view',},
  // {path: '/sales-return-net/new',key: 'sales-return-net-new',label: 'إضافة مرتجع صافي',icon: null,component: SalesReturnNetForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_net.create',},
  // {path: '/sales-return-net/:id/edit',key: 'sales-return-net-edit',label: 'تعديل مرتجع صافي',icon: null,component: SalesReturnNetForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_net.edit',},
  // // مرتجع مبيعات الأجور
  // {path: '/sales-return-wages',key: 'sales-return-wages',label: 'قائمة مرتجع أجور',icon: <RollbackOutlined />,component: SalesReturnWagesReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_return_wages.view',},
  // {path: '/sales-return-wages/new',key: 'sales-return-wages-new',label: 'إضافة مرتجع أجور',icon: null,component: SalesReturnWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_wages.create',},
  // {path: '/sales-return-wages/:id/edit',key: 'sales-return-wages-edit',label: 'تعديل مرتجع أجور',icon: null,component: SalesReturnWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_wages.edit',},
  // // مرتجع مبيعات التسكير
  // {path: '/sales-return-closing',key: 'sales-return-closing',label: 'قائمة مرتجع تسكير',icon: <RollbackOutlined />,component: SalesReturnClosingReport,showInMenu: true,public: false,withLayout: false,permission: 'sales_return_closing.view',},
  // {path: '/sales-return-closing/new',key: 'sales-return-closing-new',label: 'إضافة مرتجع تسكير',icon: null,component: SalesReturnClosingForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_closing.create',},
  // {path: '/sales-return-closing/:id/edit',key: 'sales-return-closing-edit',label: 'تعديل مرتجع تسكير',icon: null,component: SalesReturnClosingForm,showInMenu: false,public: false,withLayout: false,permission: 'sales_return_closing.edit',},
  // // مشتريات المصاغ
  // {path: '/purchase-jewelry',key: 'purchase-jewelry',label: 'قائمة مشتريات مصاغ',icon: <ShoppingCartOutlined />,component: PurchaseJewelryReport,showInMenu: true,public: false,withLayout: false,permission: 'purchase_jewelry.view',},
  // {path: '/purchase-jewelry/new',key: 'purchase-jewelry-new',label: 'إضافة مشتريات مصاغ',icon: null,component: PurchaseJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_jewelry.create',},
  // {path: '/purchase-jewelry/:id/edit',key: 'purchase-jewelry-edit',label: 'تعديل مشتريات مصاغ',icon: null,component: PurchaseJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_jewelry.edit',},
  // // مشتريات الصافي
  // {path: '/purchase-net',key: 'purchase-net',label: 'قائمة مشتريات صافي',icon: <ShoppingCartOutlined />,component: PurchaseNetReport,showInMenu: true,public: false,withLayout: false,permission: 'purchase_net.view',},
  // {path: '/purchase-net/new',key: 'purchase-net-new',label: 'إضافة مشتريات صافي',icon: null,component: PurchaseNetAddPage,showInMenu: false,public: false,withLayout: false,permission: 'purchase_net.create',},
  // {path: '/purchase-net/:id/edit',key: 'purchase-net-edit',label: 'تعديل مشتريات صافي',icon: null,component: PurchaseNetForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_net.edit',},
  // // مشتريات الأجور
  // {path: '/purchase-wages',key: 'purchase-wages',label: 'قائمة مشتريات أجور',icon: <ShoppingCartOutlined />,component: PurchaseWagesReport,showInMenu: true,public: false,withLayout: false,permission: 'purchase_wages.view',},
  // {path: '/purchase-wages/new',key: 'purchase-wages-new',label: 'إضافة مشتريات أجور',icon: null,component: PurchaseWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_wages.create',},
  // {path: '/purchase-wages/:id/edit',key: 'purchase-wages-edit',label: 'تعديل مشتريات أجور',icon: null,component: PurchaseWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_wages.edit',},
  // // مرتجع مشتريات المصاغ
  // {path: '/purchase-return-jewelry',key: 'purchase-return-jewelry',label: 'قائمة مرتجع مصاغ',icon: <RollbackOutlined />,component: PurchaseReturnJewelryReport,showInMenu: true,public: false,withLayout: false,permission: 'purchase_return_jewelry.view',},
  // {path: '/purchase-return-jewelry/new',key: 'purchase-return-jewelry-new',label: 'إضافة مرتجع مصاغ',icon: null,component: PurchaseReturnJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_return_jewelry.create',},
  // {path: '/purchase-return-jewelry/:id/edit',key: 'purchase-return-jewelry-edit',label: 'تعديل مرتجع مصاغ',icon: null,component: PurchaseReturnJewelryForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_return_jewelry.edit',},
  // // مرتجع مشتريات الصافي
  // {path: '/purchase-return-net',key: 'purchase-return-net',label: 'قائمة مرتجع صافي',icon: <RollbackOutlined />,component: PurchaseReturnNetReport,showInMenu: true,public: false,withLayout: false,permission: 'purchase_return_net.view',},
  // {path: '/purchase-return-net/new',key: 'purchase-return-net-new',label: 'إضافة مرتجع صافي',icon: null,component: PurchaseReturnNetForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_return_net.create',},
  // {path: '/purchase-return-net/:id/edit',key: 'purchase-return-net-edit',label: 'تعديل مرتجع صافي',icon: null,component: PurchaseReturnNetForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_return_net.edit',},
  // // مرتجع مشتريات الأجور
  // {path: '/purchase-return-wages',key: 'purchase-return-wages',label: 'قائمة مرتجع أجور',icon: <RollbackOutlined />,component: PurchaseReturnWagesReport,showInMenu: true,public: false,withLayout: false,permission: 'purchase_return_wages.view',},
  // {path: '/purchase-return-wages/new',key: 'purchase-return-wages-new',label: 'إضافة مرتجع أجور',icon: null,component: PurchaseReturnWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_return_wages.create',},
  // {path: '/purchase-return-wages/:id/edit',key: 'purchase-return-wages-edit',label: 'تعديل مرتجع أجور',icon: null,component: PurchaseReturnWagesForm,showInMenu: false,public: false,withLayout: false,permission: 'purchase_return_wages.edit',},



]








// import {
//   DashboardOutlined,
//   BookOutlined,
//   DollarOutlined,
//   ShoppingCartOutlined,
//   TeamOutlined,
//   TruckOutlined,
//   FileTextOutlined,
//   SettingOutlined,
//   BgColorsOutlined,
//   ShopOutlined,
//   BankOutlined,
//   ApartmentOutlined,
//   CalculatorOutlined,
// } from '@ant-design/icons'


// import DashboardPage from '../modules/dashboard/DashboardPage'
// import RegisterPage from '../modules/auth/RegisterPage'
// import LoginPage from '../modules/auth/LoginPage'
// import CompanyPage from '../modules/companies/CompaniesPage'
// import AccountsPage from '../modules/accounts/ChartOfAccounts'
// import CustomersPage from '../modules/contacts/CustomersPage'
// import SuppliersPage from '../modules/contacts/SuppliersPage'
// import SafesPage from '../modules/safes/SafesPage'
// import BanksPage from '../modules/banks/BanksPage'
// import TaxesPage from '../modules/taxes/TaxesPage'
// import CurrenciesPage from '../modules/currencies/CurrenciesPage'
// import CostCentersPage from '../modules/costCenters/CostCentersPage'
// import ItemsPage from '../modules/items/ItemsPage'
// import ItemCategoriesPage from '../modules/itemCategories/ItemCategoriesPage'
// import Branches from '../modules/branches/BranchesPage'


// // import SalesSettlementPage from '../modules/sales-settlement/SalesSettlementPage'
// // import PurchasesSettlementPage from '../modules/purchases-settlement/PurchasesSettlementPage'

// // import StatementPage from '../modules/statement/StatementPage'
// // import SettingsPage from '../modules/settings/SettingsPage'
// // import AccountsPage from '../modules/accounts'
// // import ThemePage from '../theme/ThemePage'
// // import ContactsPage from '../modules/contacts/ContactsPage'
// // import JournalEntriesPage from '../modules/journal-entries/JournalEntriesPage'
// // import SafesPage from '../modules/safes/SafesPage'
// // import BanksPage from '../modules/banks/BanksPage'
// // import BranchesPage from '../modules/branches/BranchesPage'


// export const ROUTES = [
//   { path: '/login', key: 'login', label: 'تسجيل الدخول', icon: null, component: LoginPage, showInMenu: false, public: true , withLayout: false },
//   { path: '/', key: 'dashboard', label: 'الرئيسية', icon: <DashboardOutlined />, component: DashboardPage, showInMenu: true, public: false, withLayout: true },
//   { path: '/register', key: 'register', label: 'إنشاء حساب', icon: null, component: RegisterPage, showInMenu: false, public: true , withLayout: false },
//   { path: '/company', key: 'company', label: 'إدارة الشركات', icon: null, component: CompanyPage , showInMenu: false, public: false, withLayout: false,  },
//   { path: '/accounts', key: 'accounts', label: 'دليل الحسابات', icon: <BookOutlined />, component: AccountsPage, showInMenu: true , public: false, withLayout: false,  },
//   { path: '/customers', key: 'customers', label: 'العملاء', icon: <TeamOutlined />, component: CustomersPage, showInMenu: true , public: false, withLayout: false,  },
//   { path: '/suppliers', key: 'suppliers', label: 'الموردين', icon: <TruckOutlined />, component: SuppliersPage, showInMenu: true , public: false, withLayout: false,  },
//   { path: '/safes',      key: 'safes',      label: 'الصناديق', icon: null, component: SafesPage,      showInMenu: true, public: false , withLayout: false,  },
//   { path: '/banks',      key: 'banks',      label: 'البنوك',   icon: null, component: BanksPage,      showInMenu: true, public: false, withLayout: false,  },
//   { path: '/taxes',      key: 'taxes',      label: 'الضرائب',  icon: null, component: TaxesPage,      showInMenu: true, public: false, withLayout: false },
//   { path: '/currencies', key: 'currencies', label: 'العملات',  icon: null, component: CurrenciesPage, showInMenu: true, public: false, withLayout: false },
//   { path: '/cost-centers', key: 'cost-centers', label: 'مراكز التكلفة', icon: <ApartmentOutlined />, component: CostCentersPage, showInMenu: true ,public: false, withLayout: false },
//   { path: '/branches', key: 'branches', label: 'الفروع', icon: <ApartmentOutlined />, component: Branches, showInMenu: true ,public: false, withLayout: false },

//   { path: '/items', key: 'items', label: 'الاصناف',  icon: null, component: ItemsPage, showInMenu: true, public: false, withLayout: false },
//   { path: '/itemCategories', key: 'itemCategories', label: 'مجموعة الاصناف', icon: null, component: ItemCategoriesPage, showInMenu: true ,public: false, withLayout: false },

//   // { path: '/sales', key: 'sales', label: 'تسكير مبيعات', icon: <DollarOutlined />, component: SalesSettlementPage, showInMenu: true ,public: false, withLayout: false },
//   // { path: '/purchases', key: 'purchases', label: 'تسكير مشتريات', icon: <ShoppingCartOutlined />, component: PurchasesSettlementPage, showInMenu: true,public: false, withLayout: false  },
  
  



//   // { path: '/customers', key: 'customers', label: 'العملاء', icon: <TeamOutlined />, component: CustomersPage, showInMenu: true },
//   // { path: '/suppliers', key: 'suppliers', label: 'الموردين', icon: <TruckOutlined />, component: SuppliersPage, showInMenu: true },
//   // { path: '/contacts', key: 'contacts', label: 'العملاء والموردون', icon: <TeamOutlined />, component: ContactsPage, showInMenu: true },
//   // { path: '/journal-entries', key: 'journal-entries', label: 'القيود', icon: <CalculatorOutlined />, component: JournalEntriesPage, showInMenu: true },
//   // { path: '/accounts', key: 'accounts', label: 'دليل الحسابات', icon: <BookOutlined />, component: AccountsPage, showInMenu: true },
  

//   // { path: '/safes', key: 'safes', label: 'الصناديق', icon: <ShopOutlined />, component: SafesPage, showInMenu: true },
//   // { path: '/banks', key: 'banks', label: 'البنوك', icon: <BankOutlined />, component: BanksPage, showInMenu: true },
//   // { path: '/branches', key: 'branches', label: 'الفروع', icon: <ApartmentOutlined />, component: BranchesPage, showInMenu: true },
//   // { path: '/statement', key: 'statement', label: 'كشف حساب', icon: <FileTextOutlined />, component: StatementPage, showInMenu: true },
//   // { path: '/settings', key: 'settings', label: 'الإعدادات', icon: <SettingOutlined />, component: SettingsPage, showInMenu: true },
//   // { path: '/theme', key: 'theme', label: 'الألوان', icon: <BgColorsOutlined />, component: ThemePage, showInMenu: false },
// ]