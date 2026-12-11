// DEMO ONLY: fake citizen reports kept in the browser (localStorage).
// Nothing here touches Supabase. See README "Citizen photo reports (demo)" for the real design.
import { LAKES } from '../data/lakes'

export type ReportCategory = 'Garbage' | 'Foam' | 'Encroachment'
export const CATEGORIES: ReportCategory[] = ['Garbage', 'Foam', 'Encroachment']
export const CATEGORY_COLOUR: Record<ReportCategory, string> = {
  Garbage: '#f59e0b',
  Foam: '#e5e7eb',
  Encroachment: '#ef4444',
}
const CATEGORY_ICON: Record<ReportCategory, string> = { Garbage: '🗑️', Foam: '🫧', Encroachment: '🚧' }
export const categoryIcon = (c: ReportCategory) => CATEGORY_ICON[c]

export interface DemoUser {
  /** In the real app this is the Supabase Auth user id (auth.users.id). */
  id: string
  name: string
  email: string
}

export interface DemoReport {
  id: string
  lakeId: string
  category: ReportCategory
  description: string
  /** data: URL (uploaded or placeholder picture) */
  photo: string
  /** [lng, lat] where the report is pinned */
  position: [number, number]
  uploadedBy: DemoUser
  createdAt: string
  /** IP address the upload came from (real app: read on the server from the request) */
  ip?: string
  /** Browser and system, e.g. "Chrome on Android" */
  device?: string
  isSeed?: boolean
}

/** Coloured placeholder picture so the demo needs no real photos. */
function placeholder(category: ReportCategory, label: string): string {
  const bg = { Garbage: '#4a3410', Foam: '#3b4a55', Encroachment: '#4a1616' }[category]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#0b1f1a"/></linearGradient></defs>
<rect width="640" height="400" fill="url(#g)"/>
<text x="320" y="190" font-size="110" text-anchor="middle">${CATEGORY_ICON[category]}</text>
<text x="320" y="290" font-size="30" font-family="sans-serif" fill="#ffffffcc" text-anchor="middle">${label}</text>
<text x="320" y="335" font-size="20" font-family="sans-serif" fill="#ffffff80" text-anchor="middle">DEMO PLACEHOLDER PHOTO</text>
</svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

const FAKE_USERS: DemoUser[] = [
  { id: 'u-1001', name: 'Priya Raman', email: 'priya.r@example.com' },
  { id: 'u-1002', name: 'Rahul Gowda', email: 'rahul.g@example.com' },
  { id: 'u-1003', name: 'Ananya Shetty', email: 'ananya.s@example.com' },
  { id: 'u-1004', name: 'Mohammed Irfan', email: 'irfan.m@example.com' },
  { id: 'u-1005', name: 'Kavya N', email: 'kavya.n@example.com' },
]

const centre = (id: string): [number, number] => LAKES.find((l) => l.id === id)?.centroid ?? [77.5946, 12.9716]
const jitter = ([lng, lat]: [number, number], i: number): [number, number] => [lng + ((i % 3) - 1) * 0.0025, lat + ((i % 2) - 0.5) * 0.003]
const daysAgo = (d: number, h = 10) => new Date(Date.now() - d * 86400000 - h * 3600000).toISOString()

const SEED_RAW: [string, ReportCategory, string, number, number][] = [
  ['bellandur', 'Foam', 'Thick white foam spilling onto the road near the bridge again.', 1, 0],
  ['varthur', 'Foam', 'Foam flying into houses with the wind, strong smell.', 2, 3],
  ['ulsoor', 'Garbage', 'Plastic bottles and flower waste dumped near the steps.', 3, 1],
  ['hebbal', 'Encroachment', 'New wall coming up on the lake buffer zone, north side.', 4, 2],
  ['agara', 'Garbage', 'Construction debris dumped at the edge of the lake.', 5, 4],
  ['madiwala', 'Encroachment', 'Fencing pushed inside the lake boundary near the park.', 7, 0],
  ['jakkur', 'Garbage', 'Garbage bags floating near the inlet drain.', 9, 1],
  ['hulimavu', 'Encroachment', 'Lake bed looks dry, trucks parked on it.', 12, 3],
]

export const SEED_REPORTS: DemoReport[] = SEED_RAW.map(([lakeId, category, description, d, u], i) => ({
  id: `seed-${i + 1}`,
  lakeId,
  category,
  description,
  photo: placeholder(category, LAKES.find((l) => l.id === lakeId)?.name ?? lakeId),
  position: jitter(centre(lakeId), i),
  uploadedBy: FAKE_USERS[u],
  createdAt: daysAgo(d, i * 2),
  ip: `203.0.113.${17 + i * 23}`,
  device: ['Chrome on Android', 'Safari on iPhone', 'Chrome on Windows', 'Firefox on Android'][i % 4],
  isSeed: true,
}))

const KEY = 'lakewatch-demo-reports'
const USER_KEY = 'lakewatch-demo-user'

export function loadMyReports(): DemoReport[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as DemoReport[]
  } catch {
    return []
  }
}
export function saveMyReports(list: DemoReport[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // Browser storage full (big photos): keep it in memory only for this visit.
  }
}
export function loadDemoUser(): DemoUser | null {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as DemoUser | null
  } catch {
    return null
  }
}
export function saveDemoUser(u: DemoUser | null) {
  try {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u))
    else localStorage.removeItem(USER_KEY)
  } catch {
    /* ignore */
  }
}

export { centre as lakeCentre }

/** Shrinks a photo and returns it as a data: URL small enough for localStorage. */
export async function photoToDataUrl(file: File, maxSide = 800): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.7)
}

/** "Chrome on Android" style label from the browser's user agent. */
export function deviceLabel(ua = navigator.userAgent): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown system'
  return `${browser} on ${os}`
}

/** Public IP of this visitor. Demo: asks a free lookup service; if that is blocked, a sample IP marked as such. */
export async function lookupIp(): Promise<string> {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 3000)
    const res = await fetch('https://api.ipify.org?format=json', { signal: ctrl.signal })
    clearTimeout(t)
    const j = (await res.json()) as { ip?: string }
    if (j.ip) return j.ip
  } catch {
    /* blocked or offline */
  }
  return `203.0.113.${Math.floor(Math.random() * 250) + 2} (sample)`
}
