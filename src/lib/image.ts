import type { NoteImage } from '../shared/types'

/*
  Photos are shrunk in the browser before anything else happens: the model
  reads a 1100px JPEG perfectly well, and small images keep the workspace
  inside the localStorage budget and under the model's per-image size limit.
*/

const MAX_EDGE = 1100
const QUALITY = 0.68

type Drawable = ImageBitmap | HTMLImageElement

async function decode(file: File): Promise<Drawable> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file)
    } catch {
      /* fall through to the <img> path */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
}

export async function readPhoto(file: File): Promise<NoteImage> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.')
  const source = await decode(file)
  const width = 'width' in source ? source.width : 0
  const height = 'height' in source ? source.height : 0
  if (!width || !height) throw new Error('That image could not be read.')

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not read that image.')
  // JPEG has no transparency, so fill white first instead of getting black.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(source as CanvasImageSource, 0, 0, w, h)
  if ('close' in source) source.close()

  return {
    id: Math.random().toString(36).slice(2, 10),
    name: file.name || 'photo.jpg',
    dataUrl: canvas.toDataURL('image/jpeg', QUALITY),
    width: w,
    height: h,
  }
}

/** Read a batch of files, skipping any that fail. */
export async function readPhotos(files: File[], limit: number): Promise<NoteImage[]> {
  const images: NoteImage[] = []
  for (const file of files.slice(0, limit)) {
    try {
      images.push(await readPhoto(file))
    } catch {
      /* skip unreadable file */
    }
  }
  return images
}
