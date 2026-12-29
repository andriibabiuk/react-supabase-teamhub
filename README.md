# TeamHub

A team product catalog: sign up, create or join a team, and manage your team's products with images and live presence.

[![CI](https://github.com/andriibabiuk/react-supabase-teamhub/actions/workflows/ci.yml/badge.svg)](https://github.com/andriibabiuk/react-supabase-teamhub/actions/workflows/ci.yml)

**Live demo:** https://react-supabase-teamhub.vercel.app (emails may land in spam).

## Features

- Email/password sign-up with email confirmation (the email can be resent), password reset, and Google sign-in
- Create a team or join one with an invite code; one team per user
- Team members list with live online status
- Products: create, edit (drafts only), publish, soft delete, details view
- Product images in private storage, shown through short-lived signed URLs
- Product list with pagination, full-text search, and filters by status, author, and creation date
- Soft-deleted products are purged after 14 days, together with their images

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Router, React Hook Form, Zod
- **Backend:** Supabase (Postgres with RLS, Auth, Storage, Realtime, Vault, pg_cron, pg_net)
- **API:** Supabase Edge Functions (Deno, Hono, Zod)
- **Hosting:** Vercel (web), Supabase (backend)
- **CI:** GitHub Actions

## Architecture

```mermaid
flowchart LR
  web["React SPA<br/>(Vercel)"]

  subgraph supabase["Supabase"]
    auth["Auth"]
    fn["Edge Functions<br/>teams, products"]
    db[("Postgres<br/>RLS, grants, triggers")]
    storage[("Storage<br/>product-images")]
    realtime["Realtime<br/>presence"]
    cron["pg_cron + pg_net<br/>daily 03:00 UTC"]
    purge["Edge Function<br/>purge-deleted-products"]
  end

  web -- "sign in" --> auth
  web -- "API calls with user JWT" --> fn
  fn -- "user JWT" --> db
  fn -- "signed URLs" --> storage
  web -- "image upload" --> storage
  web -- "private channel" --> realtime
  cron -- "HTTP + shared secret" --> purge
  purge --> db
  purge --> storage
```

Key decisions:

- **Writes go through Edge Functions, as the user.** The functions call Postgres with the caller's JWT, so RLS applies to every query. They add validation, a stable error format, and signed image URLs on top.
- **Column grants plus a status trigger.** `authenticated` can insert and update only specific columns. A trigger enforces the status rules: new products start as `draft`, only drafts can be edited, and `deleted` is final. Direct PostgREST calls cannot get around this. No table gets automatic grants: every grant is explicit in the migrations.
- **Private bucket with team folders.** Images live at `product-images/{team_id}/{file}`. Storage policies limit each user to their own team's folder. Uploaded files cannot be overwritten or moved, and a file cannot be deleted while any product, including a soft-deleted one, still uses it. Images are shown through signed URLs that last 1 hour. Replacing or clearing an image removes the old file unless another product still uses it.
- **Private presence channel.** Each team has a private Realtime channel, `team:{team_id}:presence`. RLS on `realtime.messages` lets only members of that team join.
- **Daily purge.** `pg_cron` calls the `purge-deleted-products` Edge Function through `pg_net`. The job reads the project URL and a shared secret from Vault. The function removes images through the Storage API, then deletes the rows. Deleting Storage objects with SQL would leave their files behind.

## Local development

Prerequisites: Node.js 24, Docker Desktop, Deno 2 (only for `deno check`).

```sh
npm install                                              # Supabase CLI
cp supabase/functions/.env.example supabase/functions/.env
cp supabase/.env.example supabase/.env                   # optional: Google OAuth credentials
npx supabase start                                       # first start applies migrations and seed
npm run functions:serve                                  # keep running in a second terminal

cd web
npm install
cp .env.example .env.local                               # set VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

The value for `VITE_SUPABASE_PUBLISHABLE_KEY` is the `PUBLISHABLE_KEY` printed by `npx supabase status`.

| File                      | Purpose                                                           | Committed              |
| ------------------------- | ----------------------------------------------------------------- | ---------------------- |
| `web/.env.local`          | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`              | no (`.env.example` is) |
| `supabase/functions/.env` | `CRON_SECRET` for the purge function, local-only value            | no (`.env.example` is) |
| `supabase/.env`           | Google OAuth client ID and secret; email sign-in works without it | no (`.env.example` is) |

Seed users (password `password123`): `alice@alpha.test` and `adam@alpha.test` in Team Alpha (invite code `ALPHA234`), `bella@beta.test` and `ben@beta.test` in Team Beta (`BETA2345`).

| URL                                                       | What                                                 |
| --------------------------------------------------------- | ---------------------------------------------------- |
| http://localhost:5173                                     | Web app                                              |
| http://127.0.0.1:54321                                    | Supabase API (Edge Functions at `/functions/v1`)     |
| http://127.0.0.1:54323                                    | Supabase Studio                                      |
| http://127.0.0.1:54324                                    | Mailpit (local emails: confirmation, password reset) |
| `postgresql://postgres:postgres@127.0.0.1:54322/postgres` | Database                                             |

## Scripts and tests

Repository root:

| Script                    | Description                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run db:reset`        | Recreate the local database from migrations and seed.                                                |
| `npm run db:types`        | Regenerate `database.types.ts` for the web app and the Edge Functions. Run it after every migration. |
| `npm run functions:serve` | Serve the Edge Functions locally.                                                                    |
| `npm run test:api`        | Run the end-to-end API tests against the local stack.                                                |

`web/`: `npm run dev`, `build`, `preview`, `lint`, `format`, `format:check`.

`npm run test:api` covers auth, teams, products, validation, RLS and grants through direct PostgREST calls, storage policies and signed URLs, image cleanup, and the purge. It creates its own users, teams and fixtures, so it can run repeatedly without a reset. It needs:

- the local stack running with migrations and seed applied (`npx supabase start` or `npm run db:reset`). The seed grants `service_role` the `insert` on `products` that the test fixtures use.
- `npm run functions:serve` running.
- `supabase/functions/.env` with `CRON_SECRET`. The tests and the purge function both read it.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push and pull request to `main`:

- **web:** `npm ci`, lint, format check, and build.
- **functions:** `deno check` for each Edge Function.
- **api:** starts a local Supabase stack without the services the tests do not use, serves the Edge Functions, and runs `npm run test:api`. Then it runs `npm run db:types` and fails if either `database.types.ts` differs from the committed one. To fix that, run `npm run db:types` locally and commit the result.

The `api` job needs no repository secrets. The URL and keys come from `supabase status`, and `CRON_SECRET` is the dummy value from `supabase/functions/.env.example`. The Supabase CLI version comes from `package-lock.json`, the same as locally.

API reference and backend details: [supabase/README.md](supabase/README.md). Frontend structure: [web/README.md](web/README.md).

## Known limitations

- A user belongs to at most one team and cannot leave it. There are no team roles, and the invite code cannot be rotated.
- Failed attempts to join a team are limited per user (5 in 15 minutes), so someone with several accounts gets more guesses.
- Only drafts can be edited. A published product can only be deleted.
- Signed image URLs expire after 1 hour. A page left open longer shows broken images until the product list is fetched again (on navigation, a filter change, or an edit).
- Every list request signs image URLs again, so the browser downloads the same images again instead of using its cache.
- Images uploaded during a save that never completed (for example, the tab was closed) are not cleaned up.
- The purge runs once a day, so a deleted product can stay up to about 15 days.
- There are no frontend unit tests.
