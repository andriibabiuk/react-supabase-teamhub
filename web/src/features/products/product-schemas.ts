import { z } from 'zod'

const MAX_TITLE_LENGTH = 200
const MAX_DESCRIPTION_LENGTH = 5000
const BYTES_PER_MEGABYTE = 1024 * 1024
const MAX_IMAGE_SIZE_MEGABYTES = 5
export const MAX_ORIGINAL_IMAGE_SIZE_MEGABYTES = 20

const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MEGABYTES * BYTES_PER_MEGABYTE
export const MAX_ORIGINAL_IMAGE_SIZE_BYTES = MAX_ORIGINAL_IMAGE_SIZE_MEGABYTES * BYTES_PER_MEGABYTE

export const PRODUCT_IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const

type ProductImageType = keyof typeof PRODUCT_IMAGE_EXTENSIONS

export const PRODUCT_IMAGE_ACCEPT = Object.keys(PRODUCT_IMAGE_EXTENSIONS).join(',')

export function isProductImageType(type: string): type is ProductImageType {
  return Object.hasOwn(PRODUCT_IMAGE_EXTENSIONS, type)
}

const imageFileSchema = z
  .instanceof(File)
  .refine(
    (file) => file.size <= MAX_IMAGE_SIZE_BYTES,
    `Image is larger than ${MAX_IMAGE_SIZE_MEGABYTES} MB even after compression. Choose a smaller one.`,
  )

export const productFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(MAX_TITLE_LENGTH, `Title must be at most ${MAX_TITLE_LENGTH} characters`),
  description: z
    .string()
    .trim()
    .max(MAX_DESCRIPTION_LENGTH, `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`),
  imageFile: imageFileSchema.nullable(),
  keepCurrentImage: z.boolean(),
})

export type ProductFormValues = z.infer<typeof productFormSchema>
