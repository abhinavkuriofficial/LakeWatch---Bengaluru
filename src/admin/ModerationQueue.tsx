import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { signedUrls } from '../lib/reports'
import { useAuth } from '../auth/AuthProvider'

type Status = 'pending' | 'approved' | 'rejected'

interface ReportRow {
  id: string
  lake_id: string
  photo_path: string | null
  note: string | null
  status: Status
  created_at: string
  lakes: { name: string } | null
}

interface Sender {
  report_id: string
  email: string | null
  display_name: string | null
  sender_ip: string | null
  sender_device: string | null
}

/** "Chrome on Android" from a browser user-agent string. */
function shortDevice(ua: string | null): string {
  if (!ua) return 'unknown device'
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown system'
  return `${browser} on ${os}`
}

export function ModerationQueue() {
  const { user } = useAuth()
  const [filter, setFilter] = useState<Status>('pending')
  const [rows, setRows] = useState<ReportRow[] | null>(null)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [senders, setSenders] = useState<Record<string, Sender>>({})
  const [sendersMissing, setSendersMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    setRows(null)
    setError(null)
    const { data, error } = await supabase
      .from('reports')
      .select('id, lake_id, photo_path, note, status, created_at, lakes(name)')
      .eq('status', filter)
      .order('created_at', { ascending: filter === 'pending' })
      .limit(50)
    if (error) return setError(error.message)
    const list = (data ?? []) as unknown as ReportRow[]
    setRows(list)
    setUrls(await signedUrls(list.map((r) => r.photo_path).filter((p): p is string => !!p)))
    // Who sent each report (admin-only database function, see supabase/report-senders.sql).
    if (list.length) {
      const res = await supabase.rpc('admin_report_senders', { report_ids: list.map((r) => r.id) })
      if (res.error) setSendersMissing(true)
      else setSenders(Object.fromEntries(((res.data ?? []) as Sender[]).map((x) => [x.report_id, x])))
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  const decide = async (id: string, status: Status) => {
    if (!supabase || !user) return
    setBusyId(id)
    const { error } = await supabase
      .from('reports')
      .update({ status, reviewed_at: new Date().toISOString(), reviewed_by: user.id })
      .eq('id', id)
    setBusyId(null)
    if (error) return setError(error.message)
    setRows((r) => r?.filter((x) => x.id !== id) ?? null)
  }

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        {(['pending', 'approved', 'rejected'] as Status[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            aria-pressed={filter === s}
            className={
              'rounded-full px-3 py-1 text-xs font-semibold capitalize ' +
              (filter === s ? 'bg-teal-400/20 text-white ring-1 ring-teal-300/40' : 'text-teal-50/60 hover:text-white')
            }
          >
            {s}
          </button>
        ))}
        <button type="button" onClick={load} className="ml-auto text-xs text-teal-50/60 hover:text-white">
          Refresh
        </button>
      </div>

      {sendersMissing && (
        <p className="mb-4 rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-100">
          Sender email/IP not available yet: run supabase/report-senders.sql once in the Supabase SQL Editor.
        </p>
      )}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}

      {rows === null ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-[20px] bg-teal-100/5" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="glass rounded-[20px] p-8 text-center text-sm text-teal-50/70">
          {filter === 'pending' ? 'Nothing waiting for review. 🎉' : `No ${filter} reports yet.`}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className="glass overflow-hidden rounded-[20px]">
              {r.photo_path && urls[r.photo_path] ? (
                <img src={urls[r.photo_path]} alt={`Report photo for ${r.lakes?.name ?? r.lake_id}`} className="aspect-[16/10] w-full object-cover" />
              ) : (
                <div className="grid h-14 place-items-center bg-ink-950/60 text-xs text-teal-50/50">Note only, no photo</div>
              )}
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-white">{r.lakes?.name ?? r.lake_id}</h3>
                  <time className="text-xs text-teal-50/55">
                    {new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </time>
                </div>
                <p className="mt-1 text-sm text-teal-50/80">{r.note || <em className="text-teal-50/50">No note</em>}</p>
                {senders[r.id] && (
                  <dl className="mt-3 space-y-0.5 rounded-xl bg-ink-950/60 px-3 py-2 text-xs text-teal-50/75">
                    <div>
                      <dt className="inline text-teal-50/50">Sent by: </dt>
                      <dd className="inline font-semibold text-white">
                        {senders[r.id].display_name ?? 'unknown'}
                        {senders[r.id].email && (
                          <>
                            {' · '}
                            <a className="text-accent underline" href={`mailto:${senders[r.id].email}`}>
                              {senders[r.id].email}
                            </a>
                          </>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-teal-50/50">IP: </dt>
                      <dd className="inline font-mono">{senders[r.id].sender_ip ?? 'not recorded (sent before tracking began)'}</dd>
                    </div>
                    <div>
                      <dt className="inline text-teal-50/50">Device: </dt>
                      <dd className="inline">{shortDevice(senders[r.id].sender_device)}</dd>
                    </div>
                  </dl>
                )}
                {filter === 'pending' && (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => decide(r.id, 'approved')}
                      className="flex-1 rounded-xl bg-good py-2 text-sm font-semibold text-ink-950 hover:brightness-110 disabled:opacity-60"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => decide(r.id, 'rejected')}
                      className="flex-1 rounded-xl border border-red-300/40 py-2 text-sm font-semibold text-red-100 hover:bg-red-500/15 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
