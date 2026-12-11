import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Logo } from '../components/Logo'
import { useAuth } from '../auth/AuthProvider'
import { AuthModal, type AuthMode } from '../auth/AuthModal'
import { ModerationQueue } from './ModerationQueue'
import { LakeEditor } from './LakeEditor'
import { SatelliteRefresh } from './SatelliteRefresh'
import { AuditLog } from './AuditLog'

const TABS = [
  { id: 'moderation', label: 'Moderation queue' },
  { id: 'lakes', label: 'Lakes' },
  { id: 'satellite', label: 'Satellite data' },
  { id: 'audit', label: 'Audit log' },
] as const
type TabId = (typeof TABS)[number]['id']

function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth()
  return (
    <div className="min-h-full bg-ink-950 pb-10">
      <header className="glass mx-3 mt-3 flex items-center gap-3 rounded-[20px] px-4 py-2.5 sm:mx-4">
        <Logo />
        <div className="leading-tight">
          <div className="font-display text-[17px] font-bold text-white">
            LakeWatch <span className="text-amber-300">Admin</span>
          </div>
          <a href="/" className="text-xs text-teal-100/70 hover:text-white">
            ← Back to the map
          </a>
        </div>
        {user && (
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-teal-50/70 sm:inline">{user.email}</span>
            <button type="button" onClick={signOut} className="rounded-full border border-teal-300/40 px-4 py-1.5 text-sm text-teal-50 hover:bg-white/5">
              Logout
            </button>
          </div>
        )}
      </header>
      <main className="mx-auto mt-6 max-w-5xl px-4">{children}</main>
    </div>
  )
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass mx-auto max-w-lg rounded-[20px] p-6 text-center">
      <h1 className="font-display text-xl font-bold text-white">{title}</h1>
      <div className="mt-2 text-sm leading-relaxed text-teal-50/75">{children}</div>
    </div>
  )
}

export default function AdminPage() {
  const { enabled, loading, user, role } = useAuth()
  const [tab, setTab] = useState<TabId>('moderation')
  const [auth, setAuth] = useState<AuthMode | null>(null)

  if (!enabled)
    return (
      <Shell>
        <Message title="Database not connected">
          Add your Supabase settings to <code>.env.local</code> and restart the app to use the admin page.
        </Message>
      </Shell>
    )

  if (loading || (user && role === null))
    return (
      <Shell>
        <div className="mx-auto h-40 max-w-lg animate-pulse rounded-[20px] bg-teal-100/5" />
      </Shell>
    )

  if (!user)
    return (
      <Shell>
        <Message title="Admin login">
          <p>Log in with an admin account to moderate reports and manage lakes.</p>
          <button type="button" onClick={() => setAuth('login')} className="mt-4 rounded-xl bg-good px-6 py-2.5 font-semibold text-ink-950 hover:brightness-110">
            Login
          </button>
        </Message>
        <AnimatePresence>{auth && <AuthModal mode={auth} onModeChange={setAuth} onClose={() => setAuth(null)} />}</AnimatePresence>
      </Shell>
    )

  if (role !== 'admin')
    return (
      <Shell>
        <Message title="This account is not an admin">
          <p>
            You are logged in as <strong>{user.email}</strong>, which is a normal account. An existing admin (or the
            project owner, in the Supabase SQL Editor) can make it an admin.
          </p>
        </Message>
      </Shell>
    )

  return (
    <Shell>
      <div role="tablist" aria-label="Admin sections" className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={
              'rounded-full px-4 py-2 text-sm font-medium ' +
              (tab === t.id ? 'bg-accent-strong text-ink-950' : 'border border-teal-300/20 text-teal-50/80 hover:text-white')
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'moderation' && <ModerationQueue />}
        {tab === 'lakes' && <LakeEditor />}
        {tab === 'satellite' && <SatelliteRefresh />}
        {tab === 'audit' && <AuditLog />}
      </div>
    </Shell>
  )
}
