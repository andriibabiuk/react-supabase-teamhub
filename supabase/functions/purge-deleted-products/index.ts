import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { ApiError, fromPostgrestError, handleError, routeNotFound } from '../_shared/errors.ts'
import { fail, ok } from '../_shared/response.ts'
import { createServiceClient, type TypedSupabaseClient } from '../_shared/supabase.ts'

const PRODUCT_IMAGES_BUCKET = 'product-images'
const RETENTION_DAYS = 14
const BATCH_SIZE = 100
const TIME_BUDGET_MS = 100_000

const encoder = new TextEncoder()

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

async function secretsMatch(provided: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(provided), sha256(expected)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

const requireCronSecret = createMiddleware(async (c, next) => {
  const expected = Deno.env.get('CRON_SECRET') ?? ''
  const provided = c.req.header('x-cron-secret') ?? ''
  if (!expected || !provided || !(await secretsMatch(provided, expected))) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid cron secret')
  }
  await next()
})

async function findExpiredProducts(supabase: TypedSupabaseClient, cutoff: string) {
  const { data, error } = await supabase
    .from('products')
    .select('id, image_path')
    .eq('status', 'deleted')
    .lt('deleted_at', cutoff)
    .order('deleted_at')
    .order('id')
    .limit(BATCH_SIZE)
  if (error) throw fromPostgrestError(error, 'Product')
  return data
}

async function findImagesInUse(supabase: TypedSupabaseClient, paths: string[], cutoff: string) {
  if (paths.length === 0) return new Set<string>()
  const { data, error } = await supabase
    .from('products')
    .select('image_path')
    .in('image_path', paths)
    .or(`status.neq.deleted,deleted_at.gte."${cutoff}"`)
  if (error) throw fromPostgrestError(error, 'Product')
  return new Set(data.map((row) => row.image_path).filter((path): path is string => Boolean(path)))
}

async function removeImages(supabase: TypedSupabaseClient, paths: string[]) {
  if (paths.length === 0) return 0
  const { data, error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths)
  if (error) {
    console.error('Failed to remove product images', error)
    throw new ApiError(500, 'STORAGE_ERROR', 'Failed to remove product images')
  }
  return data.length
}

async function deleteProducts(supabase: TypedSupabaseClient, ids: string[], cutoff: string) {
  const { error, count } = await supabase
    .from('products')
    .delete({ count: 'exact' })
    .in('id', ids)
    .eq('status', 'deleted')
    .lt('deleted_at', cutoff)
  if (error) throw fromPostgrestError(error, 'Product')
  return count ?? 0
}

async function purgeDeletedProducts() {
  const supabase = createServiceClient()
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString()
  const startedAt = Date.now()
  let removedProducts = 0
  let removedImages = 0

  while (Date.now() - startedAt < TIME_BUDGET_MS) {
    const expired = await findExpiredProducts(supabase, cutoff)
    if (expired.length === 0) break

    const paths = [...new Set(expired.map((p) => p.image_path).filter((path): path is string => Boolean(path)))]
    const inUse = await findImagesInUse(supabase, paths, cutoff)
    removedImages += await removeImages(
      supabase,
      paths.filter((path) => !inUse.has(path)),
    )

    const deleted = await deleteProducts(
      supabase,
      expired.map((p) => p.id),
      cutoff,
    )
    removedProducts += deleted
    if (deleted === 0 || expired.length < BATCH_SIZE) break
  }

  return ok({ removedProducts, removedImages })
}

const app = new Hono().basePath('/purge-deleted-products')

app.onError(handleError)
app.notFound(routeNotFound)

app.post('/', requireCronSecret, purgeDeletedProducts)
app.all('/', () => fail(405, 'METHOD_NOT_ALLOWED', 'Only POST is allowed'))

export default { fetch: app.fetch }
