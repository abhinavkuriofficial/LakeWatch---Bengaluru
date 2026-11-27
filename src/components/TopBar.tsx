import { Logo } from './Logo'

const NAV = ['Map', 'Lakes', 'About'] as const

export function TopBar() {
  return (
    <header className="glass relative z-30 mx-3 mt-3 flex items-center gap-4 rounded-[20px] px-4 py-2.5 sm:mx-4">
      <a href="/" className="flex min-w-0 items-center gap-3" aria-label="LakeWatch Bengaluru home">
        <Logo />
        <div className="min-w-0 leading-tight">
          <div className="font-display text-[17px] font-bold tracking-tight text-white">
            LakeWatch <span className="text-accent">Bengaluru</span>
          </div>
          <div className="hidden truncate text-xs text-teal-100/70 sm:block">
            Bengaluru&apos;s Lakes, From Space
          </div>
        </div>
      </a>

      <nav aria-label="Main" className="mx-auto hidden md:block">
        <ul className="flex items-center gap-1 rounded-full border border-teal-300/15 bg-ink-950/60 p-1">
          {NAV.map((item) => {
            const active = item === 'Map'
            return (
              <li key={item}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  disabled={!active}
                  title={active ? undefined : 'Coming in a later stage'}
                  className={
                    'rounded-full px-5 py-1.5 text-sm font-medium transition-colors ' +
                    (active
                      ? 'bg-accent-strong text-ink-950'
                      : 'text-teal-50/70 hover:text-white disabled:cursor-not-allowed')
                  }
                >
                  {item}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="ml-auto flex items-center gap-2 md:ml-0">
        <button
          type="button"
          disabled
          title="Login arrives in the auth stage"
          className="rounded-full border border-teal-300/40 px-3 py-1.5 whitespace-nowrap sm:px-4 text-sm font-medium text-teal-50 disabled:cursor-not-allowed disabled:opacity-80"
        >
          Login
        </button>
        <button
          type="button"
          disabled
          title="Sign up arrives in the auth stage"
          className="rounded-full bg-good px-3 py-1.5 whitespace-nowrap sm:px-4 text-sm font-semibold text-ink-950 disabled:cursor-not-allowed disabled:opacity-90"
        >
          Sign Up
        </button>
      </div>
    </header>
  )
}
