import { useId, useState, type ReactNode } from 'react'

export function Card({ title, help, children, className = '' }: { title?: string; help?: string; children: ReactNode; className?: string }) {
  return (
    <section className={'rounded-2xl border border-teal-200/10 bg-ink-950/45 p-4 ' + className}>
      {title && (
        <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide text-teal-50/80">
          {title}
          {help && <HelpTip text={help} />}
        </h3>
      )}
      {children}
    </section>
  )
}

/** A small "?" that explains a term in plain words, on hover, focus or tap. */
export function HelpTip({
  text,
  label = 'What does this mean?',
  align = 'left',
}: {
  text: string
  label?: string
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="grid h-4 w-4 cursor-help place-items-center rounded-full border border-teal-200/50 text-[10px] font-bold leading-none text-teal-100"
      >
        ?
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={
            'absolute top-6 z-50 w-56 rounded-xl border border-teal-200/20 bg-ink-950 px-3 py-2 text-xs leading-snug font-normal tracking-normal text-teal-50 shadow-xl ' +
            (align === 'right' ? '-right-2' : '-left-2')
          }
        >
          {text}
        </span>
      )}
    </span>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={'animate-pulse rounded-xl bg-teal-100/10 ' + className} aria-hidden="true" />
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-300/25 bg-red-500/10 px-3 py-2 text-xs text-red-100">
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 rounded-full border border-red-200/40 px-2.5 py-0.5 font-semibold hover:bg-red-400/20">
          Try again
        </button>
      )}
    </div>
  )
}

export function SampleTag() {
  return (
    <span
      className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-100 uppercase"
      title="Placeholder numbers until the satellite pipeline is ready"
    >
      Sample
    </span>
  )
}
