import type { ReactNode } from 'react'

interface Props {
  is3D: boolean
  onToggle3D: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onLocate: () => void
}

function RoundButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string
  onClick: () => void
  pressed?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={
        'glass grid h-11 w-11 place-items-center rounded-full text-teal-50 transition-colors hover:text-white ' +
        (pressed ? '!bg-accent-strong !text-ink-950' : '')
      }
    >
      {children}
    </button>
  )
}

export function MapControls({ is3D, onToggle3D, onZoomIn, onZoomOut, onLocate }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <RoundButton label={is3D ? 'Switch to flat 2D view' : 'Tilt map to 3D view'} onClick={onToggle3D} pressed={is3D}>
        <span className="font-display text-[13px] font-bold">3D</span>
      </RoundButton>
      <RoundButton label="Zoom in" onClick={onZoomIn}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </RoundButton>
      <RoundButton label="Zoom out" onClick={onZoomOut}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </RoundButton>
      <RoundButton label="Show my location" onClick={onLocate}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </RoundButton>
    </div>
  )
}
