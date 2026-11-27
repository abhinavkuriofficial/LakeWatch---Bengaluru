import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import App from './App'
import { AuthProvider } from './auth/AuthProvider'

// The admin page is only downloaded when someone opens /admin.
const AdminPage = lazy(() => import('./admin/AdminPage'))
const isAdminRoute = window.location.pathname.replace(/\/+$/, '') === '/admin'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      {isAdminRoute ? (
        <Suspense fallback={null}>
          <AdminPage />
        </Suspense>
      ) : (
        <App />
      )}
    </AuthProvider>
  </StrictMode>,
)
