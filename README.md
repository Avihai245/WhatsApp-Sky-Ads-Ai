# Sky CRM

WhatsApp conversations, customers and sales in one place. A multi-tenant SaaS
in the Sky Ads AI group: every business that signs up gets its own workspace,
separated in the database by row-level security.

Hebrew (right to left) and English, per user. Light and dark.

## Run it

Needs Node 22 and Docker.

    npm ci
    npx supabase start          # local database, applies every migration
    cp .env.example .env.local  # fill in from `npx supabase status`
    npm run dev

## Check it

    npm run lint
    npm run typecheck
    npm test
    npm run build
    npm run test:isolation      # one business cannot reach another's data

## Where things are

| Path | What |
| --- | --- |
| `src/app/(dashboard)` | The product: inbox, contacts, sales, broadcasts, automations, flows, AI agent, settings |
| `src/app/api` | Server routes, the WhatsApp webhook, the public API (`/api/v1`) |
| `src/lib` | Logic without UI |
| `src/i18n`, `messages/` | Languages. Every text lives in `messages/en.json` and `messages/he.json` |
| `supabase/migrations` | The database, in order |
| `tests/isolation` | Tenant separation tests |
| `docs/` | API, auth emails, encryption key rotation, troubleshooting |

## Rules

- Every table with customer data has `account_id` and a row-level policy, and
  a seed row in `tests/isolation/business.ts`. Coverage tests fail without it.
- No text in components. Add it to both message files.
- No secrets in the repository.

## Licence and origin

Built on [wacrm](https://github.com/ArnasDon/wacrm) by Arnas Donauskas, MIT.
The original notice is in [LICENSE](LICENSE) and stays there.
