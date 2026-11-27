import { createClient } from '@supabase/supabase-js'

// These two values come from your Supabase project (Project Settings > API).
// They are safe to ship in the browser: the database rules (RLS) protect the data.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null when the app runs without Supabase (it then uses the local sample data and hides login). */
export const supabase = url && anonKey ? createClient(url, anonKey) : null

export const REPORT_BUCKET = 'report-photos'
