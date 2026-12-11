import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface LogRow {
  id: number
  created_at: string
  actor_email: string | null
  action: string
  report_id: string | null
  lake_id: string | null
  details: string | null
  ip: string | null
  device: string | null
}

const LABEL: Record<string, string> = {
  report_submitted: 'Sent a report',
  report_approved: 'Approved a report',
  report_rejected: 'Rejected a report',
  report_pending: 'Moved report back to pending',
  report_deleted: 'Deleted a report',
  admin_viewed_senders: 'Viewed sender details',
}

function shortDevice(ua: string | null): string {
  if (!ua) return '—'
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '?'
  return `${browser} on ${os}`
}

/** Admin-only list of who did what, when, from which IP / device (table audit_logs). */
export function AuditLog() {
  const [rows, setRows] = useState<LogRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    if (!supabase) return
    setRows(null)
    setError(null)
    const { data, error } = await supabase
      .from('audit_logs')
      .select('id, created_at, actor_email, action, report_id, lake_id, details, ip, device')
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) {
      setRows([])
      return setError(
        /audit_logs/.test(error.message)
          ? 'Audit log is not set up yet: run supabase/report-senders.sql once in the Supabase SQL Editor.'
          : error.message,
      )
    }
    setRows((data ?? []) as LogRow[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const needle = q.trim().toLowerCase()
  const shown = (rows ?? []).filter(
    (r) => !needle || [r.actor_email, r.ip, r.lake_id, r.action, LABEL[r.action]].some((v) => v?.toLowerCase().includes(needle)),
  )

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email, IP, lake…"
          aria-label="Search the audit log"
          className="w-64 rounded-full border border-teal-300/20 bg-ink-950/70 px-4 py-1.5 text-sm text-white placeholder:text-teal-50/40"
        />
        <span className="text-xs text-teal-50/55">Latest 200 actions</span>
        <button type="button" onClick={load} className="ml-auto text-xs text-teal-50/60 hover:text-white">
          Refresh
        </button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-100">{error}</p>}
      {rows === null ? (
        <div className="h-40 animate-pulse rounded-[20px] bg-teal-100/5" />
      ) : shown.length === 0 ? (
        !error && <p className="glass rounded-[20px] p-8 text-center text-sm text-teal-50/70">Nothing logged yet.</p>
      ) : (
        <div className="glass overflow-x-auto rounded-[20px] p-2">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs text-teal-50/55">
              <tr>
                <th className="p-2">When</th>
                <th className="p-2">Who</th>
                <th className="p-2">What</th>
                <th className="p-2">Lake</th>
                <th className="p-2">IP</th>
                <th className="p-2">Device</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-teal-300/10 align-top text-teal-50/85">
                  <td className="p-2 whitespace-nowrap">
                    {new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </td>
                  <td className="p-2">{r.actor_email ?? <em className="text-teal-50/50">unknown</em>}</td>
                  <td className="p-2">
                    {LABEL[r.action] ?? r.action}
                    {r.details && <span className="text-teal-50/50"> · {r.details}</span>}
                  </td>
                  <td className="p-2">{r.lake_id ?? '—'}</td>
                  <td className="p-2 font-mono text-xs">{r.ip ?? '—'}</td>
                  <td className="p-2 text-xs">{shortDevice(r.device)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
