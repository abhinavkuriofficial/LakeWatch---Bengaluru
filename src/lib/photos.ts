// Lake photos from Wikimedia Commons, found by location (geosearch).
// Every photo carries its author and licence so we can credit it on screen.
// User-uploaded photos (after moderation) will be mixed in during the auth stage.

export interface LakePhoto {
  url: string
  thumb: string
  title: string
  author: string
  licence: string
  pageUrl: string
  source: 'Wikimedia Commons' | 'Community'
}

const cache = new Map<string, LakePhoto[]>()

const stripHtml = (html: string) => {
  const div = document.createElement('div')
  div.innerHTML = html
  return (div.textContent ?? '').replace(/\s+/g, ' ').trim()
}

async function queryCommons(extra: Record<string, string>, signal?: AbortSignal) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '900',
    ...extra,
  })
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { signal })
  if (!res.ok) throw new Error(`Wikimedia Commons replied ${res.status}`)
  const json = await res.json()
  const pages: { title: string; index?: number; imageinfo?: ImageInfo[] }[] = Object.values(json.query?.pages ?? {})
  return pages
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({ title: p.title, info: p.imageinfo?.[0] }))
}

interface ImageInfo {
  url: string
  thumburl?: string
  descriptionurl: string
  mime: string
  extmetadata?: Record<string, { value: string }>
}

export async function getLakePhotos(
  lakeId: string,
  lakeName: string,
  [lng, lat]: [number, number],
  signal?: AbortSignal,
): Promise<LakePhoto[]> {
  const cached = cache.get(lakeId)
  if (cached) return cached

  const firstWord = lakeName.split(' ')[0].toLowerCase()
  const isImage = (p: { info?: ImageInfo }): p is { title: string; info: ImageInfo } =>
    !!p.info && /image\/(jpeg|png|webp)/.test(p.info.mime)

  // 1) Photos whose file name mentions the lake (by name search).
  const byName = (
    await queryCommons(
      { generator: 'search', gsrsearch: `"${lakeName}" filetype:bitmap`, gsrnamespace: '6', gsrlimit: '15' },
      signal,
    )
  )
    .filter(isImage)
    .filter((p) => p.title.toLowerCase().includes(firstWord))

  // 2) If that finds too little, photos taken near the lake whose name says lake/tank/kere.
  let picked = byName
  if (picked.length < 2) {
    const nearby = (
      await queryCommons(
        { generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: '900', ggsnamespace: '6', ggslimit: '20' },
        signal,
      )
    )
      .filter(isImage)
      .filter((p) => new RegExp(`${firstWord}|lake|tank|kere`, 'i').test(p.title))
    const seen = new Set(picked.map((p) => p.title))
    picked = [...picked, ...nearby.filter((p) => !seen.has(p.title))]
  }

  const photos = picked
    .slice(0, 6)
    .map(({ title, info }): LakePhoto => {
      const m = info.extmetadata ?? {}
      return {
        url: info.thumburl ?? info.url,
        thumb: info.thumburl ?? info.url,
        title: stripHtml(m.ObjectName?.value ?? title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '')),
        author: stripHtml(m.Artist?.value ?? 'Unknown author').slice(0, 60),
        licence: stripHtml(m.LicenseShortName?.value ?? 'See source'),
        pageUrl: info.descriptionurl,
        source: 'Wikimedia Commons',
      }
    })

  cache.set(lakeId, photos)
  return photos
}
