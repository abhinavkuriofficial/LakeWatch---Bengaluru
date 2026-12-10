import { useSyncExternalStore } from 'react'

// The language chosen for public safety text (English, Hindi, Kannada).
// Remembered in the browser so the choice sticks between visits.

export type Lang = 'en' | 'hi' | 'kn'
export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: 'en', label: 'EN', name: 'English' },
  { id: 'hi', label: 'हि', name: 'हिंदी' },
  { id: 'kn', label: 'ಕ', name: 'ಕನ್ನಡ' },
]

const KEY = 'lw-lang'
const listeners = new Set<() => void>()

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'en' || v === 'hi' || v === 'kn') return v
  } catch {
    /* storage blocked */
  }
  return 'en'
}

let current: Lang = typeof window === 'undefined' ? 'en' : read()

export function setLang(lang: Lang) {
  current = lang
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    /* storage blocked: choice lasts for this visit only */
  }
  listeners.forEach((l) => l())
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
    () => 'en',
  )
}
