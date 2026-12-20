import type { Block } from '../blocks'

export type ImageBudget = { count: number; bytes: number }

export function captureImage(image: HTMLImageElement, budget: ImageBudget): Block {
  const alt = image.alt.trim().slice(0, 500) || 'Conversation image'
  const missing: Block = { kind: 'image', alt }
  const src = image.currentSrc || image.src
  if (budget.count >= 12 || !image.complete || !image.naturalWidth || !image.naturalHeight ||
    image.naturalWidth * image.naturalHeight > 4_000_000) return missing

  try {
    const url = new URL(src)
    const safeRaster = /^data:image\/(?:png|jpeg|webp);base64,/i.test(src) ||
      (url.protocol === 'https:' && /\.(png|jpe?g|webp)$/i.test(url.pathname))
    if (!safeRaster) return missing
    const canvas = image.ownerDocument.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    try {
      const context = canvas.getContext('2d')
      if (!context) return missing
      context.drawImage(image, 0, 0)
      const data = canvas.toDataURL('image/png')
      if (!data.startsWith('data:image/png;base64,') || data.length > 600_000 || budget.bytes + data.length > 2_000_000) return missing
      budget.bytes += data.length
      budget.count += 1
      return { kind: 'image', alt, src: data }
    } finally {
      canvas.width = 0
      canvas.height = 0
    }
  } catch { return missing }
}
