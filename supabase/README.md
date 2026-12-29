# Supabase backend

Migrations, seed data, Edge Functions and API tests. For local setup and the architecture overview, see the [root README](../README.md).

## API

Edge Functions are served at `/functions/v1`. Every route needs `Authorization: Bearer <user access token>`, except the purge function, which uses a shared secret.

Successful responses look like `{ "data": ... }`. Errors look like `{ "error": { "code", "message", "details?" } }`.

### Teams (`functions/teams`)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `POST` | `/teams` | `{ "name": string }` (1–100 chars) | `201` team | Creates a team and makes you a member. `400 BUSINESS_RULE_VIOLATION` if you already belong to a team. |
| `POST` | `/teams/memberships` | `{ "inviteCode": string }` | `201` team | Joins the team that owns the invite code. The code is trimmed and case-insensitive. `400 BUSINESS_RULE_VIOLATION` if the code is invalid or you already belong to a team. `429 TOO_MANY_ATTEMPTS` after 5 invalid codes within 15 minutes, even if the next code is valid; the message says when to try again. The limit is per user. |
| `GET` | `/teams/me` | – | `200` team + `members[]` | `404 NO_TEAM` if you are not in a team. |

A team looks like `{ id, name, inviteCode, createdAt }`. Each member looks like `{ id, fullName, avatarUrl }`.

### Products (`functions/products`)

| Method | Path | Body / query | Success | Notes |
|---|---|---|---|---|
| `GET` | `/products` | `page`, `pageSize` (≤ 50), `status`, `createdFrom`, `createdTo`, `createdBy`, `search` | `200` `{ items, page, pageSize, total }` | Excludes deleted products unless you pass `status=deleted`. Newest first. `search` uses web-search syntax with prefix matching: several words, `"quoted phrases"`, `or`, and `-word` to exclude. Hyphenated words work as typed: `wi-fi`, `wi` and `fi` all find "Wi-Fi Router". A number after a hyphen is found only together with the word before it: `ac-1200` finds "AC-1200", `1200` does not. |
| `GET` | `/products/:id` | – | `200` product | Soft-deleted products are returned too. |
| `POST` | `/products` | `{ title, description?, imagePath? }` | `201` product | Created as `draft` in your team. `403 NO_TEAM` if you are not in a team. |
| `PATCH` | `/products/:id` | `updatedAt` and at least one of `title`, `description`, `imagePath` | `200` product | Drafts only. Otherwise `400 PRODUCT_NOT_EDITABLE`. `409 PRODUCT_CHANGED` if the product changed after `updatedAt`; nothing is saved. When `imagePath` changes or is cleared, the old file is removed unless another product still uses it. |
| `POST` | `/products/:id/publish` | `{ updatedAt }` | `200` product | Action sub-resource: `draft` → `active`. Otherwise `400 INVALID_STATUS_TRANSITION`. `409 PRODUCT_CHANGED` if the product changed after `updatedAt`; it stays a draft. |
| `DELETE` | `/products/:id` | – | `200` product | Soft delete: sets `status=deleted` and `deletedAt`. |

`createdFrom` and `createdTo` are both inclusive and accept two formats:

- **Date** (`YYYY-MM-DD`): the whole day in UTC.
- **ISO 8601 date-time with an offset**: that exact moment. Use this to filter by the user's local day: send `2026-01-15T00:00:00+02:00` and `2026-01-15T23:59:59.999999+02:00`. Postgres stores microseconds, so six fractional digits cover the day up to midnight with no gap. Take the offset of each boundary separately, because it can change during the day, and URL-encode the `+` as `%2B`.

`updatedAt` must be the exact string from the last product response. It has microsecond precision, so do not pass it through a JavaScript `Date`.

`imagePath` must be `{team_id}/{file}` inside the `product-images` bucket, at most 500 characters. Responses include `imageUrl`, a signed URL that is valid for 1 hour, or `null`.

### Purge (`functions/purge-deleted-products`)

