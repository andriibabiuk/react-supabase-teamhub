import { corsHeaders as sdkCorsHeaders } from '@supabase/supabase-js/cors'
import { createMiddleware } from 'hono/factory'

export const corsHeaders: Record<string, string> = {
  ...sdkCorsHeaders,
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

export const cors = createMiddleware(async (c, next) => {
  if (c.req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }
  await next()
  for (const [name, value] of Object.entries(corsHeaders)) {
    c.res.headers.set(name, value)
  }
})
