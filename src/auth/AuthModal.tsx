import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Modal, inputClass, primaryButton } from '../components/Modal'

export type AuthMode = 'login' | 'signup'

/** Google login only shows once it is switched on in Supabase (set VITE_ENABLE_GOOGLE_LOGIN=true). */
const GOOGLE_ENABLED = import.meta.env.VITE_ENABLE_GOOGLE_LOGIN === 'true'

interface Props {
  mode: AuthMode
  reason?: string
  onClose: () => void
  onModeChange: (m: AuthMode) => void
}

/** Turns Supabase error messages into plain language. */
function friendly(message: string) {
  if (/invalid login credentials/i.test(message)) return 'That email and password do not match. Please try again.'
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first. Check your inbox for our link.'
  if (/already registered/i.test(message)) return 'This email already has an account. Try logging in instead.'
  if (/provider is not enabled/i.test(message)) return 'Google login is not switched on yet. Please use email for now.'
  if (/password/i.test(message) && /least/i.test(message)) return 'Please use a password with at least 6 characters.'
  if (/rate limit/i.test(message)) return 'Too many tries. Please wait a minute and try again.'
  return message
}

export function AuthModal({ mode, reason, onClose, onModeChange }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const isSignup = mode === 'signup'

  const sb = supabase
  if (!sb) {
    return (
      <Modal title="Login is not connected yet" onClose={onClose}>
        <p className="text-sm text-teal-50/80">
          This copy of LakeWatch is running without its database, so accounts are switched off. Add the Supabase
          settings to <code>.env.local</code> (see the README) and restart the app.
        </p>
      </Modal>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    const redirect = window.location.origin + window.location.pathname
    const { data, error } = isSignup
      ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
      : await sb.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) return setError(friendly(error.message))
    if (isSignup && !data.session) {
      setInfo('Almost done! We sent a confirmation link to your email. Click it, then come back and log in.')
      return
    }
    onClose()
  }

  const google = async () => {
    setError(null)
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    })
    if (error) setError(friendly(error.message))
  }

  return (
    <Modal title={isSignup ? 'Create your account' : 'Welcome back'} onClose={onClose}>
      {reason && <p className="mb-4 rounded-xl bg-teal-400/10 px-3 py-2 text-sm text-teal-50">{reason}</p>}

      {GOOGLE_ENABLED && (
      <>
      <button
        type="button"
        onClick={google}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200/25 bg-white py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-100"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continue with Google
      </button>

      <div className="my-4 flex items-center gap-3 text-xs text-teal-50/50">
        <span className="h-px flex-1 bg-teal-100/15" /> or use email <span className="h-px flex-1 bg-teal-100/15" />
      </div>
      </>
      )}

      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs text-teal-50/70">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-teal-50/70">Password {isSignup && '(at least 6 characters)'}</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-green-500/15 px-3 py-2 text-sm text-green-100">{info}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Please wait…' : isSignup ? 'Sign Up' : 'Login'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-teal-50/70">
        {isSignup ? 'Already have an account? ' : 'New to LakeWatch? '}
        <button type="button" onClick={() => onModeChange(isSignup ? 'login' : 'signup')} className="font-semibold text-accent hover:underline">
          {isSignup ? 'Login' : 'Create an account'}
        </button>
      </p>
    </Modal>
  )
}
