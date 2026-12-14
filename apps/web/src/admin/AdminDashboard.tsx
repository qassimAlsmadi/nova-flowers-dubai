import { useEffect, useState } from 'react'
import { AdminLoading, AdminLogin, AdminOffline } from './components/AuthScreens'
import { Icon } from './components/Icon'
import { navigation, sectionTitles } from './constants'
import type { ViewKey } from './constants'
import { apiRequest } from './lib/api'
import { AccountingView } from './views/AccountingView'
import { CustomersView } from './views/CustomersView'
import { DataToolsView } from './views/DataToolsView'
import { DeliveryView } from './views/DeliveryView'
import { InventoryView } from './views/InventoryView'
import { OrdersView } from './views/OrdersView'
import { OverviewView } from './views/OverviewView'
import { ProductsView } from './views/ProductsView'
import { ReportsView } from './views/ReportsView'
import { SettingsView } from './views/SettingsView'
import './admin.css'

type AuthState = 'loading' | 'signed_out' | 'signed_in' | 'offline'

interface AuthenticatedDashboardProps {
  csrfToken: string
  adminEmail: string
  onLogout: () => void
}

function AuthenticatedDashboard({ csrfToken, adminEmail, onLogout }: AuthenticatedDashboardProps) {
  const [activeView, setActiveView] = useState<ViewKey>('overview')
  const [refreshKey, setRefreshKey] = useState(0)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const currentTitle = sectionTitles[activeView]

  const navigate = (view: ViewKey) => {
    setActiveView(view)
    setMobileNavOpen(false)
  }
  const refresh = () => setRefreshKey((key) => key + 1)

  const viewProps = { csrfToken, refreshKey, onMutated: refresh }

  function renderView() {
    switch (activeView) {
      case 'orders':
        return (
          <OrdersView
            key={`orders:${appliedSearch}`}
            {...viewProps}
            initialSearch={appliedSearch}
          />
        )
      case 'products':
        return <ProductsView {...viewProps} />
      case 'inventory':
        return <InventoryView {...viewProps} />
      case 'customers':
        return <CustomersView {...viewProps} />
      case 'delivery':
        return <DeliveryView {...viewProps} />
      case 'accounting':
        return <AccountingView {...viewProps} onNavigate={navigate} />
      case 'reports':
        return <ReportsView refreshKey={refreshKey} />
      case 'data':
        return <DataToolsView {...viewProps} />
      case 'settings':
        return <SettingsView {...viewProps} />
      default:
        return <OverviewView onNavigate={navigate} refreshKey={refreshKey} />
    }
  }

  return (
    <div className="admin-shell" dir="rtl">
      <aside className={`admin-sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
        <a className="admin-brand" href="/" aria-label="العودة إلى متجر نوفا">
          <span className="admin-brand-mark">ن</span>
          <span><strong>زهور نوفا</strong><small>لوحة إدارة المتجر</small></span>
        </a>
        <div className="sidebar-label">القائمة الرئيسية</div>
        <nav className="admin-nav" aria-label="قائمة لوحة الإدارة">
          {navigation.map((item) => (
            <button
              type="button"
              key={item.key}
              className={activeView === item.key ? 'active' : ''}
              aria-label={item.label}
              title={item.label}
              onClick={() => navigate(item.key)}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-help">
          <span className="help-mark">✿</span>
          <strong>مساعدة وإعدادات</strong>
          <p>إدارة الطلبات والمخزون وبيانات العملاء.</p>
          <button type="button" onClick={() => navigate('settings')}>
            إعدادات النظام <Icon name="arrow" size={14} />
          </button>
        </div>
        <button
          className="admin-profile"
          type="button"
          onClick={() => void apiRequest('/api/v1/admin/logout', { method: 'POST' }, csrfToken)
            .then(onLogout)
            .catch((error: unknown) => {
              setLogoutError(error instanceof Error ? error.message : 'تعذر تسجيل الخروج.')
            })}
        >
          <span className="profile-avatar">{adminEmail.charAt(0).toLocaleUpperCase()}</span>
          <span><strong>{adminEmail}</strong><small>مدير النظام · خروج</small></span>
          <Icon name="chevron" size={16} />
        </button>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label="فتح القائمة"
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            ☰
          </button>
          <div className="admin-breadcrumb">
            <span>زهور نوفا</span>
            <Icon name="chevron" size={14} />
            <strong>{currentTitle.title}</strong>
          </div>
          <div className="topbar-actions">
            <label className="admin-search">
              <Icon name="search" size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && search.trim()) {
                    setAppliedSearch(search.trim())
                    setActiveView('orders')
                    setMobileNavOpen(false)
                  }
                }}
                placeholder="ابحث في الطلبات ثم اضغط Enter"
              />
            </label>
            <div className="notification-wrap">
              <button
                className="notification-button"
                type="button"
                aria-label="الإشعارات"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                <Icon name="bell" size={19} />
                <i />
              </button>
              {notificationsOpen && (
                <div className="notification-popover">
                  <strong>الإشعارات</strong>
                  <p><Icon name="warning" size={16} /> التنبيهات الفعلية تظهر في لوحة المخزون والطلبات.</p>
                  <p><Icon name="orders" size={16} /> البريد والرسائل النصية غير مفعّلة.</p>
                  <small>فعّل قناة الإشعار بعد اختيار المزود.</small>
                </div>
              )}
            </div>
            <a className="store-preview-link" href="/">
              <span>معاينة المتجر</span>
              <Icon name="arrow" size={15} />
            </a>
          </div>
        </header>

        <main className="admin-content">
          <div className="admin-page-heading">
            <div>
              <p className="admin-eyebrow">{currentTitle.description}</p>
              <h1>{currentTitle.title}</h1>
            </div>
            <span className="demo-pill"><i /> متصل بقاعدة البيانات</span>
          </div>
          {logoutError && <p className="form-feedback error" role="alert">{logoutError}</p>}
          {renderView()}
          <footer className="admin-footer">
            <span>زهور نوفا · لوحة الإدارة</span>
            <span>الدفع والمحاسبة والتوصيل تعرض غير متصل حتى إعداد مزوديها.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

function AdminDashboard() {
  const [authState, setAuthState] = useState<AuthState>('loading')
  const [csrfToken, setCsrfToken] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<{ email: string; csrfToken: string }>('/api/v1/admin/session')
      .then((session) => {
        if (!active) return
        setAdminEmail(session.email)
        setCsrfToken(session.csrfToken)
        setAuthState('signed_in')
      })
      .catch((error: unknown) => {
        if (!active) return
        const message = error instanceof Error ? error.message : ''
        if (message.includes('سجّل الدخول')) {
          setAuthState('signed_out')
          return
        }
        setAuthError(message || 'تعذر الاتصال بخادم الإدارة.')
        setAuthState('offline')
      })
    return () => { active = false }
  }, [])

  if (authState === 'loading') return <AdminLoading />
  if (authState === 'offline') return <AdminOffline message={authError} />
  if (authState === 'signed_out') {
    return (
      <AdminLogin
        onSignedIn={(email, token) => {
          setAdminEmail(email)
          setCsrfToken(token)
          setAuthState('signed_in')
        }}
      />
    )
  }

  return (
    <AuthenticatedDashboard
      csrfToken={csrfToken}
      adminEmail={adminEmail}
      onLogout={() => {
        setAuthState('signed_out')
        setCsrfToken('')
      }}
    />
  )
}

export default AdminDashboard
