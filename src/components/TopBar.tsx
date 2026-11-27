import { Logo } from './Logo'
import { useAuth } from '../auth/AuthProvider'
import type { AuthMode } from '../auth/AuthModal'

const NAV = ['Map', 'Lakes', 'About'] as const

export function TopBar({ onAuth }: { onAuth: (mode: AuthMode) => void }) {
  const { user, role, displayName, signOut, loading } = useAuth()
  const name = displayName ?? user?.email?.split('@')[0] ?? ''

  return (
    <header className="glass relative z-30 mx-3 mt-3 flex items-center gap-4 rounded-[20px] px-4 py-2.5 sm:mx-4">
      <a href="/" className="flex min-w-0 items-center gap-3" aria-label="LakeWatch Bengaluru home">
        <Logo />
        <div className="min-w-0 leading-tight">
          <div className="font-display text-[17px] font-bold tracking-tight text-white">
            LakeWatch <span className="text-accent">Bengaluru</span>
          </div>
          <div className="hidden truncate text-xs text-teal-100/70 sm:block">Bengaluru&apos;s Lakes, From Space</div>
        </div>
      </a>

      <nav aria-label="Main" className="mx-auto hidden md:block">
        <ul className="flex items-center gap-1 rounded-full border border-teal-300/15 bg-ink-950/60 p-1">
          {NAV.map((item) => {
            const active = item === 'Map'
            if (item === 'About')
              return (
                <li key={item}>
                  <a href="/docs" className="block rounded-full px-5 py-1.5 text-sm font-medium text-teal-50/70 transition-colors hover:text-white">
                    About
                  </a>
                </li>
              )
            return (
              <li key={item}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  disabled={!active}
                  title={active ? undefined : 'Coming in a later stage'}
                  className={
                    'rounded-full px-5 py-1.5 text-sm font-medium transition-colors ' +
                    (active ? 'bg-accent-strong text-ink-950' : 'text-teal-50/70 hover:text-white disabled:cursor-not-allowed')
                  }
                >
                  {item}
                </button>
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
