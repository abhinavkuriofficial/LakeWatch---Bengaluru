// Current weather from Open-Meteo (free, no key), cached for 30 minutes per lake.

export interface Weather {
  temperature: number
  humidity: number
  windKmh: number
  code: number
  observedAt: string
}

const TTL_MS = 30 * 60 * 1000
const memory = new Map<string, { at: number; data: Weather }>()

export async function getWeather(lakeId: string, [lng, lat]: [number, number], signal?: AbortSignal): Promise<Weather> {
  const key = `lw-weather-${lakeId}`
  const now = Date.now()
  const hit = memory.get(key) ?? JSON.parse(sessionStorage.getItem(key) ?? 'null')
  if (hit && now - hit.at < TTL_MS) return hit.data

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&wind_speed_unit=kmh&timezone=Asia%2FKolkata'
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Weather service replied ${res.status}`)
  const json = await res.json()
  const c = json.current
  const data: Weather = {
    temperature: c.temperature_2m,
    humidity: c.relative_humidity_2m,
    windKmh: c.wind_speed_10m,
    code: c.weather_code,
    observedAt: c.time,
  }
  const entry = { at: now, data }
  memory.set(key, entry)
  try {
    sessionStorage.setItem(key, JSON.stringify(entry))
  } catch {
    /* storage full or blocked: memory cache is enough */
  }
  return data
}

/** WMO weather codes in plain words, with an emoji-free icon key. */
export function describeWeather(code: number): { label: string; icon: 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'storm' } {
  if (code === 0) return { label: 'Clear Sky', icon: 'sun' }
  if (code <= 2) return { label: 'Partly Cloudy', icon: 'partly' }
  if (code === 3) return { label: 'Cloudy', icon: 'cloud' }
  if (code === 45 || code === 48) return { label: 'Foggy', icon: 'fog' }
  if (code >= 95) return { label: 'Thunderstorm', icon: 'storm' }
  if (code >= 51) return { label: code >= 80 ? 'Rain Showers' : 'Rainy', icon: 'rain' }
  return { label: 'Cloudy', icon: 'cloud' }
}
