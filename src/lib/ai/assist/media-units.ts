// How much media a "read with AI" covers, for billing: audio is charged per
// started minute and PDFs per page (images count one each). Pure: reads the
// container headers only, never decodes the media.

/** Billed minutes: every started minute counts, at least one. */
export function billedMinutes(seconds: number | null | undefined): number {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return 1
  return Math.max(1, Math.ceil(seconds / 60))
}

const u32le = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)) + b[i + 3] * 0x1000000
const u32be = (b: Uint8Array, i: number) => b[i] * 0x1000000 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3])
const u64le = (b: Uint8Array, i: number) => u32le(b, i) + u32le(b, i + 4) * 0x100000000
const u64be = (b: Uint8Array, i: number) => u32be(b, i) * 0x100000000 + u32be(b, i + 4)

function indexOf(b: Uint8Array, needle: string, from = 0, last = false): number {
  const n = Array.from(needle, (c) => c.charCodeAt(0))
  const match = (i: number) => n.every((c, k) => b[i + k] === c)
  if (last) {
    for (let i = b.length - n.length; i >= from; i--) if (match(i)) return i
  } else {
    for (let i = from; i <= b.length - n.length; i++) if (match(i)) return i
  }
  return -1
}

/** Ogg (Opus or Vorbis, WhatsApp and Telegram voice notes): last page's granule position. */
function oggSeconds(b: Uint8Array): number | null {
  if (indexOf(b, 'OggS') !== 0) return null
  const lastPage = indexOf(b, 'OggS', 0, true)
  if (lastPage < 0 || lastPage + 14 > b.length) return null
  const granule = u64le(b, lastPage + 6)
  const opus = indexOf(b, 'OpusHead')
  if (opus >= 0 && opus + 12 <= b.length) {
    const preSkip = b[opus + 10] | (b[opus + 11] << 8)
    return Math.max(0, granule - preSkip) / 48_000
  }
  const vorbis = indexOf(b, '\x01vorbis')
  if (vorbis >= 0 && vorbis + 16 <= b.length) {
    const rate = u32le(b, vorbis + 12)
    return rate > 0 ? granule / rate : null
  }
  return null
}

/** MP4 / M4A (Instagram and Messenger audio): the movie header's duration. */
function mp4Seconds(b: Uint8Array): number | null {
  const mvhd = indexOf(b, 'mvhd')
  if (mvhd < 0) return null
  const v = mvhd + 4
  if (b[v] === 1) {
    if (v + 32 > b.length) return null
    const scale = u32be(b, v + 20)
    return scale > 0 ? u64be(b, v + 24) / scale : null
  }
  if (v + 20 > b.length) return null
  const scale = u32be(b, v + 12)
  return scale > 0 ? u32be(b, v + 16) / scale : null
}

/** WAV: data size over byte rate. */
function wavSeconds(b: Uint8Array): number | null {
  if (indexOf(b, 'RIFF') !== 0 || indexOf(b, 'WAVE') !== 8) return null
  const byteRate = u32le(b, 28)
  const data = indexOf(b, 'data', 12)
  return byteRate > 0 && data > 0 ? u32le(b, data + 4) / byteRate : null
}

/**
 * Length of a voice note in seconds, from its container, or null when the
 * format isn't one we can read (the caller falls back to the provider's figure).
 */
export function audioSeconds(bytes: Uint8Array): number | null {
  const s = oggSeconds(bytes) ?? mp4Seconds(bytes) ?? wavSeconds(bytes)
  return s !== null && Number.isFinite(s) && s > 0 && s < 24 * 3600 ? s : null
}

/**
 * Last resort: an estimate from the size at 32 kbps (voice notes are usually
 * 16–32 kbps, so this never overcharges a normal voice note).
 */
export function estimatedAudioSeconds(byteLength: number): number {
  return byteLength / 4000
}

/** Pages of a PDF, counted from its page objects (1 when they can't be read, e.g. compressed object streams). */
export function pdfPages(bytes: Uint8Array): number {
  const text = new TextDecoder('latin1').decode(bytes)
  const pages = text.match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0
  if (pages > 0) return Math.min(pages, 2000)
  let count = 0
  for (const m of text.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g)) {
    count = Math.max(count, Number(m[1] ?? m[2]))
  }
  return count > 0 ? Math.min(count, 2000) : 1
}
