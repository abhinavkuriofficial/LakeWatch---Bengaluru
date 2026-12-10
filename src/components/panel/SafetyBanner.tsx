import { useState, type FormEvent } from 'react'
import type { Lake } from '../../types'
import { LANGS, setLang, useLang } from '../../lib/lang'
import { SAFETY_COLOUR, SAFETY_HEADLINE, SAFETY_LABEL, UI, safetyLevel, safetyReason, safetyTips } from '../../lib/safety'
import { signUpForAlerts, type SignupResult } from '../../lib/alerts'

function WarnIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 2 20h20L12 3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M12 10v4.5M12 17.2v.3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function CheckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="m8 12.5 2.7 2.7L16.5 9.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function LangSwitch() {
  const lang = useLang()
  return (
    <div role="group" aria-label="Language" className="flex shrink-0 gap-0.5 rounded-full border border-white/15 bg-ink-950/50 p-0.5">
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          title={l.name}
          aria-label={l.name}
          aria-pressed={lang === l.id}
          onClick={() => setLang(l.id)}
          className={
            'min-w-7 rounded-full px-2 py-0.5 text-xs font-semibold ' +
            (lang === l.id ? 'bg-white text-ink-950' : 'text-teal-50/75 hover:text-white')
          }
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}

/** Public safety status, "what this means for you" tips, and the "alert me" form, at the top of the lake panel. */
export function SafetyBanner({ lake }: { lake: Lake }) {
  const lang = useLang()
  const level = safetyLevel(lake)
  const colour = SAFETY_COLOUR[level]
  const tips = safetyTips(lake, lang)

  return (
    <section
      aria-label={`Safety: ${SAFETY_LABEL[level].en}`}
      lang={lang}
      className="rounded-2xl border p-4"
      style={{ borderColor: `${colour}66`, background: `linear-gradient(180deg, ${colour}24, ${colour}0d)` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5" style={{ color: colour }}>
          <span className="mt-0.5 shrink-0">{level === 'safe' ? <CheckIcon size={22} /> : <WarnIcon size={22} />}</span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider uppercase">{SAFETY_LABEL[level][lang]}</p>
            <h3 className="font-display text-lg leading-tight font-bold text-white">{SAFETY_HEADLINE[level][lang]}</h3>
          </div>
        </div>
        <LangSwitch />
      </div>

      <p className="mt-2 text-sm text-teal-50/80">
        <span className="font-semibold text-teal-50">{UI.why[lang]}:</span> {safetyReason(lake, lang)}
      </p>

      <h4 className="mt-3 text-xs font-semibold tracking-wide text-teal-50/70 uppercase">{UI.meaning[lang]}</h4>
      <ul className="mt-1.5 space-y-1.5 text-sm leading-snug text-white">
        {tips.map((t) => (
          <li key={t} className="flex gap-2">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: colour }} aria-hidden="true" />
            {t}
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[11px] leading-snug text-teal-50/60">
        {lake.is_sample && <strong className="text-amber-200">{UI.sample[lang]} </strong>}
        {UI.disclaimer[lang]}
      </p>

      <AlertForm lake={lake} />
    </section>
  )
}

function AlertForm({ lake }: { lake: Lake }) {
  const lang = useLang()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SignupResult | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setResult(await signUpForAlerts({ lakeId: lake.id, email, lang, status: safetyLevel(lake) }))
    setBusy(false)
  }

  const message =
    result === 'ok' ? UI.done : result === 'already' ? UI.already : result === 'invalid' ? UI.invalid : result === 'off' ? UI.off : result === 'failed' ? UI.failed : null
  const good = result === 'ok' || result === 'already'

  return (
    <div className="mt-4 border-t border-white/10 pt-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        {UI.alertTitle[lang]}
      </p>
      <p className="text-xs text-teal-50/65">{UI.alertBody[lang]}</p>
      {result === 'ok' ? null : (
        <form onSubmit={submit} className="mt-2 flex gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setResult(null)
            }}
            placeholder={UI.email[lang]}
            aria-label={UI.email[lang]}
            autoComplete="email"
            className="min-w-0 flex-1 rounded-full border border-teal-300/20 bg-ink-950/60 px-3.5 py-1.5 text-sm text-white placeholder:text-teal-50/45 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="shrink-0 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-ink-950 hover:brightness-95 disabled:opacity-60"
          >
            {busy ? UI.saving[lang] : UI.alertMe[lang]}
          </button>
        </form>
      )}
      {message && (
        <p role="status" className={'mt-1.5 text-xs ' + (good ? 'text-green-300' : 'text-amber-200')}>
          {message[lang]}
        </p>
      )}
      <p className="mt-1 text-[11px] text-teal-50/45">{UI.privacy[lang]}</p>
    </div>
  )
}
