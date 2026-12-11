import { StrictMode, Suspense, lazy, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { AuthProvider } from './auth/AuthProvider'

// The admin page is only downloaded when someone opens /admin.
const AdminPage = lazy(() => import('./admin/AdminPage'))
const DocsPage = lazy(() => import('./docs/DocsPage'))
const LakesPage = lazy(() => import('./lakes/LakesPage'))
const UnsubscribePage = lazy(() => import('./alerts/UnsubscribePage'))
const ReportsPage = lazy(() => import('./reports/ReportsPage'))
const route = window.location.pathname.replace(/\/+$/, '')
const PAGES: Record<string, ReactNode> = { '/admin': <AdminPage />, '/docs': <DocsPage />, '/lakes': <LakesPage />, '/reports': <ReportsPage />, '/unsubscribe': <UnsubscribePage /> }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": all Framer Motion animations calm down when the device asks for less motion */}
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <Suspense fallback={null}>{PAGES[route] ?? <App />}</Suspense>
      </AuthProvider>
    </MotionConfig>
  </StrictMode>,
)
