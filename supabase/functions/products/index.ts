import { Hono, type Context } from 'hono'
import type { PostgrestError } from '@supabase/supabase-js'
import { cors } from '../_shared/cors.ts'
import { requireAuth, type AppEnv } from '../_shared/auth.ts'
import { ApiError, fromPostgrestError, handleError, notFound, routeNotFound } from '../_shared/errors.ts'
import { ok } from '../_shared/response.ts'
import { parse, parseJsonBody } from '../_shared/validation.ts'
import type { TypedSupabaseClient } from '../_shared/supabase.ts'
import type { Enums, TablesUpdate } from '../_shared/database.types.ts'
import {
  createProductSchema,
  PRODUCT_CONSTRAINT_MESSAGES,
  idSchema,
  isDateOnly,
  type ProductListQuery,
  productListQuerySchema,
  publishProductSchema,
  updateProductSchema,
} from './schemas.ts'
import { createSignedImageUrls, removeImageIfUnreferenced } from './storage.ts'

const PRODUCT_COLUMNS =
  'id, team_id, title, description, image_path, status, created_by, created_at, updated_at, deleted_at, author:profiles(id, full_name, avatar_url)'

type ProductStatus = Enums<'product_status'>

type ProductRow = {
  id: string
  team_id: string
  title: string
  description: string | null
  image_path: string | null
  status: ProductStatus
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  author: { id: string; full_name: string | null; avatar_url: string | null } | null
}

const toProductDto = (p: ProductRow, imageUrls: Map<string, string>) => ({
  id: p.id,
  teamId: p.team_id,
  title: p.title,
  description: p.description,
  imagePath: p.image_path,
  imageUrl: p.image_path ? imageUrls.get(p.image_path) ?? null : null,
  status: p.status,
  createdBy: p.created_by,
  author: p.author ? { id: p.author.id, fullName: p.author.full_name, avatarUrl: p.author.avatar_url } : null,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  deletedAt: p.deleted_at,
})

const productError = (error: PostgrestError) => fromPostgrestError(error, 'Product', PRODUCT_CONSTRAINT_MESSAGES)

async function toProductDtos(supabase: TypedSupabaseClient, rows: ProductRow[]) {
  const imageUrls = await createSignedImageUrls(supabase, rows.map((r) => r.image_path))
  return rows.map((r) => toProductDto(r, imageUrls))
}

async function toProductResponse(supabase: TypedSupabaseClient, row: ProductRow) {
  const [dto] = await toProductDtos(supabase, [row])
  return dto
}

const nextDay = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

function buildListQuery(supabase: TypedSupabaseClient, q: ProductListQuery, head: boolean) {
  let query = q.search
    ? supabase.rpc('search_products', { p_search: q.search }, { count: 'exact', head }).select(PRODUCT_COLUMNS)
    : supabase.from('products').select(PRODUCT_COLUMNS, { count: 'exact', head })

  query = q.status ? query.eq('status', q.status) : query.neq('status', 'deleted')
  if (q.createdFrom) query = query.gte('created_at', q.createdFrom)
  if (q.createdTo) {
    query = isDateOnly(q.createdTo)
      ? query.lt('created_at', nextDay(q.createdTo))
      : query.lte('created_at', q.createdTo)
  }
  if (q.createdBy) query = query.eq('created_by', q.createdBy)

  return query
}

async function getCurrentTeamId(supabase: TypedSupabaseClient, userId: string): Promise<string> {
  const { data, error } = await supabase.from('profiles').select('team_id').eq('id', userId).maybeSingle()
  if (error) throw fromPostgrestError(error, 'Profile')
  if (!data?.team_id) throw new ApiError(403, 'NO_TEAM', 'Create or join a team before adding products')
  return data.team_id
}

async function getDraftState(supabase: TypedSupabaseClient, id: string) {
  const state = await getProductState(supabase, id)
  if (state.status !== 'draft') {
    throw new ApiError(400, 'PRODUCT_NOT_EDITABLE', 'Only draft products can be edited')
  }
  return state
}

async function getProductState(
  supabase: TypedSupabaseClient,
  id: string,
): Promise<{ status: ProductStatus; image_path: string | null }> {
  const { data, error } = await supabase.from('products').select('status, image_path').eq('id', id).maybeSingle()
  if (error) throw productError(error)
  if (!data) throw notFound('Product')
  return data
}

async function saveProduct(supabase: TypedSupabaseClient, id: string, patch: TablesUpdate<'products'>) {
  const { data, error } = await supabase.from('products').update(patch).eq('id', id).select(PRODUCT_COLUMNS).single()
  if (error) throw productError(error)
  return toProductResponse(supabase, data)
}

