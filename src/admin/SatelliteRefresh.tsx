import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface RequestRow {
  id: number
  status: 'queued' | 'running' | 'done' | 'failed'
  created_at: string
}

const STATUS_STYLE: Record<RequestRow['status'], string> = {
  queued: 'text-amber-200',
  running: 'text-sky-200',
  done: 'text-green-300',
  failed: 'text-red-300',
}

export function SatelliteRefresh() {
  const [rows, setRows] = useState<RequestRow[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase.from('refresh_requests').select('id, status, created_at').order('created_at', { ascending: false }).limit(10)
    if (error) return setError(error.message)
    setRows(data as RequestRow[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const request = async () => {
    if (!supabase) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('refresh_requests').insert({})
    setBusy(false)
    if (error) return setError(error.message)
    load()
  }

  const queued = rows?.some((r) => r.status === 'queued' || r.status === 'running')

  return (
    <section className="glass rounded-[20px] p-6">
      <h2 className="font-display text-lg font-bold text-white">Refresh satellite data</h2>
      <p className="mt-1 max-w-2xl text-sm text-teal-50/75">
        This adds a request to the queue. The Earth Engine pipeline (built in a later stage) checks the queue, recomputes
        water area, greenness and water quality for every lake, and loads the new numbers here.
      </p>
      <button
        type="button"
        onClick={request}
        disabled={busy || queued}
        className="mt-4 rounded-xl bg-good px-5 py-2.5 font-semibold text-ink-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Requesting…' : queued ? 'A refresh is already waiting' : 'Refresh satellite data'}
      </button>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}

      <h3 className="mt-6 text-sm font-semibold text-teal-50/80">Recent requests</h3>
      {rows === null ? (
        <div className="mt-2 h-20 animate-pulse rounded-xl bg-teal-100/5" />
      ) : rows.length === 0 ? (
        <p className="mt-2 text-sm text-teal-50/55">No requests yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-teal-100/10 text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex justify-between py-2">
              <span className="text-teal-50/75">{new Date(r.created_at).toLocaleString('en-IN')}</span>
              <span className={'font-semibold capitalize ' + STATUS_STYLE[r.status]}>{r.status}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
