import { supabase } from '@/lib/supabase'
import { isProductImageType, PRODUCT_IMAGE_EXTENSIONS } from '@/features/products/product-schemas'

const PRODUCT_IMAGES_BUCKET = 'product-images'

export class ProductImageUploadError extends Error {
  constructor(message: string) {
    super(`Could not upload the image: ${message}`)
    this.name = 'ProductImageUploadError'
  }
}

export async function uploadProductImage(teamId: string, file: File) {
  if (!isProductImageType(file.type)) throw new ProductImageUploadError('unsupported file type')
  const imagePath = `${teamId}/${crypto.randomUUID()}.${PRODUCT_IMAGE_EXTENSIONS[file.type]}`
  const { error } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(imagePath, file, { contentType: file.type, upsert: false })
  if (error) throw new ProductImageUploadError(error.message)
  return imagePath
}

export async function removeProductImage(imagePath: string) {
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([imagePath])
  if (error) console.error('Failed to remove product image', imagePath, error)
}