async function listProducts(c: Context<AppEnv>) {
  const q = parse(productListQuerySchema, c.req.query())
  const supabase = c.get('supabase')
  const offset = (q.page - 1) * q.pageSize

  const { data, count, error } = await buildListQuery(supabase, q, false)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + q.pageSize - 1)

  if (error) {
    if (error.code === 'PGRST103') {
      const { count: total, error: countError } = await buildListQuery(supabase, q, true)
      if (countError) throw productError(countError)
      return ok({ items: [], page: q.page, pageSize: q.pageSize, total: total ?? 0 })
    }
    throw productError(error)
  }

  return ok({
    items: await toProductDtos(supabase, data),
    page: q.page,
    pageSize: q.pageSize,
    total: count ?? 0,
  })
}

async function getProduct(c: Context<AppEnv>) {
  const id = parse(idSchema, c.req.param('id'))
  const supabase = c.get('supabase')
  const { data, error } = await supabase.from('products').select(PRODUCT_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw productError(error)
  if (!data) throw notFound('Product')
  return ok(await toProductResponse(supabase, data))
}

async function createProduct(c: Context<AppEnv>) {
  const body = await parseJsonBody(c, createProductSchema)
  const supabase = c.get('supabase')
  const user = c.get('user')
  const teamId = await getCurrentTeamId(supabase, user.id)

  const { data, error } = await supabase
    .from('products')
    .insert({
      team_id: teamId,
      created_by: user.id,
      title: body.title,
      description: body.description ?? null,
      image_path: body.imagePath ?? null,
    })
    .select(PRODUCT_COLUMNS)
    .single()

  if (error) throw productError(error)
  return ok(await toProductResponse(supabase, data), 201)
}

async function updateProduct(c: Context<AppEnv>) {
  const id = parse(idSchema, c.req.param('id'))
  const body = await parseJsonBody(c, updateProductSchema)
  const supabase = c.get('supabase')

  const current = await getDraftState(supabase, id)

  const patch: TablesUpdate<'products'> = {}
  if (body.title !== undefined) patch.title = body.title
  if (body.description !== undefined) patch.description = body.description
  if (body.imagePath !== undefined) patch.image_path = body.imagePath

  const { data, error } = await supabase
    .from('products')
    .update(patch)
    .eq('id', id)
    .eq('updated_at', body.updatedAt)
    .select(PRODUCT_COLUMNS)
    .maybeSingle()
  if (error) throw productError(error)
  if (!data) {
    await getDraftState(supabase, id)
    throw new ApiError(409, 'PRODUCT_CHANGED', 'Someone else changed this product. Load the latest version to edit it.')
  }

  if (current.image_path && current.image_path !== data.image_path) {
    await removeImageIfUnreferenced(supabase, current.image_path)
  }
  return ok(await toProductResponse(supabase, data))
}

async function publishProduct(c: Context<AppEnv>) {
  const id = parse(idSchema, c.req.param('id'))
  const { updatedAt } = await parseJsonBody(c, publishProductSchema)
  const supabase = c.get('supabase')

  const { data, error } = await supabase
    .from('products')
    .update({ status: 'active' })
    .eq('id', id)
    .eq('status', 'draft')
    .eq('updated_at', updatedAt)
    .select(PRODUCT_COLUMNS)
    .maybeSingle()
  if (error) throw productError(error)
  if (!data) {
    const { status } = await getProductState(supabase, id)
    if (status !== 'draft') {
      throw new ApiError(400, 'INVALID_STATUS_TRANSITION', `Cannot publish a product with status "${status}"`)
    }
    throw new ApiError(
      409,
      'PRODUCT_CHANGED',
      'Someone else changed this product. Review the latest version before publishing it.',
    )
  }

  return ok(await toProductResponse(supabase, data))
}

async function deleteProduct(c: Context<AppEnv>) {
  const id = parse(idSchema, c.req.param('id'))
  const supabase = c.get('supabase')

  const { status } = await getProductState(supabase, id)
  if (status === 'deleted') {
    throw new ApiError(400, 'INVALID_STATUS_TRANSITION', 'Product is already deleted')
  }

  return ok(await saveProduct(supabase, id, { status: 'deleted' }))
}

const app = new Hono<AppEnv>().basePath('/products')

app.use('*', cors)
app.use('*', requireAuth)
app.onError(handleError)
app.notFound(routeNotFound)

app.get('/', listProducts)
app.get('/:id', getProduct)
app.post('/', createProduct)
app.patch('/:id', updateProduct)
app.post('/:id/publish', publishProduct)
app.delete('/:id', deleteProduct)

export default { fetch: app.fetch }
