import { z } from 'zod'
import type { ConstraintMessages } from '../_shared/errors.ts'

const PRODUCT_STATUSES = ['draft', 'active', 'deleted'] as const

export const PRODUCT_CONSTRAINT_MESSAGES: ConstraintMessages = {
  products_image_path_check: 'imagePath must point to a file inside your team folder: {teamId}/{file}',
  products_image_path_length_check: 'imagePath must be at most 500 characters',
  products_title_check: 'Title must be between 1 and 200 characters',
  products_description_check: 'Description must be at most 5000 characters',
}

export const idSchema = z.guid('Invalid id')

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value)
const optionalParam = <T extends z.ZodType>(schema: T) => z.preprocess(emptyToUndefined, schema.optional())

const dateOrDateTime = z.union([z.iso.date(), z.iso.datetime({ offset: true })], {
  error: 'Must be a date (YYYY-MM-DD) or an ISO 8601 date-time',
})

export const isDateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

const title = z
  .string({ error: 'title must be a string' })
  .trim()
  .min(1, 'Title is required')
  .max(200, 'Title must be at most 200 characters')

const description = z
  .string({ error: 'description must be a string or null' })
  .trim()
  .max(5000, 'Description must be at most 5000 characters')
  .transform((value) => value || null)
  .nullable()

const IMAGE_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.(jpg|jpeg|png|webp)$/i

const imagePath = z
  .string({ error: 'imagePath must be a string or null' })
  .trim()
  .max(500, 'imagePath must be at most 500 characters')
  .regex(IMAGE_PATH_PATTERN, 'imagePath must look like {teamId}/{name}.jpg, .jpeg, .png or .webp')
  .nullable()

export const createProductSchema = z.strictObject({
  title,
  description: description.optional(),
  imagePath: imagePath.optional(),
})

const updatedAt = z.iso.datetime({
  offset: true,
  error: 'updatedAt must be the ISO 8601 date-time returned with the product',
})

export const updateProductSchema = z
  .strictObject({
    updatedAt,
    title: title.optional(),
    description: description.optional(),
    imagePath: imagePath.optional(),
  })
  .refine(
    (v) => v.title !== undefined || v.description !== undefined || v.imagePath !== undefined,
    'Provide at least one of: title, description, imagePath',
  )

export const publishProductSchema = z.strictObject({ updatedAt })

export const productListQuerySchema = z
  .object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1, 'page must be >= 1').default(1)),
    pageSize: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1, 'pageSize must be >= 1').max(50, 'pageSize must be <= 50').default(10),
    ),
    status: optionalParam(z.enum(PRODUCT_STATUSES, { error: `status must be one of: ${PRODUCT_STATUSES.join(', ')}` })),
    createdFrom: optionalParam(dateOrDateTime),
    createdTo: optionalParam(dateOrDateTime),
    createdBy: optionalParam(z.guid('createdBy must be a valid id')),
    search: optionalParam(z.string().trim().min(1).max(200, 'search must be at most 200 characters')),
  })
  .refine(
    (q) => !q.createdFrom || !q.createdTo || Date.parse(q.createdFrom) <= Date.parse(q.createdTo),
    { message: 'createdFrom must be before or equal to createdTo', path: ['createdFrom'] },
  )

export type ProductListQuery = z.output<typeof productListQuerySchema>
