# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## API

Edge Functions served at `/functions/v1`. Every route needs `Authorization: Bearer <user access token>`, except the purge function, which uses a shared secret.

Successful responses look like `{ "data": ... }`. Errors look like `{ "error": { "code", "message", "details?" } }`.

### Teams (`functions/teams`)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `POST` | `/teams` | `{ "name": string }` (1–100 chars) | `201` team | Creates a team and makes you a member. `400 BUSINESS_RULE_VIOLATION` if you already belong to a team. |
| `POST` | `/teams/memberships` | `{ "inviteCode": string }` | `201` team | Joins the team that owns the invite code. The code is trimmed and case-insensitive. `400 BUSINESS_RULE_VIOLATION` if the code is invalid or you already belong to a team. |
| `GET` | `/teams/me` | – | `200` team + `members[]` | `404 NO_TEAM` if you are not in a team. |

A team looks like `{ id, name, inviteCode, createdAt }`. Each member looks like `{ id, fullName, avatarUrl }`.

### Products (`functions/products`)

| Method | Path | Body / query | Success | Notes |
|---|---|---|---|---|
| `GET` | `/products` | `page`, `pageSize` (≤ 50), `status`, `createdFrom`, `createdTo`, `createdBy`, `search` | `200` `{ items, page, pageSize, total }` | Excludes deleted products unless you pass `status=deleted`. Newest first. `search` uses web-search syntax. |
| `GET` | `/products/:id` | – | `200` product | Soft-deleted products are returned too. |
| `POST` | `/products` | `{ title, description?, imagePath? }` | `201` product | Created as `draft` in your team. `403 NO_TEAM` if you are not in a team. |
| `PATCH` | `/products/:id` | at least one of `title`, `description`, `imagePath` | `200` product | Drafts only. Otherwise `400 PRODUCT_NOT_EDITABLE`. |
| `POST` | `/products/:id/publish` | – | `200` product | Action sub-resource: `draft` → `active`. Otherwise `400 INVALID_STATUS_TRANSITION`. |
| `DELETE` | `/products/:id` | – | `200` product | Soft delete: sets `status=deleted` and `deletedAt`. |

`imagePath` must be `{team_id}/{file}` inside the `product-images` bucket. Responses include `imageUrl`, a signed URL that is valid for 1 hour, or `null`.

### Purge (`functions/purge-deleted-products`)

| Method | Path | Headers | Success | Notes |
|---|---|---|---|---|
| `POST` | `/purge-deleted-products` | `x-cron-secret: <CRON_SECRET>` | `200` `{ removedProducts, removedImages }` | Hard-deletes products soft-deleted more than 14 days ago and removes their images from `product-images`. An image that another remaining product still uses is kept. `401 UNAUTHORIZED` without a valid secret, `405` for other methods. |

A `pg_cron` job named `purge-deleted-products` calls it every day at 03:00 UTC through `pg_net`. The job reads two Vault secrets: `project_url` and `purge_cron_secret`. `purge_cron_secret` must equal the function's `CRON_SECRET`.

Locally, `seed.sql` creates both Vault secrets with local-only values, and the function reads `CRON_SECRET` from `functions/.env`:

```sh
cp supabase/functions/.env.example supabase/functions/.env
```

Tables and functions in `public` get no automatic grants for the Data API roles (`auto_expose_new_tables` is `false` locally, matching the hosted project), so every grant is explicit in the migrations. `service_role` has only `select` and `delete` on `products`, which the purge needs. `seed.sql` also grants it `insert` on `products` locally, for the API test fixtures.

Do not put `CRON_SECRET` or the Vault secrets in `config.jsonc`: `supabase secrets set` and `supabase db push` upload those sections to the hosted project.

On a hosted project, set `CRON_SECRET` for Edge Functions and create both Vault secrets in the SQL editor:

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<CRON_SECRET value>', 'purge_cron_secret');
```

To see what the last calls returned: `select status_code, content from net._http_response order by id desc;` (rows are kept for about 6 hours).

### Code layout

- `functions/_shared/`: helpers that both functions use and that belong to no single domain: auth middleware, CORS, error mapping, response envelope, Supabase client, generated DB types, and `validation.ts` (`parse`, `parseJsonBody`).
- `functions/teams/schemas.ts`, `functions/products/schemas.ts`: zod schemas for each domain.
- `functions/products/storage.ts`: signing URLs for product images.
- `functions/purge-deleted-products/index.ts`: the daily purge. It uses the service role client from `_shared/supabase.ts`.

### API tests

`tests/test_api.mjs` is an end-to-end suite that runs against the local stack. It expects freshly seeded data and creates its own users. The purge cases read `CRON_SECRET` from `functions/.env`:

```sh
npx supabase db reset      # reseed (the suite mutates seed products)
node supabase/tests/test_api.mjs
```
