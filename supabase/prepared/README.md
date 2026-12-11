# Prepared, not applied: phone notifications (Project William, Phase A3)

Nothing in this folder is live. It is applied only after William says yes.

## How it works
1. **Subscribe (phone).** HQ is added to the iPhone Home Screen (iOS 16.4 or later). In Settings › Coaching, "Turn on reminders" asks iOS for permission and saves the phone's push address in `push_subs`.
2. **Queue (HQ).** Whenever HQ draws Today (and whenever a shift is added, moved or removed), it rewrites the next 36 hours of reminders in `notify_queue` from the day plan, the shifts, the three, the check-in and the sleep target. Reminders already sent are never touched.
3. **Send (server).** `pg_cron` calls the `notify` edge function every 5 minutes. It sends what is due, never inside quiet hours, at most one reminder per 30 minutes, and marks each row sent.
4. **Missed check-ins (server).** If yesterday has no check-in and HQ wasn't opened since, the function queues one follow-up for the next morning. After 3 days in a row with no reply it slows to one every second day, and never more than one a day.

## What a notification says
Generic only: "Morning: set today's three", "Study block in 15 minutes", "Check-in · 2 min", "Wind down: bed by 1:30". Never content from the private area, never commitment text that could be sensitive.

## Changes to the database
- Extensions `pg_cron` and `pg_net` switched on (Supabase-provided).
- Tables `push_subs` and `notify_queue`, row-level security like every other table.
- One cron job (`hq-notify`, every 5 minutes).
- Secrets in Supabase (never in the repo): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NOTIFY_CRON_SECRET`. The public key also goes in `config.js` (it is meant to be public).

## Cost
$0 on the Supabase free plan: about 8,700 function calls a month (one every 5 minutes) against 500,000 included. Apple's push service is free.

## Undo
`select cron.unschedule('hq-notify');`, delete the function, drop the two tables. The phone stops getting reminders at once.
