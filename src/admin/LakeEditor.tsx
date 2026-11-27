import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchLakeRows, type LakeRow } from '../lib/lakesRepo'

type Draft = Pick<LakeRow, 'id' | 'name' | 'locality' | 'polygon_id' | 'hidden'>

const cell = 'w-full rounded-lg border border-teal-200/15 bg-ink-950/60 px-2.5 py-1.5 text-sm text-white focus:border-accent focus:outline-none'

export function LakeEditor() {
  const [rows, setRows] = useState<Draft[] | null>(null)
  const [saved, setSaved] = useState<Record<string, Draft>>({})
  const [error, setError] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)

  useEffect(() => {
    fetchLakeRows()
      .then((data) => {
        const drafts = data.map(({ id, name, locality, polygon_id, hidden }) => ({ id, name, locality, polygon_id, hidden }))
        setRows(drafts)
        setSaved(Object.fromEntries(drafts.map((d) => [d.id, d])))
      })
      .catch((e) => setError(e.message))
  }, [])

  const change = (id: string, patch: Partial<Draft>) => setRows((r) => r?.map((x) => (x.id === id ? { ...x, ...patch } : x)) ?? null)

  const save = async (d: Draft) => {
    if (!supabase) return
    setSavingId(d.id)
    setError(null)
    const { error } = await supabase
      .from('lakes')
      .update({ name: d.name.trim(), locality: d.locality.trim(), polygon_id: d.polygon_id?.trim() || null, hidden: d.hidden })
      .eq('id', d.id)
    setSavingId(null)
    if (error) return setError(error.message)
    setSaved((s) => ({ ...s, [d.id]: d }))
  }

  if (error && !rows) return <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>
  if (!rows) return <div className="h-64 animate-pulse rounded-[20px] bg-teal-100/5" />
  if (rows.length === 0)
    return <p className="glass rounded-[20px] p-8 text-center text-sm text-teal-50/70">No lakes in the database yet. Run supabase/seed.sql.</p>

  return (
    <section className="glass overflow-x-auto rounded-[20px] p-4">
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-xs text-teal-50/60">
          <tr>
            <th className="px-2 py-2 font-medium">Name</th>
            <th className="px-2 py-2 font-medium">Locality</th>
            <th className="px-2 py-2 font-medium">OSM polygon id</th>
            <th className="px-2 py-2 font-medium">Shown on map</th>
            <th className="px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const dirty = JSON.stringify(d) !== JSON.stringify(saved[d.id])
            return (
              <tr key={d.id} className="border-t border-teal-100/10">
                <td className="px-2 py-2">
                  <input aria-label={`Name of ${d.id}`} className={cell} value={d.name} onChange={(e) => change(d.id, { name: e.target.value })} />
                </td>
                <td className="px-2 py-2">
                  <input aria-label={`Locality of ${d.name}`} className={cell} value={d.locality} onChange={(e) => change(d.id, { locality: e.target.value })} />
                </td>
                <td className="px-2 py-2">
                  <input
                    aria-label={`OpenStreetMap polygon id of ${d.name}`}
                    className={cell}
                    placeholder="e.g. way/123456"
                    value={d.polygon_id ?? ''}
                    onChange={(e) => change(d.id, { polygon_id: e.target.value })}
                  />
                </td>
                <td className="px-2 py-2">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={!d.hidden} onChange={(e) => change(d.id, { hidden: !e.target.checked })} className="h-4 w-4 accent-teal-400" />
                    <span className="text-xs text-teal-50/70">{d.hidden ? 'Hidden' : 'Shown'}</span>
                  </label>
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    disabled={!dirty || savingId === d.id}
                    onClick={() => save(d)}
                    className="rounded-lg bg-accent-strong px-3 py-1.5 text-xs font-semibold text-ink-950 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {savingId === d.id ? 'Saving…' : dirty ? 'Save' : 'Saved'}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
