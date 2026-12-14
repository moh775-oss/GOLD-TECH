import {
  DollarOutlined, ShoppingCartOutlined,
  TeamOutlined, FileTextOutlined, SettingOutlined,
  BookOutlined, ShopOutlined, BankOutlined, ApartmentOutlined,
  CalculatorOutlined, UserOutlined, BuildOutlined, HomeOutlined,
  BarChartOutlined, AppstoreOutlined,
  WalletOutlined, InboxOutlined, FileDoneOutlined,
  TagsOutlined, PlusOutlined, UnorderedListOutlined,
  RollbackOutlined, GoldOutlined
} from '@ant-design/icons'

export const MENU_GROUPS = [
  {
    key: '/',
    label: 'الرئيسية',
    icon: <HomeOutlined />,
    permission: null,
  },
  {
    key: 'setup',
    label: 'التهيئة',
    icon: <BuildOutlined />,
    items: [
      { key: '/branches', label: 'الفروع', icon: <ApartmentOutlined />, permission: 'branches.view' },
      { key: '/users', label: 'المستخدمون', icon: <UserOutlined />, permission: 'users.view' },
      { key: '/accounts', label: 'دليل الحسابات', icon: <BookOutlined />, permission: 'accounts.view' },
      { key: '/customers', label: 'العملاء', icon: <TeamOutlined />, permission: 'contacts.view' },
      { key: '/suppliers', label: 'الموردون', icon: <TeamOutlined />, permission: 'contacts.view' },
      { key: '/safes', label: 'الصناديق', icon: <ShopOutlined />, permission: 'safes.view' },
      { key: '/banks', label: 'البنوك', icon: <BankOutlined />, permission: 'banks.view' },
      { key: '/taxes', label: 'الضرائب', icon: <CalculatorOutlined />, permission: 'taxes.view' },
      { key: '/cost-centers', label: 'مراكز التكلفة', icon: <ApartmentOutlined />, permission: 'cost_centers.view' },
    ],
  },
  {
    key: 'inventory',
    label: 'المخزون',
    icon: <InboxOutlined />,
    items: [
      { key: '/stores', label: 'الخزائن', icon: <ShopOutlined />, permission: 'stores.view' },
      { key: '/items/new', label: 'الأصناف', icon: <AppstoreOutlined />, permission: 'items.view' },
      { key: '/itemCategories', label: 'مجموعة الأصناف', icon: <TagsOutlined />, permission: 'item_categories.view' },
      { key: '/karats', label: 'العيارات', icon: <DollarOutlined />, permission: 'karats.view' },
      { key: '/warehouse-stock', label: 'أرصدة المخزون', icon: <InboxOutlined />, permission: 'warehouse_stock.view' },
      { key: '/stock-movements', label: 'حركات المخزون', icon: <ShoppingCartOutlined />, permission: 'stock_movements.view' },
    ],
  },
  {
    key: 'operations',
    label: 'العمليات',
    icon: <PlusOutlined />,
    items: [
      {
        key: 'ops-sales',
        label: 'المبيعات',
        icon: <GoldOutlined />,
                items: [
          { key: '/sales-closings/new', label: 'إضافة تسكير مبيعات', icon: <PlusOutlined />, permission: 'sales_closing.create' },

          { key: '/sales-gold/new',    label: 'إضافة مبيعات ذهب',    icon: <PlusOutlined />, permission: 'sales_net.create' },
          { key: '/sales-net/new',     label: 'إضافة مبيعات صافي',   icon: <PlusOutlined />, permission: 'sales_net.create' },
          { key: '/sales-jewelry/new', label: 'إضافة مبيعات مصاغ',   icon: <PlusOutlined />, permission: 'sales_jewelry.create' },
          { key: '/sales-wages/new',   label: 'إضافة مبيعات أجور',   icon: <PlusOutlined />, permission: 'sales_wages.create' },

          { key: '/sales-return-gold/new',    label: 'إضافة مرتجع ذهب',   icon: <RollbackOutlined />, permission: 'sales_return_net.create' },
          { key: '/sales-return-jewelry/new', label: 'إضافة مرتجع مصاغ',  icon: <RollbackOutlined />, permission: 'sales_return_jewelry.create' },
          { key: '/sales-return-net/new',     label: 'إضافة مرتجع صافي',  icon: <RollbackOutlined />, permission: 'sales_return_net.create' },
          { key: '/sales-return-wages/new',   label: 'إضافة مرتجع أجور',  icon: <RollbackOutlined />, permission: 'sales_return_wages.create' },
       ],
      },
      {
        key: 'ops-purchases',
        label: 'المشتريات',
        icon: <ShoppingCartOutlined />,
        items: [
          { key: '/purchase-closings/new', label: 'إضافة تسكير مشتريات', icon: <PlusOutlined />, permission: 'purchase_closing.create' },

          { key: '/purchase-jewelry/new', label: 'إضافة مشتريات مصاغ', icon: <PlusOutlined />, permission: 'purchase_jewelry.create' },
          { key: '/purchase-net/new', label: 'إضافة مشتريات صافي', icon: <PlusOutlined />, permission: 'purchase_net.create' },
          { key: '/purchase-wages/new', label: 'إضافة مشتريات أجور', icon: <PlusOutlined />, permission: 'purchase_wages.create' },
          { key: '/purchase-return-jewelry/new', label: 'إضافة مرتجع مصاغ', icon: <RollbackOutlined />, permission: 'purchase_return_jewelry.create' },
          { key: '/purchase-return-net/new', label: 'إضافة مرتجع صافي', icon: <RollbackOutlined />, permission: 'purchase_return_net.create' },
          { key: '/purchase-return-wages/new', label: 'إضافة مرتجع أجور', icon: <RollbackOutlined />, permission: 'purchase_return_wages.create' },
          { key: '/purchase-return-closing/new', label: 'إضافة مرتجع تسكير', icon: <RollbackOutlined />, permission: 'purchase_return_closing.create' },
        ],
      },
      { key: '/journal-entries/new', label: 'إضافة قيد يومي', icon: <PlusOutlined />, permission: 'journal.view' },
      { key: '/receipt-vouchers/new', label: 'إضافة سند قبض', icon: <PlusOutlined />, permission: 'receipt_vouchers.view' },
      { key: '/payment-vouchers/new', label: 'إضافة سند صرف', icon: <PlusOutlined />, permission: 'payment_vouchers.view' },
      { key: '/gold-opening-balances', label: 'رصيد افتتاحي', icon: <FileDoneOutlined />, permission: 'gold_opening_balances.view' },
    ],
  },
  {
    key: 'lists',
    label: 'القوائم',
    icon: <UnorderedListOutlined />,
    items: [
      {
        key: 'lists-sales',
        label: 'المبيعات',
        icon: <GoldOutlined />,
                items: [
          { key: '/sales-closings', label: 'قائمة تسكير مبيعات', icon: <DollarOutlined />, permission: 'sales_closing.view' },

          { key: '/sales-gold',    label: 'قائمة مبيعات ذهب',    icon: <DollarOutlined />, permission: 'sales_net.view' },
          { key: '/sales-jewelry', label: 'قائمة مبيعات مصاغ',   icon: <DollarOutlined />, permission: 'sales_jewelry.view' },
          { key: '/sales-net',     label: 'قائمة مبيعات صافي',   icon: <DollarOutlined />, permission: 'sales_net.view' },
          { key: '/sales-wages',   label: 'قائمة مبيعات أجور',   icon: <DollarOutlined />, permission: 'sales_wages.view' },

          { key: '/sales-return-gold',    label: 'قائمة مرتجع ذهب',    icon: <RollbackOutlined />, permission: 'sales_return_net.view' },
          { key: '/sales-return-jewelry', label: 'قائمة مرتجع مصاغ',   icon: <RollbackOutlined />, permission: 'sales_return_jewelry.view' },
          { key: '/sales-return-net',     label: 'قائمة مرتجع صافي',   icon: <RollbackOutlined />, permission: 'sales_return_net.view' },
          { key: '/sales-return-wages',   label: 'قائمة مرتجع أجور',   icon: <RollbackOutlined />, permission: 'sales_return_wages.view' },
       ],
      },
      {
        key: 'lists-purchases',
        label: 'المشتريات',
        icon: <ShoppingCartOutlined />,
        items: [
          { key: '/purchase-closings', label: 'قائمة تسكير مشتريات', icon: <ShoppingCartOutlined />, permission: 'purchase_closing.view' },

          { key: '/purchase-jewelry', label: 'قائمة مشتريات مصاغ', icon: <ShoppingCartOutlined />, permission: 'purchase_jewelry.view' },
          { key: '/purchase-net', label: 'قائمة مشتريات صافي', icon: <ShoppingCartOutlined />, permission: 'purchase_net.view' },
          { key: '/purchase-wages', label: 'قائمة مشتريات أجور', icon: <ShoppingCartOutlined />, permission: 'purchase_wages.view' },
          { key: '/purchase-return-jewelry', label: 'قائمة مرتجع مصاغ', icon: <RollbackOutlined />, permission: 'purchase_return_jewelry.view' },
          { key: '/purchase-return-net', label: 'قائمة مرتجع صافي', icon: <RollbackOutlined />, permission: 'purchase_return_net.view' },
          { key: '/purchase-return-wages', label: 'قائمة مرتجع أجور', icon: <RollbackOutlined />, permission: 'purchase_return_wages.view' },
          { key: '/purchase-return-closing', label: 'قائمة مرتجع تسكير', icon: <RollbackOutlined />, permission: 'purchase_return_closing.view' },
        ],
      },
      { key: '/items', label: 'قائمة الأصناف', icon: <AppstoreOutlined />, permission: 'items.view' },
      { key: '/receipts', label: 'قائمة سندات القبض', icon: <WalletOutlined />, permission: 'receipt_vouchers.view' },
      { key: '/payments', label: 'قائمة سندات الصرف', icon: <WalletOutlined />, permission: 'payment_vouchers.view' },
      { key: '/journal-entries', label: 'قائمة القيود', icon: <CalculatorOutlined />, permission: 'journal.view' },
    ],
  },
  {
    key: 'reports',
    label: 'التقارير',
    icon: <BarChartOutlined />,
    items: [
      { key: '/reports/statement', label: 'كشف حساب', icon: <FileTextOutlined />, permission: 'reports.contacts' },
      { key: '/reports/gold-center', label: 'متابعة تسكيرات الذهب', icon: <GoldOutlined />, permission: 'reports.accounts' },
      { key: '/reports/financial-movements', label: 'مركز الحركة المالية', icon: <GoldOutlined />, permission: 'reports.accounts' },
      { key: '/reports/account-balances', label: 'أرصدة الحسابات', icon: <CalculatorOutlined />, permission: 'reports.accounts' },
      { key: '/reports/balance', label: 'الميزانية', icon: <BarChartOutlined />, permission: 'reports.accounts' },
      { key: '/reports/profit-loss', label: 'الأرباح والخسائر', icon: <BarChartOutlined />, permission: 'reports.accounts' },
    ],
  },
  {
    key: 'settings',
    label: 'الإعدادات',
    icon: <SettingOutlined />,
    items: [
      { key: '/settings', label: 'الإعدادات', icon: <SettingOutlined />, permission: 'settings.manage' },
      { key: '/company-info', label: 'بيانات الشركة', icon: <BankOutlined />, permission: 'company_info.manage' },
      { key: '/company-account-mappings', label: 'الحسابات الوسيطة', icon: <BookOutlined />, permission: 'accounts.view' },
      { key: '/audit-logs', label: 'سجل التدقيق', icon: <FileTextOutlined />, permission: null },
    ],
  },
]