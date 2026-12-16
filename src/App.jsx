import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ROUTES } from './config/routes'
import AppLayout from './layout/AppLayout'

function Protected() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return null
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <AppLayout />
}

function PublicWithLayout() {
  return <AppLayout />
}

export default function App() {
  const barePublic = ROUTES.filter((r) => r.public && !r.withLayout)
  const publicWithLayout = ROUTES.filter((r) => r.public && r.withLayout)
  const privateRoutes = ROUTES.filter((r) => !r.public)

  // ===== منع الاقتراحات في حقول Select =====
  useEffect(() => {
    const disableBrowserSuggestions = (e) => {
      if (e.target.matches?.('.ant-select-selection-search-input')) {
        e.target.setAttribute('autocomplete', 'new-password')
      }
    }

    document.addEventListener('focus', disableBrowserSuggestions, true)

    return () => {
      document.removeEventListener('focus', disableBrowserSuggestions, true)
    }
  }, [])

  // ===== إبقاء الأرقام كما يكتبها المستخدم في InputNumber بدون منع الخانات بعد فواصل الآلاف =====
  useEffect(() => {
    const isNumericField = (el) => el?.matches?.('.ant-input-number-input')

    const cleanRawNumberText = (raw) => {
      if (raw == null) return ''
      const str = String(raw).replace(/,/g, '').trim()
      if (!str || str === '-') return str
      const num = Number(str)
      if (!Number.isFinite(num)) return str
      return String(num)
    }

    const sanitizeNumeric = (val) => {
      let s = String(val ?? '').replace(/,/g, '').replace(/[^0-9.\-]/g, '')
      const hasLeadingMinus = s.startsWith('-')
      s = s.replace(/-/g, '')
      const dot = s.indexOf('.')
      if (dot !== -1) {
        s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '')
      }
      return (hasLeadingMinus ? '-' : '') + s
    }

    const formatOnBlur = (el) => {
      if (!isNumericField(el)) return
      const cleaned = cleanRawNumberText(el.value)
      if (cleaned !== '' && el.value !== cleaned) {
        el.value = cleaned
        el.dispatchEvent(new Event('input', { bubbles: true }))
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }

    const handleBeforeInput = (e) => {
      const t = e.target
      if (!isNumericField(t)) return
      if (e.data == null) return
      const start = t.selectionStart ?? 0
      const end = t.selectionEnd ?? 0
      const rawValue = String(t.value ?? '').replace(/,/g, '')
      const rawResult = rawValue.slice(0, start) + String(e.data).replace(/,/g, '') + rawValue.slice(end)
      if (!/^-?\d*\.?\d*$/.test(rawResult)) {
        e.preventDefault()
      }
    }

    const handleInput = (e) => {
      const t = e.target
      if (!isNumericField(t)) return
      const noComma = String(t.value ?? '').replace(/,/g, '')
      if (/^-?\d*\.?\d*$/.test(noComma)) return
      t.value = sanitizeNumeric(noComma)
      t.dispatchEvent(new Event('input', { bubbles: true }))
    }

    const handleFocus = (e) => {
      const el = e.target
      if (!isNumericField(el)) return
      setTimeout(() => {
        try { el.select() } catch {}
      }, 0)
    }

    const handleBlur = (e) => {
      const el = e.target
      if (!isNumericField(el)) return
      setTimeout(() => formatOnBlur(el), 0)
    }

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue
          const inputs = node.matches?.('.ant-input-number-input')
            ? [node]
            : Array.from(node.querySelectorAll?.('.ant-input-number-input') || [])
          inputs.forEach((inp) => {
            if (document.activeElement !== inp) {
              formatOnBlur(inp)
            }
          })
        }
      }
    })

    observer.observe(document.body, { childList: true, subtree: true })

    document.addEventListener('beforeinput', handleBeforeInput, true)
    document.addEventListener('input', handleInput, true)
    document.addEventListener('focusin', handleFocus, true)
    document.addEventListener('focusout', handleBlur, true)

    return () => {
      observer.disconnect()
      document.removeEventListener('beforeinput', handleBeforeInput, true)
      document.removeEventListener('input', handleInput, true)
      document.removeEventListener('focusin', handleFocus, true)
      document.removeEventListener('focusout', handleBlur, true)
    }
  }, [])

  useEffect(() => {
    const handleSelectOptionClick = (e) => {
      const option = e.target.closest?.('.ant-select-item-option')
      if (!option) return

      setTimeout(() => {
        const active = document.activeElement
        if (active && active.matches?.('.ant-select-selection-search-input')) {
          active.blur()
        }
      }, 50)
    }

    document.addEventListener('click', handleSelectOptionClick)
    return () => document.removeEventListener('click', handleSelectOptionClick)
  }, [])

  // ===== سحب الصفحة تلقائياً فوق الكيبورد عند التركيز على أي حقل =====
  useEffect(() => {
    const isEditableField = (el) => {
      if (!el || el.nodeType !== 1) return false
      if (el.matches?.('input, textarea, [contenteditable="true"]')) return true
      return Boolean(el.closest?.('.ant-input-number, .ant-select, .ant-picker'))
    }

    const scrollFieldIntoView = (e) => {
      const target = e.target
      if (!isEditableField(target)) return

      const container =
        target.closest?.('.ant-form-item') ||
        target.closest?.('.ant-input-number') ||
        target.closest?.('.ant-select') ||
        target

      const runScroll = () => {
        if (!container || !document.body.contains(container)) return
        const rect = container.getBoundingClientRect()
        const visualHeight = window.visualViewport?.height || window.innerHeight
        const safeBottom = visualHeight * 0.45

        if (rect.bottom > safeBottom) {
          const delta = rect.bottom - safeBottom + 24
          window.scrollBy({ top: delta, behavior: 'smooth' })
        }
      }

      setTimeout(runScroll, 250)
      setTimeout(runScroll, 500)
    }

    document.addEventListener('focusin', scrollFieldIntoView, true)
    return () => {
      document.removeEventListener('focusin', scrollFieldIntoView, true)
    }
  }, [])

  return (
    <AuthProvider>
      <Routes>
        {barePublic.map((r) => (
          <Route key={r.key} path={r.path} element={<r.component />} />
        ))}

        <Route element={<PublicWithLayout />}>
          {publicWithLayout.map((r) => (
            <Route key={r.key} path={r.path} element={<r.component />} />
          ))}
        </Route>

        <Route element={<Protected />}>
          {privateRoutes.map((r) => (
            <Route key={r.key} path={r.path} element={<r.component />} />
          ))}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}