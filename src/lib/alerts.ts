import { supabase } from './supabase'
import type { Lang } from './lang'
import type { Safety } from './safety'

export type SignupResult = 'ok' | 'already' | 'invalid' | 'off' | 'failed'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/**
 * Saves an "alert me" sign-up (no login needed). The database lets anyone add a row but nobody
 * except admins read them back (see supabase/alerts.sql), so emails stay private.
 * Sending the actual emails is stage 2.
 */
export async function signUpForAlerts(opts: { lakeId: string; email: string; lang: Lang; status: Safety }): Promise<SignupResult> {
  const email = opts.email.trim().toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 254) return 'invalid'
  if (!supabase) return 'off'
  const { error } = await supabase.from('lake_alert_signups').insert({
    lake_id: opts.lakeId,
    email,
    lang: opts.lang,
    status_at_signup: opts.status,
  })
  if (!error) return 'ok'
  if (error.code === '23505') return 'already' // same email already signed up for this lake
  console.warn('Alert sign-up failed:', error.message)
  return 'failed'
}
