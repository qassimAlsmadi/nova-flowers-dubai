import AdminDashboard from './admin/AdminDashboard'
import { StorefrontApp } from './storefront/StorefrontApp'

function isAdminPath(pathname: string) {
  const normalized = pathname.replace(/^\/nova-flowers-dubai(?=\/|$)/, '')
  return normalized === '/admin' || normalized.startsWith('/admin/')
}

function App() {
  if (isAdminPath(window.location.pathname)) return <AdminDashboard />
  return <StorefrontApp />
}

export default App
