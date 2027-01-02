# Backups and recovery

| What | Backup | Kept |
|---|---|---|
| Database (Supabase Pro) | Daily, by Supabase | 7 days |
| Files in Storage: media, avatars | None. A database backup holds only their names | – |
| Code, database structure, settings | This repository | Always |
| Environment variables in Amplify | None. Keep a copy in a password manager | – |

**Keep `ENCRYPTION_KEY` outside Amplify too.** WhatsApp tokens, AI keys and the Stripe key are encrypted with it. Without it a restored database opens, and every business has to connect its number again.

## Bringing the database back

1. Supabase → **Database → Backups → Scheduled**, choose the last backup before the problem, **Restore**. The app is down meanwhile, and everything written after the backup is lost.
2. To look at old data without touching the live database, use **Restore to a new project** instead.
3. Afterwards run the check in [deploy-aws.md](deploy-aws.md#checking-that-it-works), and look at `/admin`.
4. Payments made after the backup are missing. In Stripe → **Developers → Webhooks**, resend the events since then: each one is counted once.
5. Businesses that deleted their account after the backup are back. Delete them again.

## When a day is too much to lose

Supabase sells Point-in-Time Recovery, about $100 a month for 7 days of history, which brings the loss down to minutes. It replaces the daily backups. Worth turning on once businesses pay.

Once a year, and before a big change: restore to a new project and check that the app opens with it.
