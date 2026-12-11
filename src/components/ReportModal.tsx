import { useEffect, useState, type FormEvent } from 'react'
import type { Lake } from '../types'
import { useAuth } from '../auth/AuthProvider'
import { submitReport } from '../lib/reports'
import { Modal, inputClass, primaryButton } from './Modal'

interface Props {
  lake: Lake
  onClose: () => void
}

const MAX_NOTE = 500

export function ReportModal({ lake, onClose }: Props) {
  const { user } = useAuth()
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const pick = (file: File | undefined) => {
    setError(null)
    if (!file) return
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setError('Please choose a photo (JPG, PNG or WebP).')
    if (file.size > 20 * 1024 * 1024) return setError('That photo is over 20 MB. Please pick a smaller one.')
    setPhoto(file)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!photo && !note.trim()) return setError('Add a photo or a short note (or both).')
    setBusy(true)
    setError(null)
    try {
      await submitReport({ lakeId: lake.id, userId: user.id, photo, note })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Modal title="Thank you!" onClose={onClose}>
        <p className="text-sm leading-relaxed text-teal-50/85">
          Your report for <strong>{lake.name}</strong> was sent. Our team checks every report first, so it will appear
          on the lake page once it is approved.
        </p>
        <button type="button" onClick={onClose} className={primaryButton + ' mt-5'}>
          Back to the map
        </button>
      </Modal>
    )
  }

  return (
    <Modal title={`Report on ${lake.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="flex items-center gap-1.5 text-xs text-teal-50/65">
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          Pinned to {lake.name}, {lake.locality}
        </p>

        <label className="block cursor-pointer">
          <span className="mb-1 block text-xs text-teal-50/70">Photo</span>
          <div className="relative grid aspect-[16/9] max-h-[34vh] w-full place-items-center overflow-hidden rounded-xl border border-dashed border-teal-200/30 bg-ink-950/50 text-sm text-teal-50/60 hover:border-accent">
            {preview ? (
              <img src={preview} alt="Your chosen photo" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 p-4 text-center">
                <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" className="text-accent">
                  <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  <circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
                Tap to take or choose a photo
              </span>
            )}
          </div>
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>

        <label className="block">
          <span className="mb-1 flex justify-between text-xs text-teal-50/70">
            <span>What did you see? (optional)</span>
            <span>
              {note.length}/{MAX_NOTE}
            </span>
          </span>
          <textarea
            rows={3}
            maxLength={MAX_NOTE}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="For example: foam near the inlet, dead fish, new fencing, birds are back…"
            className={inputClass + ' resize-none'}
          />
        </label>

        {error && <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Sending…' : 'Send report'}
        </button>
        <p className="text-center text-[11px] text-teal-50/50">
          Reports are checked by a moderator before anyone else can see them. To stop misuse, your account email, IP address and device are saved with the report (only admins can see them).
        </p>
      </form>
    </Modal>
  )
}
