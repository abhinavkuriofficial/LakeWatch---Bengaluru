import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface AuthState {
  enabled: boolean
  loading: boolean
  session: Session | null
  user: User | null
  role: 'user' | 'admin' | null
  displayName: string | null
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!!supabase)
  const [role, setRole] = useState<'user' | 'admin' | null>(null)
  const [displayName, setDisplayName] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Load the role (user / admin) whenever the signed-in person changes.
  const userId = session?.user.id
  useEffect(() => {
    if (!supabase || !userId) {
      setRole(null)
      setDisplayName(null)
      return
    }
    let cancelled = false
    supabase
      .from('profiles')
      .select('role, display_name')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        setRole((data?.role as 'user' | 'admin' | undefined) ?? 'user')
        setDisplayName(data?.display_name ?? null)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const value: AuthState = {
    enabled: !!supabase,
    loading,
    session,
    user: session?.user ?? null,
    role,
    displayName,
    signOut: async () => {
      await supabase?.auth.signOut()
    },
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
