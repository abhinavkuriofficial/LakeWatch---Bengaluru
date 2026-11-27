import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './components/TopBar'
import { MapView, enterDashboardMode, type NdviInfo } from './components/MapView'
import { Intro, INTRO_SEEN_KEY, cleanUpIntro } from './components/Intro'
import { prefersReducedMotion } from './lib/ui'
import type { Map as MlMap } from 'maplibre-gl'
import { SearchBox } from './components/SearchBox'
import { Legend } from './components/Legend'
import { lazy, Suspense } from 'react'
// The lake panel (with its chart library) downloads only when someone opens a lake.
const LakePanel = lazy(() => import('./components/panel/LakePanel').then((m) => ({ default: m.LakePanel })))
import { ReportModal } from './components/ReportModal'
import { AuthModal, type AuthMode } from './auth/AuthModal'
import { useAuth } from './auth/AuthProvider'
import { loadLakes } from './lib/lakesRepo'
import { LAKES } from './data/lakes'
import { withOutlineCentres } from './data/geo'
import type { Lake } from './types'

type IntroMode = 'full' | 'static' | 'off'

/** Intro plays once per browser; add ?intro to the address to see it again. */
function initialIntro(): IntroMode {
  const params = new URLSearchParams(window.location.search)
  // Coming from the Lakes page straight to one lake: skip the intro.
  if (params.has('lake')) return 'off'
  // ?intro=play: the person asked to watch it, even if their device prefers less motion.
  if (params.get('intro') === 'play') return 'full'
  const forced = params.has('intro')
  let seen = false
  try {
    seen = localStorage.getItem(INTRO_SEEN_KEY) === '1'
  } catch {
    /* storage blocked */
  }
  if (seen && !forced) return 'off'
  return prefersReducedMotion() ? 'static' : 'full'
}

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
  // During the intro the globe starts right away with the built-in lake list; database numbers swap in when ready.
  const [lakes, setLakes] = useState<Lake[] | null>(() => (initialIntro() === 'full' ? withOutlineCentres(LAKES) : null))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [auth, setAuth] = useState<{ mode: AuthMode; reason?: string } | null>(null)
  const [reporting, setReporting] = useState(false)
  const [intro, setIntro] = useState<IntroMode>(initialIntro)
  const [map, setMap] = useState<MlMap | null>(null)
  const [ndvi, setNdvi] = useState<NdviInfo | null>(null)
  const [ndviOn, setNdviOn] = useState(false)
  const introOn = intro !== 'off'
  const isMobile = useIsMobile()
  const selected = lakes?.find((l) => l.id === selectedId) ?? null
  const anySample = !!lakes?.some((l) => l.is_sample)

  useEffect(() => {
    loadLakes().then(({ lakes }) => {
      setLakes(lakes)
      // /?lake=ulsoor opens that lake (used by the Lakes page).
      const wanted = new URLSearchParams(window.location.search).get('lake')
      if (wanted && lakes.some((l) => l.id === wanted)) setTimeout(() => setSelectedId(wanted), 600)
    })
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

  const enterApp = () => {
    if (map) {
      cleanUpIntro(map)
      enterDashboardMode(map, document.querySelector<HTMLElement>('.intro-mode'), intro === 'full')
    }
    setIntro('off')
    if (window.location.search.includes('intro')) window.history.replaceState(null, '', window.location.pathname)
  }

  const panelOpen = !!selected
  // Keep in step with the panel width in LakePanel: clamp(360px, 38vw, 540px) plus its 12px gap.
  const panelWidth = Math.min(Math.max(360, window.innerWidth * 0.38), 540) + 12
  const rightInset = panelOpen && !isMobile ? panelWidth : 0
  const bottomInset = panelOpen && isMobile ? Math.round(window.innerHeight * 0.55) : 0

  // Dashboard pieces fade in once the intro hands over.
  const chrome = 'transition-opacity duration-700 ' + (introOn ? 'pointer-events-none opacity-0' : 'opacity-100')

  return (
    <div className="flex h-full flex-col bg-ink-950">
      <div className={chrome} aria-hidden={introOn}>
        <TopBar onAuth={(mode) => setAuth({ mode })} />
      </div>

      <motion.main
        layout
        transition={{ layout: { duration: 0.9, ease: [0.65, 0, 0.35, 1] } }}
        className={
          'overflow-hidden ' +
          (intro === 'full'
            ? 'starfield fixed inset-0 z-40'
            : 'relative mx-3 mt-3 flex-1 rounded-[20px] border border-teal-300/10 sm:mx-4')
        }
      >
        {lakes ? (
          <MapView
            lakes={lakes}
            selectedId={selectedId}
            onSelect={select}
            onNotice={setNotice}
            rightInset={rightInset}
            bottomInset={bottomInset}
            intro={intro === 'full'}
            chromeHidden={introOn}
            onMap={setMap}
            ndviOn={ndviOn}
            onNdviInfo={setNdvi}
          />
        ) : intro === 'full' ? null : (
          <div className="absolute inset-0 grid place-items-center bg-ink-900" role="status">
            <div className="flex flex-col items-center gap-3 text-sm text-teal-50/75">
              <span className="h-10 w-10 animate-spin rounded-full border-2 border-teal-300/25 border-t-accent" />
              Loading Bengaluru&apos;s lakes…
            </div>
          </div>
        )}

        {lakes && (
          <div className={'absolute top-3 left-3 z-20 flex flex-col gap-2 ' + chrome}>
            <div className="relative z-10">
              <SearchBox lakes={lakes} onSelect={select} />
            </div>
            {anySample && (
              <span className="relative z-0 w-fit rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-medium text-amber-100 backdrop-blur">
                Sample data · lake numbers are placeholders
              </span>
            )}
          </div>
        )}

        <div className={'absolute bottom-8 left-3 z-10 ' + chrome + ' ' + (isMobile && panelOpen ? 'hidden' : 'hidden sm:block')}>
          <Legend ndvi={ndvi} ndviOn={ndviOn} onToggleNdvi={() => setNdviOn((v) => !v)} />
        </div>

        <AnimatePresence>
          {selected && (
            <Suspense key={selected.id} fallback={null}>
              <LakePanel lake={selected} isMobile={isMobile} onClose={() => setSelectedId(null)} onReport={onReport} />
            </Suspense>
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
      </motion.main>

      <footer className={'px-4 py-2 text-center text-[11px] text-teal-50/60 ' + chrome}>
        Satellite data: Copernicus Sentinel-2 | Weather: Open-Meteo | Map: OpenStreetMap | Photos: Wikimedia Commons
        {' · '}
        <a href="/?intro" className="underline decoration-dotted hover:text-white">
          Replay intro
        </a>
      </footer>

      <AnimatePresence>
        {introOn && <Intro key="intro" map={map} animated={intro === 'full'} onEnter={enterApp} />}
      </AnimatePresence>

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
