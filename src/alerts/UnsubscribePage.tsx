import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type State = 'working' | 'done' | 'missing' | 'error'

/** Opened from the link at the bottom of an alert email: /unsubscribe?token=... */
export default function UnsubscribePage() {
  const [state, setState] = useState<State>('working')

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token') ?? ''
    if (!supabase || !/^[0-9a-f-]{36}$/i.test(token)) {
      setState('missing')
      return
    }
    supabase
      .rpc('unsubscribe_alerts', { token })
      .then(({ data, error }) => setState(error ? 'error' : data ? 'done' : 'missing'))
  }, [])

  const text: Record<State, [string, string]> = {
    working: ['One moment…', ''],
    done: ['You are unsubscribed', 'You will not get alert emails for this lake any more. आपको अब इस झील के अलर्ट ईमेल नहीं आएँगे।'],
    missing: ['Link not found', 'This link is old or already used, so there is nothing to stop.'],
    error: ['Something went wrong', 'Please try the link again in a minute.'],
  }

  return (
    <main className="grid min-h-full place-items-center bg-ink-950 p-6">
      <div className="glass max-w-md rounded-[20px] p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-white">{text[state][0]}</h1>
        {text[state][1] && <p className="mt-3 text-sm text-teal-50/75">{text[state][1]}</p>}
        <a href="/" className="mt-6 inline-block rounded-full bg-accent-strong px-5 py-2 text-sm font-semibold text-ink-950">
          Back to LakeWatch
        </a>
      </div>
    </main>
  )
}
