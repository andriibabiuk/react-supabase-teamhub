import {
  isProductImageType,
  MAX_ORIGINAL_IMAGE_SIZE_BYTES,
  MAX_ORIGINAL_IMAGE_SIZE_MEGABYTES,
} from '@/features/products/product-schemas'

const MAX_SIDE_PIXELS = 1600
const SKIP_COMPRESSION_BYTES = 300 * 1024
const QUALITY = 0.8

async function decodeImage(file: File) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image could not be read. The file may be damaged. Choose another one.')
  }
}

function drawScaled(bitmap: ImageBitmap) {
  const scale = Math.min(1, MAX_SIDE_PIXELS / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser could not prepare the image. Try again.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return { canvas, context }
}

function encode(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY))
}

async function encodeWebpOrJpeg(bitmap: ImageBitmap) {
  const { canvas, context } = drawScaled(bitmap)
  const webp = await encode(canvas, 'image/webp')
  if (webp?.type === 'image/webp') return webp
  context.globalCompositeOperation = 'destination-over'
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  const jpeg = await encode(canvas, 'image/jpeg')
  if (!jpeg) throw new Error('This browser could not prepare the image. Try again.')
  return jpeg
}

export async function prepareProductImage(file: File) {
  if (!isProductImageType(file.type)) throw new Error('Image must be a JPG, PNG or WebP file')
  if (file.size > MAX_ORIGINAL_IMAGE_SIZE_BYTES) {
    throw new Error(`Image must be ${MAX_ORIGINAL_IMAGE_SIZE_MEGABYTES} MB or smaller`)
  }
  const bitmap = await decodeImage(file)
  try {
    const fitsMaxSide = Math.max(bitmap.width, bitmap.height) <= MAX_SIDE_PIXELS
    if (fitsMaxSide && file.size <= SKIP_COMPRESSION_BYTES) return file
    const compressed = await encodeWebpOrJpeg(bitmap)
    if (fitsMaxSide && compressed.size >= file.size) return file
    return new File([compressed], file.name, { type: compressed.type })
  } finally {
    bitmap.close()
  }
}
