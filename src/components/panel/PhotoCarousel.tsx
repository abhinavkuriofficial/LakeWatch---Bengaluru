import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { AsyncState } from '../../lib/useAsync'
import type { LakePhoto } from '../../lib/photos'
import { ErrorNote, Skeleton } from './common'

interface Props {
  lakeName: string
  state: AsyncState<LakePhoto[]>
  onRetry: () => void
}

export function PhotoCarousel({ lakeName, state, onRetry }: Props) {
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  const photos = state.status === 'ready' ? state.data : []

  useEffect(() => setIndex(0), [lakeName])

  if (state.status === 'loading') return <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
  if (state.status === 'error')
    return <ErrorNote message="Photos could not load right now." onRetry={onRetry} />
  if (photos.length === 0)
    return (
      <div className="grid aspect-[16/10] w-full place-items-center rounded-2xl border border-dashed border-teal-200/25 bg-ink-950/40 p-6 text-center text-sm text-teal-50/70">
        No public photos of {lakeName} yet.
        <br />
        Once login is ready, you can be the first to share one.
      </div>
    )

  const photo = photos[index]
  const go = (step: number) => {
    setDir(step)
    setIndex((i) => (i + step + photos.length) % photos.length)
  }

  return (
    <div
      className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-ink-950"
      role="group"
      aria-roledescription="carousel"
      aria-label={`Photos of ${lakeName}`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(-1)
        if (e.key === 'ArrowRight') go(1)
      }}
    >
      <AnimatePresence initial={false} custom={dir}>
        <motion.img
          key={photo.url}
          src={photo.url}
          alt={`${photo.title}. Photo by ${photo.author}`}
          custom={dir}
          initial={{ opacity: 0, x: dir * 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -40 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          draggable={false}
        />
      </AnimatePresence>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => go(-1)}
            className="absolute top-1/2 left-2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-ink-950/70 text-white backdrop-blur hover:bg-ink-950/90"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => go(1)}
            className="absolute top-1/2 right-2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-ink-950/70 text-white backdrop-blur hover:bg-ink-950/90"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </>
      )}

      <span className="absolute top-2 right-2 rounded-full bg-ink-950/75 px-2.5 py-0.5 text-xs font-semibold text-white" aria-live="polite">
        {index + 1}/{photos.length}
      </span>
      <a
        href={photo.pageUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-ink-950/80 px-3 py-1 text-[11px] text-teal-50 backdrop-blur hover:text-white"
        title={`${photo.author} · ${photo.licence} · ${photo.source}`}
      >
        © {photo.author} · {photo.licence} · {photo.source}
      </a>
    </div>
  )
}
