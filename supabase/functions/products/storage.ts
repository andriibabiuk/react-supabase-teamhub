import type { TypedSupabaseClient } from '../_shared/supabase.ts'

const PRODUCT_IMAGES_BUCKET = 'product-images'
const SIGNED_URL_TTL_SECONDS = 60 * 60

const INTERNAL_URL = Deno.env.get('SUPABASE_URL')
const PUBLIC_URL = Deno.env.get('PUBLIC_SUPABASE_URL')

function toPublicUrl(url: string): string {
  if (PUBLIC_URL && INTERNAL_URL && url.startsWith(INTERNAL_URL)) {
    return PUBLIC_URL.replace(/\/$/, '') + url.slice(INTERNAL_URL.replace(/\/$/, '').length)
  }
  return url
}

export async function removeImageIfUnreferenced(supabase: TypedSupabaseClient, path: string): Promise<void> {
  try {
    const { count, error } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('image_path', path)
    if (error) throw error
    if (count !== 0) return

    const { error: removeError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path])
    if (removeError) throw removeError
  } catch (err) {
    console.error('Failed to remove replaced product image', path, err)
  }
}

export async function createSignedImageUrls(
  supabase: TypedSupabaseClient,
  paths: Array<string | null | undefined>,
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))]
  const urls = new Map<string, string>()
  if (unique.length === 0) return urls

  const { data, error } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_TTL_SECONDS)

  if (error) {
    console.error('Failed to sign image URLs', error)
    return urls
  }

  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) {
      urls.set(item.path, toPublicUrl(item.signedUrl))
    }
  }
  return urls
}
