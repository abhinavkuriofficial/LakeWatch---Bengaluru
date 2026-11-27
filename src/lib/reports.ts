import { REPORT_BUCKET, supabase } from './supabase'
import type { LakePhoto } from './photos'

/** Shrinks a phone photo to at most 1600 px wide and re-saves it as JPEG (keeps uploads small and strips location data). */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read this image'))), 'image/jpeg', quality),
  )
}

export async function submitReport(opts: { lakeId: string; userId: string; photo: File | null; note: string }) {
  if (!supabase) throw new Error('Reports are switched off in this copy of the app.')
  let photo_path: string | null = null
  if (opts.photo) {
    const blob = await compressImage(opts.photo)
    photo_path = `${opts.userId}/${crypto.randomUUID()}.jpg`
    const { error } = await supabase.storage.from(REPORT_BUCKET).upload(photo_path, blob, { contentType: 'image/jpeg' })
    if (error) throw new Error(`Photo upload failed: ${error.message}`)
  }
  const { error } = await supabase.from('reports').insert({
    lake_id: opts.lakeId,
    user_id: opts.userId,
    photo_path,
    note: opts.note.trim() || null,
  })
  if (error) throw new Error(`Saving the report failed: ${error.message}`)
}

/** Signed (temporary) links for files in the private report-photos bucket. */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (!supabase || paths.length === 0) return {}
  const { data } = await supabase.storage.from(REPORT_BUCKET).createSignedUrls(paths, 60 * 60)
  const out: Record<string, string> = {}
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl
  return out
}

/** Approved community photos for one lake, ready for the carousel. */
export async function getCommunityPhotos(lakeId: string): Promise<LakePhoto[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('reports')
    .select('photo_path, note, created_at')
    .eq('lake_id', lakeId)
    .eq('status', 'approved')
    .not('photo_path', 'is', null)
    .order('created_at', { ascending: false })
    .limit(6)
  if (error || !data?.length) return []
  const urls = await signedUrls(data.map((r) => r.photo_path as string))
  return data
    .filter((r) => urls[r.photo_path as string])
    .map((r) => {
      const url = urls[r.photo_path as string]
      const date = new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      return {
        url,
        thumb: url,
        title: r.note || `Community photo, ${date}`,
        author: `LakeWatch user, ${date}`,
        licence: 'Shared with LakeWatch',
        pageUrl: url,
        source: 'Community' as const,
      }
    })
}
