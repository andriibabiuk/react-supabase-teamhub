# TeamHub web

React + Vite + TypeScript single-page app. For setup, scripts and the architecture overview, see the [root README](../README.md).

## Data access

All product and team data goes through the `teams` and `products` Edge Functions (`src/lib/api.ts`). The app uses Supabase directly only for:

- **Auth:** email/password (based on the Supabase UI auth block) and Google sign-in
- **Storage:** uploading product images to the team's folder in `product-images`
- **Realtime:** team presence on a private channel

## Environment

| Variable                        | Description                                         |
| ------------------------------- | --------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Supabase API URL. Locally `http://127.0.0.1:54321`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key from `npx supabase status`.         |

Put them in `.env.local`, which is git-ignored. Never put a secret or `service_role` key in the frontend.

## Database types

`src/types/database.types.ts` is generated. Run `npm run db:types` from the repository root after every migration, with the local stack running.

## Structure

```
src/
  pages/        route pages, lazy-loaded by the router
  features/     feature modules: auth, teams, products (hooks, components, schemas)
  components/   layout, form and feedback components, shadcn/ui
  lib/          Supabase client, Edge Function API client, paths, query client
  types/        API and database types
```

`src/components/ui` holds generated shadcn/ui components and is excluded from Prettier.

Production builds are deployed to Vercel. `vercel.json` rewrites every path except `/assets/` to `index.html` for client-side routing, so a missing asset returns a 404 instead of HTML. It also adds security headers to every response: no embedding in frames (`Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options`), `X-Content-Type-Options`, and `Referrer-Policy`. There is no cache header for `index.html`, because Vercel already sends `max-age=0, must-revalidate`. When a page chunk from an older deploy is gone, the app reloads once to get the new version, then shows an error page with a Reload button.
