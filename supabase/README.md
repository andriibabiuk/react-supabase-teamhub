# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## API

Edge Functions served at `/functions/v1`. Every route needs `Authorization: Bearer <user access token>`.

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

### Code layout

- `functions/_shared/`: helpers that both functions use and that belong to no single domain: auth middleware, CORS, error mapping, response envelope, Supabase client, generated DB types, and `validation.ts` (`parse`, `parseJsonBody`).
- `functions/teams/schemas.ts`, `functions/products/schemas.ts`: zod schemas for each domain.
- `functions/products/storage.ts`: signing URLs for product images.

### API tests

`tests/test_api.mjs` is an end-to-end suite that runs against the local stack. It expects freshly seeded data and creates its own users:

```sh
npx supabase db reset      # reseed (the suite mutates seed products)
node supabase/tests/test_api.mjs
```
