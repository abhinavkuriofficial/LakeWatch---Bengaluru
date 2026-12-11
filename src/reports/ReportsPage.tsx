// DEMO: citizen photo reports. Everything lives in this browser only (localStorage), no database.
import { useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import { AnimatePresence } from 'framer-motion'
import { TopBar } from '../components/TopBar'
import { AuthModal, type AuthMode } from '../auth/AuthModal'
import { useAuth } from '../auth/AuthProvider'
import { LAKES } from '../data/lakes'
import {
  CATEGORIES,
  CATEGORY_COLOUR,
  SEED_REPORTS,
  categoryIcon,
  deviceLabel,
  lookupIp,
  lakeCentre,
  loadDemoUser,
  loadMyReports,
  photoToDataUrl,
  saveDemoUser,
  saveMyReports,
  type DemoReport,
  type DemoUser,
  type ReportCategory,
} from './demoReports'

const lakeName = (id: string) => LAKES.find((l) => l.id === id)?.name ?? id
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

const ADMIN_KEY = 'lakewatch-demo-admin'

function AdminView({ reports, onDelete, onExit }: { reports: DemoReport[]; onDelete: (id: string) => void; onExit: () => void }) {
  const counts = new Map<string, { u: DemoUser; n: number }>()
  for (const r of reports) {
    const e = counts.get(r.uploadedBy.id) ?? { u: r.uploadedBy, n: 0 }
    e.n++
    counts.set(r.uploadedBy.id, e)
  }
  const people = [...counts.values()].sort((a, b) => b.n - a.n)
  return (
    <main className="mx-3 mt-4 space-y-4 sm:mx-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
        <span>
          <strong>Admin view (demo).</strong> Every upload is saved with the uploader&apos;s email, user id, IP address and device. Only
          admins see this. In the real app the IP is read on the server when the photo arrives, and Supabase RLS lets only role = admin
          read it. Sample IPs (203.0.113.x) are fake.
        </span>
        <button onClick={onExit} className="ml-auto rounded-full border border-amber-300/50 px-3 py-1 text-xs font-semibold">
          Exit admin
        </button>
      </div>
      <section className="glass rounded-2xl p-4">
        <h2 className="mb-2 text-sm font-semibold text-white">Uploaders ({people.length})</h2>
        <ul className="grid gap-1 text-sm text-teal-50/80 sm:grid-cols-2">
          {people.map(({ u, n }) => (
            <li key={u.id} className="flex justify-between gap-2 rounded-lg bg-ink-950/50 px-3 py-1.5">
              <span className="truncate">
                {u.name} · <a className="text-accent underline" href={`mailto:${u.email}`}>{u.email}</a>
              </span>
              <span className="font-semibold text-white">{n} {n === 1 ? 'report' : 'reports'}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="glass overflow-x-auto rounded-2xl p-4">
        <h2 className="mb-3 font-display text-lg font-bold text-white">All reports ({reports.length})</h2>
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="text-xs text-teal-50/55">
            <tr>
              <th className="p-2">Photo</th>
              <th className="p-2">Uploaded by (email)</th>
              <th className="p-2">IP / device</th>
              <th className="p-2">Lake</th>
              <th className="p-2">Problem</th>
              <th className="p-2">Description</th>
              <th className="p-2">Time</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id} className="border-t border-teal-300/10 align-top text-teal-50/85">
                <td className="p-2">
                  <a href={r.photo} target="_blank" rel="noreferrer">
                    <img src={r.photo} alt="" className="h-14 w-20 rounded-lg object-cover" />
                  </a>
                </td>
                <td className="p-2">
                  <div className="font-semibold text-white">{r.uploadedBy.name}</div>
                  <a className="text-accent underline" href={`mailto:${r.uploadedBy.email}`}>{r.uploadedBy.email}</a>
                  <div className="text-[11px] text-teal-50/45">user id {r.uploadedBy.id}</div>
                </td>
                <td className="p-2 text-xs whitespace-nowrap">
                  <div className="font-mono text-white">{r.ip ?? 'n/a'}</div>
                  <div className="text-teal-50/55">{r.device ?? ''}</div>
                </td>
                <td className="p-2">{lakeName(r.lakeId)}</td>
                <td className="p-2" style={{ color: CATEGORY_COLOUR[r.category] }}>
                  {categoryIcon(r.category)} {r.category}
                </td>
                <td className="max-w-[260px] p-2">{r.description}</td>
                <td className="p-2 whitespace-nowrap">{when(r.createdAt)}</td>
                <td className="p-2">
                  {!r.isSeed && (
                    <button onClick={() => onDelete(r.id)} className="text-xs text-red-300 underline">
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  )
}

const field = 'w-full rounded-xl border border-teal-300/20 bg-ink-950/70 px-3 py-2 text-sm text-white placeholder:text-teal-50/40 focus:border-accent'

function DemoBanner() {
  return (
    <div className="mx-3 mt-3 rounded-2xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100 sm:mx-4">
      <strong>Demo only.</strong> These reports, names and photos are fake sample data. New uploads are saved only in this browser
      (nothing goes to the database). The real version will use Supabase Auth (user id), a <code>reports</code> table, a Storage
      bucket for photos and row-level security, so every report is tied to the logged-in person who uploaded it.
    </div>
  )
}

function LoginCard({ onLogin }: { onLogin: (u: DemoUser) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || !email.trim()) return
        onLogin({ id: 'demo-' + Math.random().toString(36).slice(2, 8), name: name.trim(), email: email.trim() })
      }}
    >
      <p className="text-sm text-teal-50/75">Log in to upload a photo. (Demo login: type any name and email.)</p>
      <input className={field} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
      <input className={field} type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <button className="w-full rounded-full bg-good px-4 py-2 text-sm font-semibold text-ink-950 hover:brightness-110">Demo login</button>
    </form>
  )
}

function UploadForm({ user, onAdd }: { user: DemoUser; onAdd: (r: DemoReport) => void }) {
  const [lakeId, setLakeId] = useState(LAKES[0].id)
  const [category, setCategory] = useState<ReportCategory>('Garbage')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return setError('Please choose a photo.')
    setBusy(true)
    setError(null)
    try {
      const [photo, ip] = await Promise.all([photoToDataUrl(file), lookupIp()])
      const c = lakeCentre(lakeId)
      onAdd({
        id: 'my-' + Date.now(),
        lakeId,
        category,
        description: description.trim() || '(no description)',
        photo,
        position: [c[0] + (Math.random() - 0.5) * 0.004, c[1] + (Math.random() - 0.5) * 0.004],
        uploadedBy: user,
        createdAt: new Date().toISOString(),
        ip,
        device: deviceLabel(),
      })
      setDescription('')
      setFile(null)
    } catch {
      setError('Could not read that image. Try a JPG or PNG.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-xs text-teal-50/65">
        Lake
        <select className={field + ' mt-1'} value={lakeId} onChange={(e) => setLakeId(e.target.value)}>
          {LAKES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="text-xs text-teal-50/65">Problem</legend>
        <div className="mt-1 flex gap-2">
          {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={
                'flex-1 rounded-full border px-2 py-1.5 text-xs font-semibold ' +
                (category === c ? 'border-accent bg-accent/20 text-white' : 'border-teal-300/20 text-teal-50/70')
              }
            >
              {categoryIcon(c)} {c}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-xs text-teal-50/65">
        Description
        <textarea className={field + ' mt-1'} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What did you see?" />
      </label>
      <label className="block text-xs text-teal-50/65">
        Photo
        <input type="file" accept="image/*" className="mt-1 block w-full text-xs text-teal-50/75" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {preview && <img src={preview} alt="Selected photo preview" className="max-h-40 w-full rounded-xl object-cover" />}
      {error && <p className="text-xs text-red-300">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-accent-strong px-4 py-2 text-sm font-semibold text-ink-950 hover:brightness-110 disabled:opacity-60">
        {busy ? 'Uploading…' : 'Upload report'}
      </button>
      <p className="text-[11px] text-teal-50/50">
        Will be saved as uploaded by <strong>{user.name}</strong> ({user.email}), with your IP address and device, so admins can see who sent it.
      </p>
    </form>
  )
}

function ReportsMap({ reports, focusId, onPick }: { reports: DemoReport[]; focusId: string | null; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])

  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: box.current!,
        style: 'https://tiles.openfreemap.org/styles/dark',
        center: [77.63, 12.97],
        zoom: 10.6,
        attributionControl: { compact: true },
      })
    } catch {
      // No WebGL on this device: show the list only.
      setFailed(true)
      return
    }
    mapRef.current = map
    return () => map.remove()
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markers.current.forEach((m) => m.remove())
    markers.current = reports.map((r) => {
      const el = document.createElement('button')
      el.type = 'button'
      el.title = `${r.category} at ${lakeName(r.lakeId)}, by ${r.uploadedBy.name}`
      el.textContent = categoryIcon(r.category)
      el.style.cssText = `font-size:16px;width:30px;height:30px;border-radius:50%;background:#06120fcc;border:2px solid ${CATEGORY_COLOUR[r.category]};cursor:pointer`
      el.onclick = () => onPick(r.id)
      const popup = new maplibregl.Popup({ offset: 16, closeButton: false }).setHTML(
        `<div style="color:#06120f;font-size:12px"><strong>${r.category}</strong> · ${lakeName(r.lakeId)}<br/>Uploaded by ${r.uploadedBy.name}<br/>${when(r.createdAt)}</div>`,
      )
      return new maplibregl.Marker({ element: el }).setLngLat(r.position).setPopup(popup).addTo(map)
    })
  }, [reports, onPick])

  useEffect(() => {
    const r = reports.find((x) => x.id === focusId)
    if (r && mapRef.current) mapRef.current.flyTo({ center: r.position, zoom: 13.5 })
  }, [focusId, reports])

  return (
    <div ref={box} className="relative h-[320px] w-full overflow-hidden rounded-2xl bg-ink-900 lg:h-[420px]">
      {failed && <p className="absolute inset-0 grid place-items-center text-sm text-teal-50/60">Map can&apos;t load on this device. Reports are listed below.</p>}
    </div>
  )
}

