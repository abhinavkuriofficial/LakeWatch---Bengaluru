import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './components/TopBar'
import { MapView } from './components/MapView'
import { SearchBox } from './components/SearchBox'
import { Legend } from './components/Legend'
import { LakePanel } from './components/panel/LakePanel'
import { ReportModal } from './components/ReportModal'
import { AuthModal, type AuthMode } from './auth/AuthModal'
import { useAuth } from './auth/AuthProvider'
import { loadLakes } from './lib/lakesRepo'
import type { Lake } from './types'

function useIsMobile() {
  const query = '(max-width: 767px)'
  const [mobile, setMobile] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return mobile
}

export default function App() {
  const { user } = useAuth()
  const [lakes, setLakes] = useState<Lake[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [auth, setAuth] = useState<{ mode: AuthMode; reason?: string } | null>(null)
  const [reporting, setReporting] = useState(false)
  const isMobile = useIsMobile()
  const selected = lakes?.find((l) => l.id === selectedId) ?? null
  const anySample = !!lakes?.some((l) => l.is_sample)

  useEffect(() => {
    loadLakes().then(({ lakes }) => setLakes(lakes))
  }, [])

  const select = useCallback((lake: Lake) => setSelectedId(lake.id), [])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(t)
  }, [notice])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectedId(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // After logging in from the "Report" button, go straight to the report form.
  const wantsToReport = useRef(false)
  useEffect(() => {
    if (user && wantsToReport.current) {
      wantsToReport.current = false
      setAuth(null)
      setReporting(true)
    }
  }, [user])
  // Forget a half-started report if the person moves on to another lake.
  useEffect(() => {
    wantsToReport.current = false
  }, [selectedId])

  const onReport = () => {
    if (user) return setReporting(true)
    wantsToReport.current = true
    setAuth({ mode: 'login', reason: 'Please log in or create a free account to share a photo or report.' })
  }

  const panelOpen = !!selected
  // Keep in step with the panel width in LakePanel: clamp(360px, 38vw, 540px) plus its 12px gap.
  const panelWidth = Math.min(Math.max(360, window.innerWidth * 0.38), 540) + 12
  const rightInset = panelOpen && !isMobile ? panelWidth : 0
  const bottomInset = panelOpen && isMobile ? Math.round(window.innerHeight * 0.55) : 0

  return (
    <div className="flex h-full flex-col bg-ink-950">
      <TopBar onAuth={(mode) => setAuth({ mode })} />

      <main className="relative mx-3 mt-3 flex-1 overflow-hidden rounded-[20px] border border-teal-300/10 sm:mx-4">
        {lakes ? (
          <MapView
            lakes={lakes}
            selectedId={selectedId}
            onSelect={select}
            onNotice={setNotice}
            rightInset={rightInset}
            bottomInset={bottomInset}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-ink-900" role="status">
            <div className="flex flex-col items-center gap-3 text-sm text-teal-50/75">
              <span className="h-10 w-10 animate-spin rounded-full border-2 border-teal-300/25 border-t-accent" />
              Loading Bengaluru&apos;s lakesâ€¦
            </div>
          </div>
        )}

        {lakes && (
          <div className="absolute top-3 left-3 z-20 flex flex-col gap-2">
            <div className="relative z-10">
              <SearchBox lakes={lakes} onSelect={select} />
            </div>
            {anySample && (
              <span className="relative z-0 w-fit rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-medium text-amber-100 backdrop-blur">
                Sample data Â· lake numbers are placeholders
              </span>
            )}
          </div>
        )}

        <div className={'absolute bottom-8 left-3 z-10 ' + (isMobile && panelOpen ? 'hidden' : 'hidden sm:block')}>
          <Legend />
        </div>

        <AnimatePresence>
          {selected && (
            <LakePanel key={selected.id} lake={selected} isMobile={isMobile} onClose={() => setSelectedId(null)} onReport={onReport} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {notice && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              style={{ marginLeft: -rightInset / 2 }}
              className="glass absolute bottom-6 left-1/2 z-30 max-w-[90%] -translate-x-1/2 rounded-full px-4 py-2 text-center text-sm"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="px-4 py-2 text-center text-[11px] text-teal-50/60">
        Satellite data: Copernicus Sentinel-2 | Weather: Open-Meteo | Map: OpenStreetMap | Photos: Wikimedia Commons
      </footer>

      <AnimatePresence>
        {auth && (
          <AuthModal
            key="auth"
            mode={auth.mode}
            reason={auth.reason}
            onModeChange={(mode) => setAuth({ ...auth, mode })}
            onClose={() => setAuth(null)}
          />
        )}
        {reporting && selected && <ReportModal key="report" lake={selected} onClose={() => setReporting(false)} />}
      </AnimatePresence>
    </div>
  )
}
