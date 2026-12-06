import { createContext, useContext, useEffect, useState } from 'react'
import api from '../lib/api'

const AuthContext = createContext(null)
const STORAGE_KEY = 'auth_session'

const mapSettingsToSession = (settings) => {
  if (!settings) return {}
  return {
    // الذهب / العيار
    default_karat_name:         settings.default_karat_name || '24',
    default_karat_id:           settings.default_karat_id || null,

    // المخازن
    default_store_id:           settings.default_store_id || null,
    default_pure_store_id:      settings.default_pure_store_id || null,
    default_scrap_store_id:     settings.default_scrap_store_id || null,
    default_worked_store_id:    settings.default_worked_store_id || null,

    // الصنف والتصنيف الافتراضي
    default_item_id:            settings.default_item_id || null,
    default_item_name:          settings.default_item_name || null,
    default_item_type:          settings.default_item_type || null,
    default_gold_type:          settings.default_gold_type || null,
    default_category_id:        settings.default_category_id || null,
    default_category_name:      settings.default_category_name || null,

    // الفروع والعملاء والموردين
    default_branch_id:          settings.default_branch_id || null,
    default_customer_id:        settings.default_customer_id || null,
    default_supplier_id:        settings.default_supplier_id || null,

    // الخزائن والبنوك ومراكز التكلفة
    default_safe_id:            settings.default_safe_id || null,
    default_bank_id:            settings.default_bank_id || null,
    default_cost_center_id:     settings.default_cost_center_id || null,

    // الضرائب وإظهارها
    tax_enabled:                settings.tax_enabled ?? true,
    print_show_tax:             settings.print_show_tax ?? true,
    show_tax_pure_gold:         settings.show_tax_pure_gold ?? true,
    show_tax_worked_gold:       settings.show_tax_worked_gold ?? true,
    show_tax_making_wage:       settings.show_tax_making_wage ?? true,

    // الإشعارات
    notifications_enabled:      settings.notifications_enabled ?? true,
    notification_sound_enabled: settings.notification_sound_enabled ?? true,
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [permissions, setPermissions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed?.token && parsed?.user_id && parsed?.company_id) {
          setSession(parsed)
          setPermissions(parsed.permissions || [])
        } else {
          localStorage.removeItem(STORAGE_KEY)
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    } finally {
      setLoading(false)
    }
  }, [])

  const checkMobile = async (mobile) => {
    const res = await api.post('/auth/check-mobile', { mobile })
    if (!res.data.success) throw new Error(res.data.message || 'الرقم غير مسجل')
    return res.data.data
  }

  const checkCredentials = async (mobile, password) => {
    const res = await api.post('/auth/check', { mobile, password })
    if (!res.data.success) throw new Error(res.data.message || 'بيانات غير صحيحة')
    return res.data.data
  }

  const login = async (mobile, password, branchId, fiscalYearId) => {
    const res = await api.post('/auth/login', {
      mobile,
      password,
      branch_id: branchId,
      fiscal_year_id: fiscalYearId,
    })
    if (!res.data.success) throw new Error(res.data.message || 'فشل تسجيل الدخول')

    const { token, user, permissions: perms, company_info, settings } = res.data.data

    const sessionData = {
      token,
      user_id:        user.id,
      name:           user.name,
      mobile:         user.mobile,
      email:          user.email,
      role:           user.role,
      company_id:     user.company_id,
      company_name:   user.company_name,
      branch_id:      user.branch_id,
      branch_name:    user.branch_name,
      fiscal_year_id: user.fiscal_year_id,
      fiscal_year:    user.fiscal_year,
      permissions:    perms || [],
      company_info:   company_info || null,
      ...mapSettingsToSession(settings),
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionData))
    setSession(sessionData)
    setPermissions(perms || [])
    return sessionData
  }

  const logout = async () => {
    try { await api.post('/auth/logout') } catch {}
    localStorage.removeItem(STORAGE_KEY)
    setSession(null)
    setPermissions([])
  }

  const setBranch = (branchId, branchName) => {
    if (!session) return
    const updated = { ...session, branch_id: branchId, branch_name: branchName }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    setSession(updated)
  }

  const setFiscalYear = (id, name) => {
    if (!session) return
    const updated = { ...session, fiscal_year_id: id, fiscal_year: name }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    setSession(updated)
  }

  const updateSessionSettings = (settings) => {
    if (!session || !settings) return
    const updated = {
      ...session,
      ...mapSettingsToSession(settings),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    setSession(updated)
  }

  const refreshPermissions = async () => {
    try {
      const res = await api.get('/auth/me')
      if (res.data.success) {
        const perms = res.data.data.permissions || []
        const info  = res.data.data.company_info || null
        const settings = res.data.data.settings || null

        const updated = {
          ...session,
          permissions: perms,
          company_info: info,
          ...mapSettingsToSession(settings),
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
        setSession(updated)
        setPermissions(perms)
      }
    } catch {}
  }

  const isAuthenticated = Boolean(session?.token && session?.user_id && session?.company_id)

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session,
        permissions,
        isAuthenticated,
        loading,
        checkMobile,
        checkCredentials,
        login,
        logout,
        setBranch,
        setFiscalYear,
        updateSessionSettings,
        refreshPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)