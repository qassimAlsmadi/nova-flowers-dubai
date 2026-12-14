import AdminDashboard from './admin/AdminDashboard'
import { StorefrontApp } from './storefront/StorefrontApp'

function isAdminPath(pathname: string) {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

function App() {
  if (isAdminPath(window.location.pathname)) return <AdminDashboard />
  return <StorefrontApp />
}

export default App
