import { Logo } from './Logo'
import { useAuth } from '../auth/AuthProvider'
import type { AuthMode } from '../auth/AuthModal'

const NAV = [
  { label: 'Map', href: '/' },
  { label: 'Lakes', href: '/lakes' },
  { label: 'Reports', href: '/reports' },
  { label: 'About', href: '/docs' },
] as const

const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'

export function TopBar({ onAuth }: { onAuth: (mode: AuthMode) => void }) {
  const { user, role, displayName, signOut, loading } = useAuth()
  const name = displayName ?? user?.email?.split('@')[0] ?? ''

  return (
    <header className="vt-topbar glass relative z-30 mx-3 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] px-4 py-2.5 sm:mx-4 md:flex-nowrap">
      <a href="/" className="flex min-w-0 items-center gap-3" aria-label="LakeWatch Bengaluru home">
        <Logo />
        <div className="min-w-0 leading-tight">
          <div className="font-display text-[17px] font-bold tracking-tight text-white">
            LakeWatch <span className="text-accent">Bengaluru</span>
          </div>
          <div className="hidden truncate text-xs text-teal-100/70 sm:block">Bengaluru&apos;s Lakes, From Space</div>
        </div>
      </a>

      {/* On phones the menu drops to its own row under the logo */}
      <nav aria-label="Main" className="order-last w-full md:order-none md:mx-auto md:w-auto">
        <ul className="flex items-center justify-center gap-1 rounded-full border border-teal-300/15 bg-ink-950/60 p-1">
          {NAV.map(({ label, href }) => {
            const active = href === currentPath
            return (
              <li key={label} className="flex-1 md:flex-none">
                <a
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    'relative block rounded-full px-5 py-1.5 text-center text-sm font-medium transition-colors ' +
                    (active ? 'text-ink-950' : 'text-teal-50/70 hover:text-white')
                  }
                >
                  {/* The highlight is its own element so it can glide to the new tab between pages. */}
                  {active && <span className="vt-nav-pill absolute inset-0 rounded-full bg-accent-strong" aria-hidden="true" />}
                  <span className="relative">{label}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="ml-auto flex items-center gap-2 md:ml-0">
        {loading ? (
          <span className="h-8 w-32 animate-pulse rounded-full bg-teal-100/10" aria-hidden="true" />
        ) : user ? (
          <>
            {role === 'admin' && (
              <a href="/admin" className="rounded-full border border-amber-300/40 px-3 py-1.5 text-sm font-medium text-amber-100 hover:bg-amber-400/10">
                Admin
              </a>
            )}
            <span className="hidden max-w-[140px] truncate text-sm text-teal-50/80 sm:inline" title={user.email}>
              Hi, {name}
            </span>
            <button
              type="button"
              onClick={signOut}
              className="rounded-full border border-teal-300/40 px-3 py-1.5 text-sm font-medium whitespace-nowrap text-teal-50 hover:bg-white/5 sm:px-4"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onAuth('login')}
              className="rounded-full border border-teal-300/40 px-3 py-1.5 text-sm font-medium whitespace-nowrap text-teal-50 hover:bg-white/5 sm:px-4"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onAuth('signup')}
              className="rounded-full bg-good px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-ink-950 hover:brightness-110 sm:px-4"
            >
              Sign Up
            </button>
          </>
        )}
      </div>
    </header>
  )
}