function ReportCard({ r, mine, onDelete, highlight }: { r: DemoReport; mine: boolean; onDelete: () => void; highlight: boolean }) {
  return (
    <li id={`report-${r.id}`} className={'glass overflow-hidden rounded-2xl ' + (highlight ? 'ring-2 ring-accent' : '')}>
      <img src={r.photo} alt={`${r.category} reported at ${lakeName(r.lakeId)}`} className="aspect-[16/10] w-full object-cover" loading="lazy" />
      <div className="space-y-1.5 p-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ color: CATEGORY_COLOUR[r.category], border: `1px solid ${CATEGORY_COLOUR[r.category]}88` }}>
            {categoryIcon(r.category)} {r.category}
          </span>
          <span className="text-sm font-semibold text-white">{lakeName(r.lakeId)}</span>
          {r.isSeed && <span className="ml-auto rounded bg-amber-400/90 px-1.5 text-[10px] font-bold text-ink-950 uppercase">Sample</span>}
        </div>
        <p className="text-sm text-teal-50/80">{r.description}</p>
        <p className="border-t border-teal-300/10 pt-1.5 text-xs text-teal-50/65">
          Uploaded by <strong className="text-white">{r.uploadedBy.name}</strong>
          <br />
          {when(r.createdAt)}
        </p>
        {mine && (
          <button onClick={onDelete} className="text-xs text-red-300 underline">
            Delete my report
          </button>
        )}
      </div>
    </li>
  )
}

