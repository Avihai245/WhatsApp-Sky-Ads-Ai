# Deploying to AWS Amplify

The app runs on Amplify Hosting and the database on Supabase, both in
Frankfurt (`eu-central-1`).

## 1. The app

1. In the AWS console, switch the region to **Europe (Frankfurt)** and open
   **AWS Amplify → Create new app → GitHub**.
2. Choose this repository and the production branch. Amplify finds
   `amplify.yml` by itself. App name: `sky-crm`.
3. Under **Advanced settings → Environment variables**, add:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | The address of the app, without a slash at the end |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API → Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The same page, the public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | The same page, the secret key |
   | `ENCRYPTION_KEY` | `openssl rand -hex 32`. Keep a copy: without it, saved WhatsApp tokens cannot be read |
   | `JOBS_SECRET` | `openssl rand -hex 32` |
   | `META_APP_ID`, `META_APP_SECRET`, `META_SIGNUP_CONFIG_ID`, `META_WEBHOOK_VERIFY_TOKEN` | See `docs/meta.md` |

4. Deploy. A missing required variable stops the build and names it. After
   changing a variable, run **Redeploy this version**: variables are read
   during the build.

The address is known only after the first deploy
(`https://<branch>.<id>.amplifyapp.com`), so fill `NEXT_PUBLIC_SITE_URL` with
the future domain first, and correct it if the domain is not connected yet.

## 2. The database

1. Apply `supabase/migrations` in order: the Supabase project is connected to this repository on GitHub, and every push runs the ones that did not run yet.
2. In the SQL editor, tell the database where the app is:

   ```sql
   select vault.create_secret('https://crm.skyadsai.com', 'app_url');
   select vault.create_secret('<the JOBS_SECRET value>', 'jobs_secret');
   ```

   From then on the database calls the app once a minute. To change a value,
   use `vault.update_secret`.
3. Under **Authentication → URL configuration**, set the site URL to the app's
   address and add `<address>/**` to the redirect URLs.

## 3. The image studio

In **/admin/studio**, paste an OpenAI API key. It is stored encrypted in the
database, so nothing is set in Amplify and no deploy is needed. Until then the
studio says it is not open. Prices are in `src/lib/studio/prices.ts` and in the
tables `credit_packs` and `image_prices`; the same page shows what the pictures
really cost.

## Checking that it works

```sql
-- The last calls to the app. status_code should be 200.
select created, status_code, left(content, 200) from net._http_response
order by created desc limit 10;
```

`401` means the two secrets differ. No rows mean a Vault value is missing.

## How long work is done

Amplify stops every request after 60 seconds, so nothing relies on a long one.
Broadcasts are sent by `/api/jobs/broadcast`, which stops after 40 seconds and
is called again a minute later. Recipients are claimed in the database one by
one, so calls that overlap never message the same person twice. Events from
Meta are stored in `webhook_events` before they are answered, and handled again
if the first attempt was cut off.
