import { useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Lake } from '../types'
import { CONDITION_COLOUR, WATER_SWATCH } from '../lib/ui'

interface Props {
  lakes: Lake[]
  onSelect: (lake: Lake) => void
}

const normalise = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '')

export function SearchBox({ lakes, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const matches = useMemo(() => {
    const q = normalise(query.trim())
    if (!q) return lakes
    // Names that start with the query rank first, then any other match.
    const starts: Lake[] = []
    const contains: Lake[] = []
    for (const lake of lakes) {
      const name = normalise(lake.name)
      const locality = normalise(lake.locality)
      if (name.startsWith(q) || name.split(' ').some((w) => w.startsWith(q))) starts.push(lake)
      else if (name.includes(q) || locality.includes(q)) contains.push(lake)
    }
    return [...starts, ...contains]
  }, [lakes, query])

  const choose = (lake: Lake) => {
    onSelect(lake)
    setQuery(lake.name)
    setOpen(false)
    inputRef.current?.blur()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      if (open && matches[active]) {
        e.preventDefault()
        choose(matches[active])
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showList = open

  return (
    <div className="relative w-[min(360px,calc(100vw-7rem))]">
      <div className="glass flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 text-accent">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && matches[active] ? `${listId}-${matches[active].id}` : undefined}
          aria-label="Search a lake in Bengaluru"
          placeholder="Search a lake in Bengaluru..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          className="w-full bg-transparent text-sm text-white placeholder:text-teal-50/55 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('')
              setActive(0)
              inputRef.current?.focus()
            }}
            className="rounded-full p-1 text-teal-50/60 hover:text-white"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      <AnimatePresence>
        {showList && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label="Matching lakes"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="glass absolute top-[calc(100%+8px)] left-0 max-h-[min(380px,55vh)] w-full overflow-y-auto rounded-2xl p-1.5"
          >
            {matches.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-teal-50/70">
                No Bengaluru lake matches &ldquo;{query}&rdquo;.
                <br />
                Try another name or area.
              </li>
            ) : (
              matches.map((lake, i) => (
                <li
                  key={lake.id}
                  id={`${listId}-${lake.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(lake)}
                  className={
                    'flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 ' +
                    (i === active ? 'bg-teal-400/12' : '')
                  }
                >
                  {/* Thumbnail stand-in: water colour + condition dot (photos come in the lake-panel stage) */}
                  <span
                    className="relative h-10 w-10 shrink-0 rounded-lg ring-1 ring-white/10"
                    style={{
                      background: `radial-gradient(circle at 35% 35%, ${WATER_SWATCH[lake.water_colour]}, #0b1f1a 85%)`,
                    }}
                    aria-hidden="true"
                  >
                    <span
                      className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full ring-2 ring-ink-900"
                      style={{ background: CONDITION_COLOUR[lake.condition] }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">{lake.name}</span>
                    <span className="block truncate text-xs text-teal-50/65">{lake.locality}</span>
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="text-teal-50/50">
                    <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </li>
              ))
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
