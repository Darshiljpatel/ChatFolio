import { safeImageUrl } from '../blocks'
import type { Block } from '../blocks'

export type ImageBudget = { count: number; bytes: number }

const maxImages = 40
const maxImageChars = 1_800_000
const maxTotalChars = 12_000_000
const maxCanvasPixels = 4_000_000
const maxEmbedDimension = 1600

function pickCandidateSrc(image: HTMLImageElement): string {
  const direct = image.currentSrc || image.src || image.getAttribute('data-src') || ''
  if (direct) return direct
  const srcset = image.getAttribute('srcset')
  if (!srcset) return ''
  const first = srcset.split(',').at(-1)?.trim().split(/\s+/)[0]
  return first ?? ''
}

function encodeCanvas(image: HTMLImageElement, maxWidth: number): string | undefined {
  const naturalW = image.naturalWidth
  const naturalH = image.naturalHeight
  if (!naturalW || !naturalH || naturalW * naturalH > maxCanvasPixels) return undefined
  const scale = Math.min(1, maxWidth / Math.max(naturalW, naturalH))
  const width = Math.max(1, Math.round(naturalW * scale))
  const height = Math.max(1, Math.round(naturalH * scale))
  const canvas = image.ownerDocument.createElement('canvas')
  canvas.width = width
  canvas.height = height
  try {
    const context = canvas.getContext('2d')
    if (!context) return undefined
    context.drawImage(image, 0, 0, width, height)
    const png = canvas.toDataURL('image/png')
    if (png.startsWith('data:image/png;base64,') && png.length <= maxImageChars) return png
    const jpeg = canvas.toDataURL('image/jpeg', 0.85)
    if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= maxImageChars) return jpeg
    return undefined
  } catch {
    return undefined
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

export function captureImage(image: HTMLImageElement, budget: ImageBudget): Block {
  const alt = (image.alt || image.getAttribute('title') || '').trim().slice(0, 500) || 'Conversation image'
  const missing: Block = { kind: 'image', alt }
  const src = pickCandidateSrc(image)
  if (!src || budget.count >= maxImages) return missing

  const isDataRaster = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(src)
  const remoteUrl = isDataRaster ? undefined : safeImageUrl(src, image.baseURI)

  // Try local canvas capture first so same-origin/CORS images embed offline without extra requests.
  if (image.complete && image.naturalWidth && image.naturalHeight && (isDataRaster || remoteUrl)) {
    const data = encodeCanvas(image, maxEmbedDimension)
    if (data && budget.bytes + data.length <= maxTotalChars) {
      budget.bytes += data.length
      budget.count += 1
      return { kind: 'image', alt, src: data }
    }
  }

  // For cross-origin HTTPS images (e.g. web search thumbnails where canvas is tainted by CORS),
  // keep the sanitized HTTPS URL so the workspace & print view render it directly with no-referrer.
  if (remoteUrl) {
    budget.count += 1
    return { kind: 'image', alt, src: remoteUrl }
  }

  return missing
}
