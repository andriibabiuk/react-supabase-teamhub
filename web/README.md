# TeamHub web

React + Vite + TypeScript single-page app for TeamHub. It uses Tailwind CSS, shadcn/ui and the Supabase UI password-based auth block, and talks to the backend only through Supabase Auth and the `teams` / `products` Edge Functions.

## Setup

Requirements: Node.js 20+ and the local Supabase stack from the repository root.

```sh
npx supabase start
cd web
npm install
cp .env.example .env.local
npm run dev
```

Before `npm run dev`, set `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` to the `PUBLISHABLE_KEY` value from `npx supabase status`.

The app runs on http://localhost:5173. Emails sent locally (sign-up confirmation, password reset) appear in Mailpit at http://127.0.0.1:54324.

## Environment

| Variable                        | Description                                         |
| ------------------------------- | --------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Supabase API URL. Locally `http://127.0.0.1:54321`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key from `npx supabase status`.         |

`.env.local` is git-ignored. Never put a secret or `service_role` key in the frontend.

## Scripts

| Script              | Description                                                       |
| ------------------- | ----------------------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server.                                        |
| `npm run build`     | Type-check and build to `dist/`.                                  |
| `npm run preview`   | Serve the production build.                                       |
| `npm run lint`      | Run ESLint.                                                       |
| `npm run gen:types` | Regenerate `src/types/database.types.ts` from the local database. |

## Database types

`src/types/database.types.ts` is generated from the `public` schema of the local database. Run `npm run gen:types` after every migration, with the local stack running.

## Structure

```
src/
  pages/        route pages, lazy-loaded by the router
  features/     feature modules (auth: provider, guards, forms, schemas)
  components/   layout and shadcn/ui components
  lib/          Supabase client, Edge Function API client, paths, query client
  types/        API and database types
```
