import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from './components/TopBar'
import { MapView } from './components/MapView'
import { SearchBox } from './components/SearchBox'
import { Legend } from './components/Legend'
import { LakePreview } from './components/LakePreview'
import { LAKES } from './data/lakes'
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const isMobile = useIsMobile()
  const selected = LAKES.find((l) => l.id === selectedId) ?? null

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

  const panelOpen = !!selected
  const rightInset = panelOpen && !isMobile ? 392 : 0
  const bottomInset = panelOpen && isMobile ? 280 : 0

  return (
    <div className="flex h-full flex-col bg-ink-950">
      <TopBar />

      <main className="relative mx-3 mt-3 flex-1 overflow-hidden rounded-[20px] border border-teal-300/10 sm:mx-4">
        <MapView
          lakes={LAKES}
          selectedId={selectedId}
          onSelect={select}
          onNotice={setNotice}
          rightInset={rightInset}
          bottomInset={bottomInset}
        />

        <div className="absolute top-3 left-3 z-20 flex flex-col gap-2">
          <div className="relative z-10">
            <SearchBox lakes={LAKES} onSelect={select} />
          </div>
          <span className="relative z-0 w-fit rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-medium text-amber-100 backdrop-blur">
            Sample data · lake numbers are placeholders
          </span>
        </div>

        <div className={'absolute bottom-8 left-3 z-10 ' + (isMobile && panelOpen ? 'hidden' : 'hidden sm:block')}>
          <Legend />
        </div>

        <AnimatePresence>
          {selected && <LakePreview lake={selected} isMobile={isMobile} onClose={() => setSelectedId(null)} />}
        </AnimatePresence>

        <AnimatePresence>
          {notice && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="glass absolute bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full px-4 py-2 text-sm"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="px-4 py-2 text-center text-[11px] text-teal-50/60">
        Satellite data: Copernicus Sentinel-2 | Weather: Open-Meteo | Map: OpenStreetMap | Photos: Wikimedia Commons
      </footer>
    </div>
  )
}