export default function ReportsPage() {
  const { user: realUser, displayName } = useAuth()
  const [auth, setAuth] = useState<AuthMode | null>(null)
  const [demoUser, setDemoUser] = useState<DemoUser | null>(loadDemoUser)
  const [mine, setMine] = useState<DemoReport[]>(loadMyReports)
  const [filter, setFilter] = useState<'All' | ReportCategory>('All')
  const [focusId, setFocusId] = useState<string | null>(null)
  const [admin, setAdmin] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_KEY) === '1'
    } catch {
      return false
    }
  })
  const setAdminMode = (on: boolean) => {
    try {
      if (on) localStorage.setItem(ADMIN_KEY, '1')
      else localStorage.removeItem(ADMIN_KEY)
    } catch {
      /* ignore */
    }
    setAdmin(on)
  }

  // A real logged-in account (Supabase) wins; otherwise use the demo login.
  const user: DemoUser | null = realUser
    ? { id: realUser.id, name: displayName ?? realUser.email?.split('@')[0] ?? 'User', email: realUser.email ?? '' }
    : demoUser

  useEffect(() => saveMyReports(mine), [mine])

  const all = useMemo(
    () => [...mine, ...SEED_REPORTS].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter((r) => filter === 'All' || r.category === filter),
    [mine, filter],
  )

  const pick = useMemo(
    () => (id: string) => {
      setFocusId(id)
      document.getElementById(`report-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    },
    [],
  )

  return (
    <div className="min-h-full bg-ink-950 pb-10">
      <TopBar onAuth={setAuth} />
      <DemoBanner />
      {admin ? (
        <AdminView
          reports={[...mine, ...SEED_REPORTS].sort((a, b) => b.createdAt.localeCompare(a.createdAt))}
          onDelete={(id) => setMine((m) => m.filter((x) => x.id !== id))}
          onExit={() => setAdminMode(false)}
        />
      ) : (
      <main className="mx-3 mt-4 grid gap-4 sm:mx-4 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-4">
          <section className="glass rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h1 className="font-display text-lg font-bold text-white">Report a problem</h1>
              {user && !realUser && (
                <button
                  className="text-xs text-teal-50/60 underline"
                  onClick={() => {
                    saveDemoUser(null)
                    setDemoUser(null)
                  }}
                >
                  Log out ({user.name})
                </button>
              )}
            </div>
            {user ? (
              <UploadForm user={user} onAdd={(r) => setMine((m) => [r, ...m])} />
            ) : (
              <LoginCard
                onLogin={(u) => {
                  saveDemoUser(u)
                  setDemoUser(u)
                }}
              />
            )}
          </section>
          <section className="glass rounded-2xl p-4 text-sm text-teal-50/75">
            <h2 className="mb-1 font-semibold text-white">Admin</h2>
            <p className="mb-3 text-xs">See every report with the uploader&apos;s email account. (Demo: one click, no password.)</p>
            <button onClick={() => setAdminMode(true)} className="w-full rounded-full border border-amber-300/50 px-4 py-2 text-sm font-semibold text-amber-100 hover:bg-amber-400/10">
              Open Admin view (demo)
            </button>
          </section>
        </aside>

        <section className="space-y-4">
          <ReportsMap reports={all} focusId={focusId} onPick={pick} />
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-display text-lg font-bold text-white">Citizen reports ({all.length})</h2>
            {(['All', ...CATEGORIES] as const).map((c) => (
              <button
                key={c}
                onClick={() => setFilter(c)}
                aria-pressed={filter === c}
                className={'rounded-full border px-3 py-1 text-xs ' + (filter === c ? 'border-accent bg-accent/20 text-white' : 'border-teal-300/20 text-teal-50/70')}
              >
                {c}
              </button>
            ))}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {all.map((r) => (
              <ReportCard
                key={r.id}
                r={r}
                highlight={r.id === focusId}
                mine={!r.isSeed && !!user && r.uploadedBy.id === user.id}
                onDelete={() => setMine((m) => m.filter((x) => x.id !== r.id))}
              />
            ))}
          </ul>
        </section>
      </main>
      )}

      <AnimatePresence>
        {auth && <AuthModal key="auth" mode={auth} onModeChange={setAuth} onClose={() => setAuth(null)} />}
      </AnimatePresence>
    </div>
  )
}