| Method | Path | Headers | Success | Notes |
|---|---|---|---|---|
| `POST` | `/purge-deleted-products` | `x-cron-secret: <CRON_SECRET>` | `200` `{ removedProducts, removedImages, skippedProducts }` | Hard-deletes products soft-deleted more than 14 days ago and removes their images. An image that another remaining product still uses is kept. `401 UNAUTHORIZED` without a valid secret, `405` for other methods. |

Products are purged in batches of 100. If a batch fails, the function logs the error and splits the batch in half until it finds the products that fail. Those are logged with their id, counted in `skippedProducts` and tried again on the next run. The other products are still purged, so check `skippedProducts` as well as the status code.

The function `find_images_in_use` checks which images are still needed. It is called with `rpc` because the paths then travel in the request body: a filter on 100 paths does not fit in a URL.

A `pg_cron` job named `purge-deleted-products` calls it every day at 03:00 UTC through `pg_net`. The job reads two Vault secrets: `project_url` and `purge_cron_secret`. `purge_cron_secret` must equal the function's `CRON_SECRET`.

Locally, `seed.sql` creates both Vault secrets with local-only values, and the function reads `CRON_SECRET` from `functions/.env`.

Do not put `CRON_SECRET` or the Vault secrets in `config.jsonc`: `supabase secrets set` and `supabase db push` upload those sections to the hosted project.

To see what the last calls returned: `select status_code, content from net._http_response order by id desc;` (rows are kept for about 6 hours).

## Join attempt limit

`join_team` stores each invalid code in `team_join_attempts`, which has no Data API grants. An invalid code returns an empty row instead of raising, because an exception would roll back the stored attempt. The `teams` function turns the empty row into the `400`. Do not return an error value from `join_team`: users can call it directly through PostgREST, and a cast that fails only on that value (`?select=error::int`) would also roll back the attempt.

## Product search

The `products` function searches through the SQL function `search_products`, which returns `products` rows and runs with the caller's rights, so RLS still applies. Do not replace it with `.textSearch()`: PostgREST parses that value again with `to_tsquery`, which breaks hyphenated words.

## Grants

Tables and functions in `public` get no automatic grants for the Data API roles. `auto_expose_new_tables` is `false` locally, matching the hosted project, so every grant is explicit in the migrations. `service_role` has only `select` and `delete` on `products` and `execute` on `find_images_in_use`, which the purge needs. `seed.sql` also grants it `insert` on `products` locally, for the API test fixtures.

On `profiles`, `authenticated` can update only `full_name`. `avatar_url` is set once, by `handle_new_user`, and only for users who sign up with Google. Everyone else gets `null`, because email sign-ups can send any metadata.

## Value limits

Two limits are also enforced by the database, because users can write through PostgREST and send any sign-up metadata:

- `profiles.avatar_url`: an `https://` URL of at most 2048 characters. `handle_new_user` stores `null` instead of an invalid value, so a bad avatar never blocks a sign-up.
- `products.image_path`: at most 500 characters, the same as in the `products` function.

## Hosted project setup

1. Set the `CRON_SECRET` Edge Function secret in the Dashboard (Edge Functions → Secrets).
2. Create the Vault secrets in the SQL editor:

   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<CRON_SECRET value>', 'purge_cron_secret');
   ```

3. Apply migrations and deploy the functions:

   ```sh
   npx supabase db push --remote
   npx supabase functions deploy --remote
   ```

## Code layout

- `migrations/`: schema, RLS policies and grants, product status trigger, storage bucket and policies, search, presence policies, and the purge job.
- `seed.sql`: local users, teams and products, plus local Vault secrets.
- `functions/_shared/`: helpers shared by all functions: auth middleware, CORS, error mapping, response envelope, Supabase clients (user and service role), generated DB types, and `validation.ts` (`parse`, `parseJsonBody`).
- `functions/teams/schemas.ts`, `functions/products/schemas.ts`: zod schemas for each domain.
- `functions/products/storage.ts`: signed image URLs and removal of replaced images.
- `functions/purge-deleted-products/index.ts`: the daily purge.
- `tests/test_api.mjs`: end-to-end API tests (`npm run test:api` from the repository root). They read `CRON_SECRET` from `functions/.env` and create their own users and fixtures.
