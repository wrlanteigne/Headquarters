# HQ: working notes for Claude

Read this first. This repo is **public**: never put private details in code, comments, tests or this file (real balances, paycheques, contacts, personal goals). Private context lives in the Claude project doc `claude/hq-handoff.md`.

## What HQ is

William's personal dashboard. Plain HTML, CSS and JavaScript: no framework, no build step, no bundler.

- Live: https://wrlanteigne.github.io/Headquarters/ (GitHub Pages; a push to `main` deploys in about a minute)
- Data: Supabase project `gwjpyqimqnubyjyrgonx`. Every table has row-level security: only the owner's login can read or write.
- Theme in use: dusk (`body.theme-dusk`).

## Release steps (every change)

1. `git pull --rebase`
2. `bash scripts/bump.sh` (moves every `?v=N` in `index.html` and `sw.js`, and `hq-vN` in `sw.js`, to the next number)
3. `bash scripts/check.sh` (syntax, one version everywhere, offline list complete, no unpinned outside scripts, money tests). The `Checks` GitHub Action runs the same script on every push.
4. Commit, then `git -c push.negotiate=true push origin HEAD:main`
5. Wait 60 to 75 seconds, then look at the live site at desktop size and at 390×844. Check the feature you changed, signed in.

## Rules

- Never send anything to clients from HQ. Drafts only.
- Never move money, make transfers or trades. Only calculate and log.
- No investment advice about what to buy.
- Tests use made-up numbers only. Check against real data locally and don't commit it.
- Whenever a car, house, boat or plane is added to Goals, add a working photo in the same change.
- Edit Goals data by id or name, never by array position.
- No hover tooltips on the Goals road.

## Where things are

| File | What it does |
|---|---|
| `app.js` | Boots, signs in, loads all data (`load()`), day plan, focus mode, `render()` calls every module |
| `calc.js` | All money maths (`compute`, `payPeriod`, `netRate`). Pure: no DOM, no network. Tested in `tests/calc.test.js` |
| `tabs.js` | Most tabs: Money, Sales, Goals (`renderLife`) |
| `mail.js`, `calendar.js` | Gmail and Google Calendar, straight from the browser with a Google token |
| `docs.js`, `school.js`, `learn.js`, `biz.js`, `deck.js`, `extras.js`, `more.js`, `prefs.js` | One module each; every module exposes `render(ctx)` |
| `ui.js` | Shared pieces: sheets, fields, `undoable()` |
| `styles.css`, `deck.css`, `trail.css`, `dusk.css`, `tabs.css` | Loaded in that order; later files override earlier ones |
| `sw.js` | Offline shell. Versioned files and photos are cache first; the page is network first |
| `vendor/` | The Supabase library, a fixed copy served from HQ itself |
| `supabase/functions/zoho-mail` | Owner-only Zoho Mail bridge. The Zoho key is encrypted on the server |
| `scripts/` | `check.sh`, `bump.sh`, `fetch_photos.py` |

Settings and Goals content live in the Supabase `settings` table (`key`, `value` jsonb): `life_goals`, `prefs`, `shop_domains`, `mail_vip`, `mail_mute`, `school_links`, `worth_log` and others.

Goals photos: add an entry to `img/goals/sources.json`, push, and the `photos.yml` Action downloads and shrinks them into `img/goals/`. Look at every fetched photo before using it.

## How data is meant to behave (decided in v126)

- **Loading.** `load()` runs every query at once. A query that fails keeps what was already on screen; it never becomes an empty list. A refresh that finishes after a newer one started is dropped. The device copy (`hq_snap`) is only saved when everything loaded.
- **Lock and sign-out.** Both sign out on this device only (`scope: 'local'`, works offline), remove `hq_snap` and the Google token from storage, and reload the page so nothing stays in memory.
- **Saving.** A save that fails must say so. Check `error` on every write. Inside an `undoable()` step, do the database change first with `.throwOnError()` and only then change what's on screen.
- **Outside code.** Nothing is loaded from another site without a fixed version. To update the Supabase library, drop the new `dist/umd/supabase.js` from npm into `vendor/` under its version number and change the two references (`index.html`, `sw.js`).

## Look and layout (Dusk 2.0, started in v127)

- **Colours.** Every dusk colour starts from the tokens at the top of `dusk.css` (v134): warm charcoal `--bg #0E0E0F`, graphite panels `--panel #161617`, text `--fg #F2EEE6`, secondary `--muted #A39E95`, one champagne amber `--amber #E0B67F`, `--green #7DB89A`, `--red #D98A7F`, `--blue #9AA6B8`. Change a colour there, not with a new override. Flat fills: no sky, stars or mountains behind the page, no glows, no gradient text or buttons, no inset accent bars.
- **Today.** See "Today (v134)" below. Weather is a chip beside the clock; tapping it opens the forecast.
- **The next move** is chosen by `pickNext()` in `calc.js` (tested): the latest step that has started and isn't ticked.
- **New.** Under Search in the sidebar on a laptop, in the middle of the bottom bar on a phone. Nothing floats over the page; don't bring back a floating button.
- **Sidebar groups.** Workspace, Strategy, Learning, System. Swiping on a phone follows this order.
- **Money wording.** Money received and money still to come are always labelled apart (`job.received` vs the estimate).
- **Lead cards (v129).** Each tab opens with one flat graphite card (the shared rule at the top of `tabs.css`). Big figures are ivory, never gradient text. Hover changes a border; nothing lifts or glows. Goals keeps its photography and was left as it was.
- **Automations.** One lead card per job, then Run history: one row per `activity_log` entry, the first sentence as the headline, the rest on opening the row. Status comes from the log's dates, never from a hard-coded label.
- **Obsidian** (Settings › Theme) is Dusk with other tokens: `body.theme-dusk.theme-obsidian` at the end of `dusk.css`. A cooler near-black. Anything built for Dusk works in Obsidian as long as it uses the tokens.
- To look at a change before it is live: serve the repo locally and swap `vendor/supabase-*.js` for a stand-in that returns made-up rows (Playwright `route`). The real site needs William's login.

## Goals (v130)

- **Chapters.** `life_goals.chapters` is a list of `{name, from}`, where `from` is the name of the stop a chapter starts at. A heading is drawn above that stop. No `chapters`, no headings.
- **Road zoom.** Gone in v136: the whole road is always shown (see "Goals › Roadmap (v136)").
- **What if.** Replaced by the Simulator in v131 (below).
- **Vision.** The button on the Goals hero opens the hero photos full screen. Arrow keys or a tap move on, Esc leaves. No auto-play, no captions beyond the name and its stop.

## Goals (v131): the opening and four views

- **Opening.** One photograph (`img/goals/zug-villa.webp` since v140, the Lake Zug house; it is also that home's `photo` and `art`. `dusk-zug.webp` is no longer used), a serif headline in the system serif (nothing is loaded), the stats row and a ring of stops reached. The slideshow is gone; the hero photos live in Vision.
- **Views.** Overview, Roadmap, Collection and Simulator are four panes of the one page (`setTab()` in `renderLife`); the choice lives in memory only. The cards under Goals (`#goal-cards`, trips, Details) show on Overview only.
- **Overview.** The journey by chapter, Capital allocation (yearly costs as "Kept invested", then each spot's one-time total) and Key destinations.
- **Collection.** Opens on one residence with what lives there; the arrow moves to the next. A home can carry `art: {url}` beside `photo` in `life_goals`: `art` is used on that feature only, with `photo` as the fallback.
- **Simulator.** See "Goals › Simulator (v137)".
- New class names start with `gq-`. Don't reuse short global names such as `.now` inside them: `styles.css` has global rules for some.

## Goals › Roadmap (v136)

- **Shape.** `.gq-rd`: the whole road on the left as one timeline (`.gq-rd-list`: chapter headings and one button per stop, in the same dot-and-line language as Today's plan), and the stop you pick on the right (`.gq-rd-det`, sticky) with everything about it: what it gives you, progress if you are there, photos of what waits at it, how, rough timing, the numbered plan, what changes and what to watch for. It opens on the stop you are at.
- **Phone.** The same detail element is moved under the stop you tap (`pick()` in `renderLife`), so there is one copy of it.
- **State.** The picked stop lives in memory only (`roadSel`). Stop states are `done`, `here`, `later`; the picked row is `is-sel` (a bare `.sel` is taken by `styles.css`).
- The old road styles (`.gx-road`, `.jr-…` in `styles.css` and `tabs.css`) are no longer used by any markup.

## Goals › Simulator (v137)

- **v141.** One date source for the year, the span and "What changes it" (`calc.reachDate`, `dur`, `moveLabel`), year labels on January 1, sliders don't jump under the finger (they snap on release), and a "Back to my pace" chip.

- **Shape.** `.gq-sm`: one panel with three sliders on the left (each month, a yearly raise, growth a year) and the answer on the right (the picked stop, the year in large serif, how long from now, how much is put in versus grown). Then one chart that runs a few years past the picked stop, with a dot where the line crosses each road stop. Then the road at this pace (pick a stop to aim for) beside "What changes it" (the same stop under five other choices, in years sooner or later). Assumptions are one line of fine print.
- **Starting values (v139).** It counts long-term money only: it starts from the TFSA (`C.inv.total_equity_cad`), and the monthly amount starts at the TFSA share of a typical cheque (`C.typical` × 26 ÷ 12 × `SPLIT.tfsa`), rounded to $50. The savings share is for spending (the move), so it is left out unless "All you save" is picked. A line under the chips shows how the pace was worked out.
- **Maths.** `grow()` and `monthsTo()` in `calc.js` take an optional fifth argument, `raise`: the monthly amount goes up by that share every 12 months. Tested.
- **Memory.** The three values and the picked stop are remembered on the device in `hq_sim3` (the older `hq_sim` and `hq_sim2` are removed). Nothing is written to Supabase.
- The chart's size changes below 900px (a narrower drawing so the labels stay readable); it redraws when the width crosses that line.

## Project William, Phase A1 (v141)

- **What.** Today's three (suggested from the day plan, approved in one tap), the check-in (evening; after midnight it is still last night's day; the next morning offers yesterday until noon), the morning numbers (bed, wake, weight, yesterday's screen time), Hard day (optional reason, the day shrinks to `minimumDay()`, the plan and the next move are hidden, a check-in still happens), the return protocol (3+ days with nothing reported: says which days are missing, keeps them as not reported, offers a light restart; late school tasks stay parked in School), and the **Life** tab (last 14 days, sleep, screen time, weight, the profile).
- **Files.** `life.js` (HQ_LIFE, new; listed in `sw.js`), logic in `calc.js`: `proposeThree`, `minimumDay`, `reported`, `reportGap`, `checkinTarget`, `sleepHours`, `hardStats`, plus the Simulator's `reachDate`, `dur`, `moveLabel`. All tested with made-up days. `app.js` exposes `window.HQ_PLAN = {build, openTasks}` and loads `day_log` (60 days) as `data.days`.
- **Data.** Table `day_log` (one row per user and date; migration in `supabase/migrations/20261211_day_log.sql`), RLS like every table, no access for `anon`. The profile is `settings.profile`: a list of `{id, area, k, v, s}` where `s` is `said | data | assumed | target | missing`. Its contents live in Supabase only, never in this repo.
- **Statuses.** `done`, `partly`, `missed`, `conflict` (Work clash: a shift took the time; not a failure), `moved` (chosen reschedule), `rest`. Blank stays not reported: nothing is ever assumed done.
- **Day changed.** If the plan kind changes after the three were approved (a shift added, moved or removed), Today asks before replacing them: done ones stay, the rest become `conflict` with `displaced: true` (hidden from the three, shown in the check-in).
- **Classes** start with `pw-`. Unsaved check-in taps live in memory (`draft`) so a background refresh never wipes them.

## Reminders (Project William A3, v142)

- **How.** Web Push to the iPhone (HQ installed on the Home Screen). HQ turns them on per device (`notify.js`: Life › Reminders: status line, Turn on, Send a test, snooze, categories, quiet hours, daily limit, lock-screen detail, Next up / Recent, 30-day usage).
- **Queue.** HQ rebuilds the next two days of reminders in `notify_queue` from `calc.buildReminders()` (tested: late shifts cross midnight, done/moved/work-clash items get none, hard days keep only check-in and wind-down, categories, lock-screen detail). One row per `ref` (`date:kind:key`), so nothing is queued twice. A shift change (trigger `shifts_notify`) drops the touched days' queued reminders and queues a notice that HQ cancels if it is open.
- **Sending.** Edge function `notify` (`supabase/functions/notify`, `verify_jwt` off, its own checks): pg_cron job `hq-notify` every 2 minutes with a secret from Vault. At send time it checks the reminder again (already done, set, checked in, hard day), categories, snooze, quiet hours (by the phone's own UTC offset, saved by HQ), a daily limit, at most one every 20 minutes, nothing older than 20 minutes. Missed check-ins: one follow-up a day from 10:00, every second day after 3 days, none after 14. Dead subscriptions (404/410) are deleted.
- **Keys.** The VAPID key pair is made by the function on first run and kept in Supabase Vault (`hq_vapid_public`, `hq_vapid_private`), with `notify_cron_secret`. `notify_secret()` is callable by the service role only. Nothing secret is in the repo. Web Push encryption is hand-written on Web Crypto (`webpush.ts`) and checked with `tests/webpush.check.mjs` against an independent decoder.
- **Tables.** `push_subs`, `notify_queue`, `notify_log` (owner-only RLS). Migration `supabase/migrations/20261211_notify.sql`.
- **Tap.** The service worker opens `./?tab=…`; `app.js` goes to that tab (or the open app gets a message).
- **Undo.** `select cron.unschedule('hq-notify');` stops all sending at once.

## Training (Project William Phase B, v144)

- **Program.** `body.js` (HQ_BODY): four sessions run as a sequence (`Upper A`, `Lower A`, `Upper B`, `Lower B`), not weekdays: `calc.nextStep()` follows the last logged session. Exercises fit the gym on file (barbells, dumbbells, Smith machine, cables, leg extension) and leave out back squat, deadlift, barbell bench, pull-ups, barbell row, skull crushers and dips. Pounds.
- **Progression.** `calc.suggest()`: double progression (add 5 lb upper, 10 lb lower once every set reaches the top of the range; 10% lighter after two sessions under the bottom; no number without history). Tested.
- **Today.** `calc.bodyPlan()` sets the body commitment: next session on days with room ("before work" on late-shift days), a 20-minute run or 10 minutes of mobility on early shifts or once the week has 4 strength sessions. "Log the workout" / "Log the run" sits on Today's three; saving closes that commitment (`HQ_LIFE.markArea`).
- **Data.** Table `workouts` (owner-only; migration `supabase/migrations/20261211_workouts.sql`), loaded 120 days back as `data.workouts`. Classes `bd-`.

## Scheduling around shifts (Project William A2, v145)

- **Tonight.** `calc.nightPlan()` (tested): bed = tomorrow's start − commute − 40 min − 8.5 h, never later than the plan's bed and never before today's shift is over (end + commute + 30 min). A late start tomorrow leaves the plan alone. Under 7 hours is flagged. The commute comes from the profile fact `commute` (`min`). `HQ_LIFE.night(date)` is used by Today's three (the "Tonight" line), Hard day's bed time and the wind-down reminder.
- **Ahead.** `calc.recoveryGaps()` (tested): a shift, then another the next day, with under 7 hours to sleep between, shows "Short recovery ahead" on Today. Before a short night the body commitment becomes mobility.
- **LiftLog.** Retired Dec 2026. It kept `liftlog.v1` in the browser's storage on the same site; Life › Training offers a one-time import on a device that still has it (sessions with LiftLog's exercise names, ticked runs, bodyweights into days without one). `hq_liftlog_imported` stops the offer.

## Food (Project William Phase B, v146)

- **What.** `food.js` (HQ_FOOD), Life › Nutrition since v154 (was its own tab): Today (what to eat by the shape of the day: early shift = made last night; late shift = big meal by 2 pm + packed dinner; day off = cook one batch), This week (pick recipes → one grocery list by shop section, minus what's in the pantry; staples are a "check you have"; prep plan), Recipes (11 beginner recipes with quantities, half/double, steps, times, per-serving estimates, storage, swaps, the skill each teaches; "I cooked it", "Save to my recipes", add your own), What I have (pantry → recipes ranked by what's missing), Skills (a ladder: level 2 opens after 3 different level-1 recipes).
- **Rules.** Protein 110–135 g a day (provisional). No calorie target: kcal are estimates to learn portions. No prices (no budget set). Kept out: honey, bread, Greek and plain yogurt.
- **State.** `settings.food` = `{pantry, cooked: [{id, date}], saved, custom, week}`. Today's food commitment comes from `HQ_FOOD.today(kind)`; "I cooked it" closes it. Classes `fd-`.

## Life beyond work (Project William Phase C, v147)

- **What.** `explore.js` (HQ_EXPLORE), in Life after Training: Things to do (Whistler options checked against their own sites on Dec 11, 2026, each with a source link and what still needs checking; two picks first, favouring recurring social ones not yet tried or marked "again"), an experience journal (enjoyed, again, connected, a line), "Instead of scrolling" on Today's three (things to do for 10, 30 or 60–120 minutes), and the Founder journey (moved to `founder.js` in v152; seven stages; moving on needs evidence: 10 observed problems, 5 conversations, 1 commitment, 1 payment, 3 months of revenue, 3 of profit, 6 at job level).
- **State.** `settings.explore` = `{log}`, `settings.founder` = `{stage, evidence, hours}`. Classes `ex-`, `fo-`.
- **Keep current.** The places list goes stale: re-check each source each season and update the date line.
- **Public repo.** No names of people in his life in code or copy: anything personal comes from Supabase at run time.

## Experiences and Founder (v152)

- **Experiences.** `explore.js` places carry `slots` (weekly times), a `window` (open hours, with `check` when the hours weren't confirmed), `season`, `social`, `rec`, `cost`, `energy`, `outdoor`, `far`, `tags` and `ok` (date last verified; over 90 days shows "may be out of date"). `calc.pickExperiences()` (tested) finds what fits the next 7 days around shifts (+ commute + 30 min), "with people / on my own" and energy (memory only), cost (no fun budget set), today's Environment Canada forecast (`HQ_DECK.loadWeather()`), and what he enjoyed by tag. A place with no known times is offered once, on a day without a shift, as "check times". HQ can't read the venues' sites (CORS): re-verify by hand and update `ok`.
- **Founder.** `founder.js` (HQ_FOUNDER), shown after Things to do. One next action per stage with an inline add (no empty forms): where to look for problems; pick a problem → conversation guide (past behaviour, never "would you buy") and an opening-message draft; offer builder → commitment-ask draft; where to find the first customer by the best-fit model; monthly revenue/profit lines. Skills chips and "may move country" feed a model comparison (rules of thumb, labelled as such) with one best fit. Drafts are copied, never sent. After 14 days without evidence at stages 1–3 it says to stop researching.
- **State.** `settings.founder` adds `skills`, `mobile`, `problem`, `offer`. Classes `fo-`, `ex-`.
- **Weight** is asked once a week in the morning numbers (only when nothing was logged in the last 6 days).

## Private (v148)

- **What.** `vault.js` (HQ_VAULT), the last section of Life, labelled only "Private". Entries (date, urge 0–5, acted or not, trigger, note) are encrypted on the device by `vaultcrypto.js` before saving: PBKDF2-SHA-256, 600,000 rounds, random 16-byte salt → AES-GCM 256, a fresh 12-byte IV per entry. The date is inside the encrypted part.
- **Stored.** `settings.vault` = `{meta: {v, salt, rounds, check}, entries: [{id, iv, ct}]}` only. The passphrase is never stored; a forgotten passphrase means delete and start again.
- **Key.** Not extractable, held in a closure, dropped on Lock, after 5 minutes without a tap, after 5 minutes hidden, and on reload/sign-out.
- **Never.** Nothing from it goes to reminders, `notify_queue`, logs, the profile, Today, tests with real data, or any scheduled job.
- **Delete everything** removes the `vault` row (type "delete" to confirm). Tested in `tests/vault.check.mjs` (run by `check.sh`).
- **v149 review.** Format v2: each ciphertext is bound to its id with AES-GCM additional data (`hq-vault:2:<id>`; the check value uses `check`), so entries can't be swapped or copied undetected. `unlock` refuses meta with another version, under 600,000 rounds or a salt that isn't 16 bytes. Entry ids are random. Writes merge with the server's latest copy (`change()`), so a second device's entries aren't lost. Lock closes any open entry sheet. Delete also removes the vault from `hq_snap` on this device. Passphrase minimum 12.
- **Known limits (not fixed by crypto).** Anything running inside HQ's page while it is unlocked can read it; since v153 the CSP blocks injected inline and outside scripts, which narrows this a lot but can't rule out a compromised allowed source (Google's sign-in script). JavaScript can't wipe memory: decrypted text lives until garbage collection after lock. A weak passphrase can be guessed offline by whoever holds the database. Other devices keep the encrypted copy in `hq_snap` until HQ next loads there. Supabase may hold its own daily copies for up to about 7 days.

## Weekly review (v150)

- **What.** `review.js` (HQ_REVIEW): a wide sheet from Life (card at the top) and from the Sunday reminder (`./?tab=life&review=1`; `app.js` sets `window.HQ_OPEN_REVIEW`). Sunday reviews the week ending today; other days default to the last full week, with "Week before" and "This week so far".
- **Logic.** `calc.weekReview()` (tested): 12 areas, each `good | ok | low | none | info`. `none` = not enough recorded, never a failure; work clashes are never failures; Economics with late tasks is always the first priority. Wins, obstacles and observations come from that week's own records; nothing is called a pattern. Up to 3 priorities.
- **State.** `settings.reviews` = `{[monday]: {good, hard, change, priorities, at}}`, 26 weeks kept. `HQ_REVIEW.current()` gives this week's chosen priorities. Built only in his browser: no scheduled job, and the private area is never an input.
- **Look.** Classes `rv-`. The date title is a `div` (`role=heading`): a global `h2` rule in `styles.css` uses `!important`.

## Briefing (v151)

- **What.** The first card of `#pw-today`: What matters, Next, Behind, Watch out (shift clashes, back-to-back shifts, a short night), Don't let slide (one area at most), Realistic (hours of his own time left), Not today, This week (priorities from the last saved weekly review). It replaced the separate "Short recovery ahead" card (kept only as a fallback if the briefing throws).
- **Logic.** `calc.briefing()` (tested): today's records only. "Behind" and "Don't let slide" are plain day counts from his own logs; nothing is called a pattern. Inputs are gathered in `briefCard()` in `life.js`; `threeList()` is the one source for today's three.

## Life workspace (v154)

- **Responsibilities.** Today = what to do now. Life = personal development, health, discipline, enjoying life. Ideas = business and the Founder journey (moved there in v154). Settings = configuration: Notifications holds the phone reminders (`HQ_NOTIFY.panel()`), About you holds the profile facts (`HQ_LIFE.profileSection()`). The Food tab is gone: it's Life › Nutrition.
- **Shape.** `lifeos.js` (HQ_LIFEOS) owns `#life-root`: a secondary nav (`.lo-nav`, sticky, scrolls sideways on a phone, `data-noswipe`) with Overview · Training · Nutrition · Recovery · Discipline · Experiences · Review, and Private as a small lock at the end. One section at a time; nothing else is drawn.
- **Overview.** A dated one-line day summary, up to 3 attention chips (review due, short night, no sleep logged for 3 mornings, 5+ days without strength, 14 days without anything new), then a bento grid: Next session (with Start, which opens the logger), Tonight (bedtime and 7 nights of sleep), Eating today, Screen time (7 days, target, follow-through), Body (weight trend, heaviest set in 30 days), Living (photo, the next pick), This week (review priorities). Nothing from Private, ever.
- **Sections.** Training = `HQ_WORKOUT.panel()` (v155). Nutrition = `HQ_FOOD.mount(el)`. Recovery and Discipline are drawn by `lifeos.js`: Discipline keeps a target and boundaries in `settings.discipline = {target, bounds}`. Experiences = `HQ_EXPLORE.panels()`. Review = `HQ_REVIEW.inline(offset, el)` (no more sheet). Private = `HQ_VAULT.panel()`.
- **Links and state.** `?tab=life&sec=<id>` (app.js `route()` sets `window.HQ_LIFE_SEC`). Old links still work: `?tab=food` → Nutrition, `&review=1` → Review. Reminders open their section (`URLS` in `calc.buildReminders`). The section is remembered in `hq_life_sec`, except Private. `HQ_LIFEOS.go(sec)` from anywhere.
- **Redraws.** `HQ_LIFE.redraw()` redraws Today, Life, and Settings when Settings is on screen. Life doesn't redraw while you type in it.
- Classes `lo-`.

## Training and gym mode (v155)

- **Life › Training.** `workout.js` (HQ_WORKOUT): the next session with Start, run and mobility buttons, "or start" another session; today's numbers (suggested weights); this week (strength 4, runs 2, mobility 3) and recovery advice (short night, four sessions done, days since the last one); strength lines per main lift (`calc.liftTrend`), records (`calc.prs`), history (expandable), the mobility routine, and the LiftLog import (`HQ_BODY.importCard()`).
- **Gym mode** (`.wk-mode`, full screen): one exercise at a time, weight and reps steppers, a tick per set that starts the rest timer from the program's rest (`calc.restSec`; vibrates when rest is over), +30 s and skip, previous/next, add or remove a set, a Wake Lock to keep the screen on, and a finish screen with sets, pounds moved, minutes and new records (`calc.newPrs`). Every tap is saved in `hq_wk` (12 hours), so it resumes after a lock or reload; the overview's Start becomes Resume. Saves the same `workouts` row as before (plus `minutes`).
- **Names.** `.wk` is taken by `styles.css` (Learn stats): the overlay is `.wk-mode`. Classes `tr-`, `wk-`.

## Ideas and the Founder journey (v156)

- **One workflow in Ideas.** The Founder journey (`founder.js`) sits at the top of Ideas, above the idea list (`extras.js` `ideas()`). One idea is the focus (`settings.founder.focus` = a `notes` id): "Focus" on an idea sets it, marks it `testing`, and moves the previous focus back to `exploring`, so only the focus is ever "testing" and the stage always belongs to it. Problems noticed are founder evidence; ideas are ideas: no duplicate records.
- **Also.** "Working on" line, an independence meter (revenue logged with amounts in the last 30 days against the job's monthly take-home, `compute().typical × 26 ÷ 12`, labelled an estimate), and market research at stages 2–4 (`settings.founder.research = [{text, url, date}]`; a finding without an https link is shown as unverified; research never moves a stage).

## Connections and actions (v157)

- **Briefing actions.** Rows carry `act` (from `calc.briefing`); `ACTS` in `life.js` turns them into one button each: study (focus mode via `window.HQ_FOCUS.open` + the Economics course link), workout (gym mode, or Resume), meal (Life › Nutrition), experience, founder (Ideas), instead (Instead of scrolling), wind-down (Life › Recovery), review. Nothing is created without a tap.
- **New rows.** Work (this week's shifts and estimated gross, next shift), Free time (the gap before a shift, or from after the last open item until wind-down = bed − 45 min), screen time over his own target (`settings.discipline.target`, yesterday's entry), Try (coaching).
- **Coaching.** `calc.coach()` (tested): off until 7 checked-in days in the last 14; then a commitment missed 3+ times (work clashes don't count) gets a different approach (shift-day vs other days), and screen time over target on 4 of the last 7 logged days gets a setting change. One suggestion at a time.
- **Links between areas.** Training eases to mobility or an easy run after a night under 6 h (`bodyText`); food adds "protein after training" on lifting days (`foodText`); ticking an Economics task in School closes today's Economics commitment; this week's review priorities can take the third slot before approving; Experiences use last night's check-in energy when none is picked, and a timed pick can be added to Google Calendar through the normal form (`HQ_CAL.newEvent({start, end, title})`); a founder stage action can be made today's commitment (`HQ_LIFE.addToToday`); every Life save re-syncs the reminder queue (`HQ_NOTIFY.sync`).

## Independent income and opportunity check (v158)

- **Income.** `calc.independence()` (tested): per month, sales (founder evidence `revenue` with `amount`) − costs (`settings.founder.costs = [{date, amount, what}]`) = profit; a tax set-aside at his own rate (`founder.taxRate`, 15–30 %, default 25, labelled an estimate, not tax advice) = what's left. Sustained = last-3-month average; stability `none | irregular | building | steady` from the last 6 months. Only that is compared with the job's monthly take-home, never sales alone.
- **Opportunity check** for the focus idea: `calc.opportunity()` (tested) over his answers in `founder.eval[noteId]` (skill, works after a move, complexity, technology, cost, hours, price, customers) plus his own evidence (conversations, commitments), savings (`compute().savingsTotal`) and founder hours. Demand counts only logged evidence; price × customers is labelled his estimate. Gives a score, each factor, and one next step that can be made today's commitment.

## Security review 2 and testing checklist (v159)

- **Database.** Every public table has RLS; every read/update/delete rule is `auth.uid() = user_id` for `authenticated`. Two tables take anonymous inserts on purpose (public forms: `rebateguard_requests`, `fullnight_leads`, status `new` only, no anonymous reads). Fixed: `notify_shift_change()` was callable over the API (anon and signed in); EXECUTE revoked (migration `20261211_revoke_notify_trigger_rpc.sql`; triggers don't need it). Left as is, by choice: `notify_public_key()` for signed-in users (it returns the public key only); `pg_net` in `public` (moving it could break the reminder cron; low risk). Leaked-password protection is a Supabase Auth setting (dashboard; may need a paid plan).
- **Email.** Mail frames are sandboxed without same-origin, run only the hashed height script, and (v159) can't fetch or post anything (`connect-src 'none'; form-action 'none'`). Remote images, CSS backgrounds and web fonts are blocked by the frame's own CSP until "Show images" (this email) or "Always from this sender" (`hq_mail_img`, this device). Tested: a tracking pixel and a CSS background make no request while blocked.
- **Private session.** While Private is unlocked, `window.HQ_PRIVATE_MODE` stops Google's sign-in script from loading (`loadGis` refuses). If it was already loaded, the locked screen offers "Reopen without Google" (`?private=1`: a fresh page where it never loads). Locking ends it.
- **Cache.** The service worker caches only same-origin GET files (app shell, photos), never API data. The device copy of the data (`hq_snap`, localStorage) is plain JSON on the device: cleared on Lock and sign-out; the private area is only in it encrypted.
- **Testing checklist.** `lifeos.js`: a small link at the foot of the Life overview opens 11 real-world tests (Works / Problem + note, "Looks done" hints from his records). `settings.pwtest = {dismissed, items: {id: {s, note, date}}}`. Remove hides it and keeps the notes. Read the problems from Supabase to decide what to fix next.
- **Gotcha.** `HQ_LIFEOS.draw()` skips while an input inside Life has focus. Anything in Life that saves on Enter must blur first (the vault unlock does).

## Cook along (v160)

- In a recipe, "Cook along" opens a full-screen cooking mode (reuses `.wk-mode` from gym mode; classes `ck-`): first the ingredients at the chosen amount as a tap-off checklist, then one step per screen in large type, a timer button when the step names a time (`stepTime()` reads "20 seconds", "4–5 minutes"), the screen kept on, and "I cooked it" at the end (logs it and closes today's food commitment). Nothing is saved until "I cooked it".

## Content-Security-Policy (v153)

- **Where.** A `<meta http-equiv="Content-Security-Policy">` as the first tag after the charset in `index.html`. GitHub Pages can't send response headers, so a header CSP isn't possible here. `scripts/csp.mjs` (run by `check.sh`) fails the build if the meta tag moves below a script, if `script-src` gains `'unsafe-inline'` or `'unsafe-eval'`, if an inline `<script>` appears in `index.html`, or if the mail frame's hash no longer matches `MAIL_FRAME_JS` in `mail.js`.
- **Policy.** `script-src 'self'` + Google sign-in (`https://accounts.google.com/gsi/client`) + the SHA-256 of the mail frame's one script. No inline scripts and no eval. `connect-src` lists every host HQ calls: Supabase (https + wss), Environment Canada and Open-Meteo (weather), Google APIs and Gmail, Google sign-in, and the two site checks (clearformstudio.ca, rebateguard.ca). `img-src https:` (email images, Wikimedia goal photos), `frame-src` Google sign-in only, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `worker-src 'self'`.
- **Why `style-src 'unsafe-inline'`.** Email bodies are shown in `srcdoc` frames, and a `srcdoc` frame inherits the page's policy, so email HTML (inline styles) would break without it. CSS can't run code; the remaining risk is CSS-based data leaks from injected markup, which is narrow.
- **Refactored for it.** The theme loader moved from an inline script to `theme.js`. The PDF print window (it inherits the policy) no longer runs its own inline `onload`; `docs.js` calls `print()` from HQ instead.
- **A meta CSP can't:** set `frame-ancestors` (HQ could be framed by another site: clickjacking isn't covered), report violations (`report-to`), or protect the service worker script (`sw.js` has no policy of its own; it only caches same-origin files). Google's sign-in script isn't version-pinned: Google doesn't offer pinned copies, so its integrity depends on Google.
- **Adding a host.** New outside fetch, script, font or frame → add its exact origin to the matching directive, never a wildcard.

## Today (v134)

- **Order.** A compact greeting (no photo behind it), then `.td-grid`: two columns that each take the height of their own content. Left: the next move (`#hero`, text on the left, its buttons in one row on the right), the plan as a timeline (`#plan-panel`), then Coming up as plain rows. Right: Needs you (`#needs`, with school as one line, `#today-open`), then Money (`#today-money`). Under the grid, two photographs of the same size (`#today-feat`: Goals and the next trip). At the foot, Docs (only when there are some) and Recent activity as plain lists.
- **Timeline.** `planStates()` in `calc.js` (tested) gives each step `done`, `now`, `missed` or `later`; `renderPlan()` puts it on the row as `is-…`. The dot is the tick box. `renderPlan()` also runs every minute, so the step in hand follows the clock.
- **Money card.** `renderTodayCards()` in `tabs.js`. The rows (chequing, savings, TFSA, trip funds, any other account) always add up to the figure at the top. The change line is counted from the first day in `worth_log` within the last 30 days and says which day that is. The next paycheque is always labelled an estimate. Read-only.
- **Day counts.** Use `daysUntil()` from `calc.js` (tested) for "in N days". Don't subtract a noon time from midnight: that rounded 8 days up to 9.
- The four tiles under the next move are gone: their numbers live in the Money card and the school line. `tiles()` in `deck.js` does nothing unless a `#today-tiles` element exists.
- New class names for Today start with `td-`; Goals keeps `gq-`. Don't reuse short global names such as `.now` inside them: `styles.css` has global rules for some.

## Decided against (don't re-propose without a new reason)

- A framework, TypeScript or a bundler: 10,000 lines, one user, no build step is a feature.
- Lazy-loading tabs' data: the tables are tiny and the queries run in parallel.
- Keeping the Google token in memory only: it would mean a sign-in pop-up on every open.
- A chat assistant inside HQ: it needs a paid API key and a server function, and Claude already works on HQ from outside.

## Known small bugs (not requested yet)

- Timed tasks from earlier days can linger.
- The CSP is a meta tag (GitHub Pages has no headers): no `frame-ancestors`, no violation reports. See "Content-Security-Policy (v153)".

## Project William 1.0: stable release (v162)

From v162 the work is validation and refinement, not new modules. Next priorities come from the testing checklist (`settings.pwtest`) and real use.

- **Completion is earned.** `calc.applyEvidence(c, ev)` (tested) decides what an activity does to a commitment. A string is an explicit status from him. An evidence object (`{kind, text}`) only closes a commitment when it meets it: one meal doesn't close "three meals", one task doesn't close a multi-task Economics commitment (`econNeed`), mobility or a run doesn't close a strength session. Anything short becomes an offer on Today (`.pw-offer`: Done / Partly / No); nothing is marked done without his tap. `HQ_LIFE.markArea(date, area, ev)`; callers pass evidence (`body.js` `{kind}`, `food.js` `{kind:'meal'}`, `school.js` `{kind:'task', text}`).
- **Recovery in context.** `calc.recoveryAdjust()` (tested) weighs last night's sleep, check-in energy, training load over the last days and the length and physical demand of shifts; `HQ_LIFE.recovery()` feeds Today's body line, Training's advice and gym mode (lighter / mobility / rest). The sleep rules from v145 are unchanged.
- **Coaching experiments.** `calc.coach()` returns `observation`, `evidence`, `change` (still off until 7 check-ins in 14 days; it never calls anything a pattern). "Try it for 2 weeks" (briefing action `trial`) starts an experiment in `settings.experiments` (`HQ_REVIEW.startExperiment`). Review shows each one: what was noticed, on what evidence, the change, the day of 14, then the result from his own days (`calc.experimentResult`, tested; too few reported days says so) and Keep / Change / Stop. One running at a time.
- **Notifications.** Turn on can't be double-tapped; when more than one device is subscribed, Settings › Notifications lists them with Remove.
- **Economics workload planner:** waits for the full EBUS course outline. The completion date stays provisional.
- **Rollback.** `git revert <commit>` then the normal release steps; v161 is commit `9d5176c`. Data written by v162 (`experiments`, offers on `day_log` commitments) is ignored by older versions.

## Security: what is still exposed (reviewed v162, honest version)

None of these needs a paid service to understand; fixing some of them would, and nothing here is to be changed without William's approval (no hosting move, no domain purchase, no Supabase upgrade).

1. **Shared origin.** Every GitHub Pages repo on this account is served from the same origin (`https://wrlanteigne.github.io`). At least two other apps are live there. Any script on any of those pages can read HQ's localStorage: the Supabase session (access and refresh token, so it could read and change all HQ data until sign-out) and `hq_snap` (a plain copy of the data). Today those apps are his own static code, so the risk is a mistake or a compromised dependency in one of them, not a stranger. Mitigations, for approval only: a custom subdomain for HQ (its own origin; needs a domain he owns, roughly $15–25 a year) or unpublishing Pages for repos that don't need it (free; breaks their links).
2. **localStorage.** Not encrypted on the device. Anyone with the unlocked laptop or phone, or any script running on the origin, can read the session and `hq_snap`. Lock and sign-out clear both. The private area is only ever there encrypted.
3. **Scripts inside HQ.** The CSP allows `'self'` and Google's sign-in script. Google's script isn't version-pinned. A meta CSP can't set `frame-ancestors` (clickjacking) or report violations, and it doesn't cover `sw.js`. `style-src 'unsafe-inline'` stays for email.
4. **Email.** Frames are sandboxed, can't run scripts beyond the hashed height script, can't fetch or post, and load no remote content until allowed. Left: a link in an email still opens if clicked; CSS-only tricks in the email's own frame can mislead visually.
5. **Private area.** AES-GCM with a passphrase key that never leaves memory. Left: anything running in HQ's page while it is unlocked can read it (Private mode blocks Google's script, but item 1 still applies to other same-origin pages); decrypted text lives in memory until garbage collection; a weak passphrase can be guessed offline by whoever holds the database; Supabase daily backups can keep encrypted copies for about 7 days after deletion.
6. **Supabase.** RLS on every table, owner-only. Leaked-password protection is off (a dashboard setting; may need a paid plan). `pg_net` sits in `public` by choice.

## Manifesto and reflection (v163)

Part of HQ's identity, not a feature: who he wants to become and why. No quotes or copy of his in the repo: the words live in `settings.manifesto` = `{beliefs: [lines], principles: [lines], objective, why, at}` and are edited in HQ.

- **Vision.** `manifesto.js` (HQ_MANIFESTO) draws the manifesto as the first page of Goals › Vision (`openVision()` in `tabs.js`, now module-level; it falls back to the manifesto alone if Goals hasn't been built). Photograph `img/goals/dusk-peaks.webp` under a dark shade, the first belief large in the system serif, the rest smaller, principles numbered in amber, then the aspiration and the why. "Direction, not a scorecard" line: long-term aspiration stays apart from Today's realistic three. A tap on the words doesn't move to the next photo; Edit opens a sheet (one per line) and reopens Vision after saving. Classes `mf-`.
- **Today.** One principle a day at the foot of the briefing (`.pw-why`), from `calc.principleOfDay()` (tested: same all day on every device). A tap opens the manifesto. Nothing else on Today changed.
- **Check-in.** One optional question, saved in `day_log.closer` (migration `20261211_day_log_closer.sql`): "What did I do today that brought me closer to the life I want?" ("yesterday" in the morning version).
- **Weekly review.** That week's `closer` lines are shown first, then his three questions: progress (`good`), enjoyment (`enjoy`, new), what to improve (`change`), and "What got in the way?" kept as optional.
- **Founder.** The owner path above the seven stages: Build → Grow → Systemize → Acquire → Compound (`calc.OWNER`, `calc.ownerPhase()`, tested). The seven stages are the Build and Grow phases; the later ones aren't measured yet. His long-term aspiration (`manifesto.objective`) heads it. Classes `fo-path`, `fo-ph`, `fo-aim`.
- **Tone.** No streaks, scores or shaming. Missing a day changes nothing here.

## Goals › Simulator 2.0 (v164)

Replaces the v137/v139/v141 Simulator notes where they differ.

- **Two questions.** A switch at the top of the panel: "When do I get there?" (a year) and "What will it take?" (the monthly amount from the job to reach the picked stop by a chosen year, `Get there by`). When the year is out of reach, the answer offers "See what it would take".
- **Money from what you own.** "Business profit you invest, a month" and "Starting in" (a year), labelled his own estimate; only invested profit counts. The chart marks when it starts.
- **A range, not one year.** Cautious / Expected / Strong under the answer (growth 2 points lower and higher, `calc.simRange`), and the same band on the chart.
- **Today's dollars by default.** Growth minus 2.5% inflation (`calc.simRate`), so the stops (priced at today's prices) compare fairly. A chip switches to future dollars, and the fine print says that reads optimistic.
- **What it could pay.** The picked stop at a 4% withdrawal (`calc.simPays`), labelled a rule of thumb, not advice.
- **What changes it.** In "when": years sooner or later for $250 more, twice as much, all you save, a yearly raise, with or without the business, the business two years later. In "what will it take": the monthly amount for other years, with or without the business, and the other kind of dollars.
- **Maths.** `calc.simPath`, `simAt`, `simReach`, `simNeed` (rounded up to $10), `simRange`, `simPays`, all on one monthly path (job amount raised yearly, business profit from a month, optional lump sum, real or nominal). Tested against the old `grow`/`monthsTo`. The old functions stay for other callers.
- **Memory.** `hq_sim4` = `{add, g, r, t, mode, biz, bizY, by, real}`; `hq_sim3` is read once and removed. Nothing goes to Supabase.
- Groups: From your job · From what you own · The market. Classes `gq-sm-seg`, `gq-sm-grp`, `gq-sm-range`, `gq-sm-pay`, `gq-sm-leg`; chart `.bd` (band) and `.bz` (business start).

## Goals › Simulator Lab (v166)

Replaces the v165 Lab (Company, Life, Compare, Crash: he didn't like them; their maths `company`, `owner`, `loanPay`, `firstAt` stays in calc.js, unused by the UI). The Simulator pane has four tabs (`.lb-nav`, `labTab`, remembered in `hq_lab_tab`): **Money** (v164, in `tabs.js`) and three from `lab.js` (HQ_LAB `mount(kind, host, X)`). `X` from `tabs.js`: `plan(over)`, `target()`, `toYear`, `yearAt`, `monthAt`, `span`, `start`, `paceNow`, `jobMonthly`, `born` (profile fact, never in code), `buys` (Goals purchases with `img` from `imgSrc(photo, 400)`), `simState()`, `usePlan()`. Device storage `hq_lab` = `{game, runs, drag, worth, horizon}`; nothing goes to Supabase.

- **Life game.** Turn-based, one year a round, up to 30. Starts from his real age, TFSA and pace. Three cards a year from `calc` `CARDS` (extra shifts, side business, grow it, systemize, buy a small company, learn a skill, big trip, live lean, move abroad, take it easy, and his own Goals purchases once affordable), then a 45% chance of an event and a random market year (normal-ish around the Money sim's rate, 15% spread, −40% to +45%). Ends when the stop is reached or after 30 years: end screen, the run year by year, Play again / Same luck, other choices (same seed). Last 5 runs listed. Memories are counted, never scored against him. Engine: `calc.rng`, `gameNew`, `gameStart`, `gameStep` (pure, seeded, tested). Classes `lg-`.
- **Drag your future.** A 40-year timeline of the Money plan. A tray of cards (his Goals purchases with photos, plus Big trip, A car, A year off, Wedding, Windfall) is dragged (pointer events, `touch-action: none`) or tapped onto the line; pins sit on the line at their year, drag sideways to move, drop on the bin to remove, arrows/Delete from the keyboard, tap for what it costs in time. Pins close together climb in levels (`--lv`). Headline: the stop's year when it's inside the 40 years, otherwise the money in the last year (always moves). Up to 12 pins. `calc.simRun` events. Classes `dr-`.
- **Worth later.** Six everyday choices (cook instead of takeout, coffee at home, an extra shift (his guess per shift), a little every week, cancel a subscription, sell what you don't use), each toggled and adjusted (amount, times). A counter that counts up to what they're worth in 10/20/30 years (or at 65), what goes in vs growth, and how much sooner his Money stop comes (only if within 60 years). Classes `wo-`.
- Charts scale to the money; the stop's dashed line only appears once the money gets within 40% of it.

## Lab fixes on real data (v167)

- **Purchases.** `life_goals.buy` items carry `what` (not `name`) and no photo of their own; the photos live on the Collection groups (`spots[].groups[].photo`). `buyPhoto()` in `tabs.js` finds a purchase's group the same way the Collection does (`spots[].goals` lists it; group name equal, or the purchase name starting with it). Drag your future's tray and the Life game's purchase cards had shown "undefined" and no photos. Cards with photos come first.
- **Age.** With no birth fact in `settings.profile`, the Life game still starts at 20 but says it is a guess and where to add the birth year.
- **Worth later.** The extra shift starts at 9 paid hours × his net rate from logged cheques (`C.job.nph`, rounded to $5), unless he has changed it (`worth.shift.set`).

## Age on the road (v168)

- The Money sim reads the birth fact from `settings.profile` (`id: 'born'` or a `k` with born/birth; a full date or just a year). `ageAt(m)` adds "you'd be N" to the answer and "age N" to each stop on the road. Without the fact, nothing is shown. The Lab's `X.born` comes from the same exact age.
- When the picked stop is past the chart's 60-year limit, the chart header says when it comes.

## Final pass, part 1 (v169)

- **Layout.** The desktop grid is `236px minmax(0, 1fr)`: a wide child can no longer push `.main` past the window (Docs and Settings scrolled sideways at ~1000px).
- **School pace.** `calc.studyPace(left, doneDates, target, today)` (tested): weekly need to the finish date from About you (`profile` fact `econt`, marked provisional), the last 14 days' finished count, and where that pace lands. The course card shows it ("Behind pace for … · about N a week needed · last 2 weeks: N done"). "Finish" became "Last due" (it is the last task date, not a plan). The header separates "due today" from "past their date".
- **Wording.** Goals' "Current capital" is "Saved and invested" (savings + TFSA; Money's total also counts chequing). Withdrawal-rate lines say they are assumptions, not guarantees.
- **Maths for the Simulator** (tested): `bizEcon` (revenue × after-tax margin = profit; × ownership = yours; × distribution = paid to you before personal tax; the rest stays in the company; value = your profit × a multiple), `freedoms` (income, capital and operational freedom against one yearly lifestyle cost), `worth` (liquid vs locked; retained profit is inside the equity value, never added again).

## Simulator: company to you, three freedoms (v170)

- Two panels under the Money chart, illustrative only (never written to Goals; remembered in `hq_sim_co` on the device). **From a company to you:** revenue, net margin, ownership, payout share, value multiple, personal tax (estimate) and the share invested → profit, your share, paid to you (before tax), after tax, kept in the company, your stake's value (retained profit is inside it, not added again). "Put $X a month into the plan" sets the Money sim's business amount (capped at its $20,000 limit).
- **Three kinds of freedom** against one yearly cost (default: Goals yearly upkeep + living, `L.yearly` + `buy[].yearly`; editable): operational (owner path at Systemize or later, from `settings.founder.stage`), income (the company's after-tax payout), capital (needs `life ÷ (rate × (1 − invTax))` from the Goals assumptions; says when the Money plan reaches it). Classes `gq-co-`, `gq-fr-`.

## Founder journey map (v171)

- `founder.js`: under the seven gates, "To move on" (the gate's evidence) and "Drop the idea if" (`DROP`, one per gate), and a folded map of the brief's 13 steps (`JOURNEY`), each tied to the gate that proves it. Nothing new is stored. The opportunity score reads "your fit, not a chance of success".
- Five research directions were added to `notes` as ideas with status `new`, marked as hypotheses with no customer evidence.
- The freedom panel's classes are `gq-fdm-` (`.gq-fr` is the Collection's cost list).

## Money buckets, French practice, next chapter (v172)

- **Money.** Estimated (not yet paid) job income is flagged in `calc` (`incomeMonthly[].est`); In vs out says how much of "In this month" is an estimate and that "Kept" depends on it. The 7% projection tiles say "7%, future dollars". **Buckets** panel: Essentials (chequing vs the cap), Emergency reserve (not set), Business risk capital (his "up to $500", not an account), the move fund (`C.goals[0]`, with the monthly need to its date vs the 60% share), Long-term (TFSA), Spending (rest of the next cheque). Balances only where a real account holds them.
- **French** (`french.js`, HQ_FRENCH, `#french-root` under the workbook link): level he sets (A2–C1; "Not confirmed" until he does), a weekly minutes goal, speaking minutes called out, two-tap logging (skill, then minutes; optional note), recent entries with remove + undo. `settings.french = {level, levelAt, goal, log: [{d, k, m, n}]}`. `HQ_FRENCH.summary()` for other modules.
- **Next chapter** (`chapter.js`, HQ_CHAPTER, `#goals-chapter`, Goals › Overview only): days to the first savings goal's date, then measured rows from his records (move fund pace, Economics pace via `studyPace`, French this week, Founder gate) and five decisions he marks open → proposed → confirmed (`settings.chapter.items`). Nothing is verified for him; the card says so. Classes `ch-`.

## Today: one "what next" (v173)

- When the briefing is on screen, the old next-move card (`#hero`) is hidden (`#today:has(#pw-today .pw-brief) #hero`): the briefing says what matters and the plan's Now row is the step in hand, so Today no longer gives two different "next" answers. Remove that one CSS rule to bring it back.
- From noon, the unlogged morning numbers fold to one line (`.pw-fold`) instead of a full card.
- The briefing's work line says "after today: Tue 3:30 pm" (it always meant the next shift after today's).
- Founder "To move on / Drop the idea if" lines render text (they showed `[object HTMLSpanElement]` in v171). The move-fund monthly need uses `daysUntil ÷ 30.44` in both Money and Goals, so the two agree.
- (v174) School task ticks are 26px on touch screens; the company inputs fit one row on a laptop.

## State after the final pass (Dec 14, 2026)

- Restore point before the pass: v168, commit `eada424` (`git revert` the v169–v174 commits, newest first, then the normal release steps). Data added during the pass is additive only: profile fact `born`, five `notes` ideas, and the new `settings` keys `french`, `chapter` (created only when he uses them). Older versions ignore them.
- Not verifiable from Claude's side: Mail and Calendar need his Google sign-in in the browser (pop-up), so their flows weren't exercised; push notifications on the iPhone.

## Drag your future fix (v175)

- Dragging a pin only moved it one year, then the drag died and the panel stayed in drag mode: every redraw rebuilt the pins, removing the pin under the finger. `placePins` now keeps pins by id and only moves/relabels them; drag move/up listen on `window`. Checked with mouse and touch (tray → line, pin sideways, pin → bin).
- Subscriptions: ChatGPT Plus added to `costs` (`s2`, shared, C$31/mo estimated from US$20, same rate as Claude Pro was; confirm with card statement).

## Life game 2 (v176)

- **Engine** (`calc.js`, tested; saved games without `v: 2` are dropped). New state: `energy` and `people` (0–100), `skill` (0–10), `reserve` (safety net), `fit`, `sys`, `off`/`bizOff` (months without job or business income this year), counters `setbacks`, `screwups`, `burnouts`, `folds`, `debtYears`, `lost`, `retSum`. Cards cost energy or people; business odds rise with skill and fall when tired; growing, hiring and buying a company can backfire. 0–2 weighted events a year (`EVENTS`, `w(st)`, mostly setbacks: injury, hours cut, car, rent, burnout, breakup, unpaid client, business folding…). Energy under 25 always means burnout. Costs hit `reserve` first (`hit`). Negative money grows 9% a year.
- **Score** `calc.gameScore`: freedom (600 + 15 per year left, else 6 × % of the way) + 10 per memory + people − 60 per burnout − 50 if in debt; every part shown. `calc.gameSummary`: moves, story lines, hardest hits, luck (average market year minus the expected rate).
- **Screens** (`lab.js`): meters for energy/people/skill, setbacks in red, a warning above the cards (low energy, neglected people, debt), end screen with score parts and rank. Scoreboard: the best 10 runs in `hq_lab.best` (score, parts, story, moves, hardest hits, year by year, Replay this luck) and, from 3 runs, what the best 5 have in common, with a line that the odds are the game's, not real ones.
- Balance check (400 seeds, made-up start): sensible play > random > resting every year > grinding into burnout.

## Life game 3: realistic (v177)

Replaces the v176 engine (saved games and best runs without `v: 3` are dropped). He asked for it "hella realistic", with more options, and no hockey injuries.

- **Money flow.** Today's dollars. Each year: take-home `pay` × months worked (EI pays 55% for layoff/health months) + business profit × 75% (after tax) − loan payments − `costs` × 12, then markets. Shortfalls hit the safety net, then investments; negative money grows 10% a year. Start: `X.jobMonthly` (typical cheque × 26 ÷ 12) and costs = pay × (1 − `X.saveShare`).
- **Economy.** `normal | boom | recession` (about one in ten years, often two in a row). Recessions: markets −12% ± 18, layoffs ×2, business closures ×1.5, slower business growth, home prices −6%.
- **Careers.** Job → apprenticeship (4 levels, 88% pass each year, pay 60–90% then `J_TRADE` $5,100/mo), college (2 yrs, `DIPLOMA`), university (4 yrs, `DEGREE`), switch jobs, ask for a raise, extra shifts, course, move to Switzerland. Lifestyle creep: a third of every raise becomes costs (unless costs were cut that year); costs +1% a year.
- **Businesses** (`BIZ`): service, online, software, bought. First year finds out if anyone buys; closure chance by age `HAZ` (fits StatCan: ~1 in 4 in year one, ~63% alive at 5) × type × recession × skill; growth by effort, push, staff, skill, energy, with a size drag. Buying: price = down ÷ 20%, profit = price ÷ 2.6 (BizBuySell), 7-year loan at 9%, 8–35% chance the books lied. Selling at 2–3× a year of profit. A business that can't pay you two years running is wound down; a failed one with a loan costs half of what's left.
- **Life.** Move out (forced from 21–24), move in together, marry, kids (+$1,000/mo for 18 years), buy a place, gamble, trips, people, health. Events each have their own yearly chance (`EVENTS[].p`), several can land in one year. Consumer proposal when debt passes 18 months of costs (at most once every 7 years).
- **Hand.** Four random moves + "Keep things as they are". Sources are named in the intro; everything else is labelled an estimate.
- Balance (400 seeds, made-up start, $1.5M target, 30 years): trade path median $1.5M with 68% reaching it; founder/buyer median ~$0.7M, 28–30% reach it, ~20% end in debt; drifting median ~$0.4M.

## Level Up (v179)

- **What.** Its own tab (`data-tab="game"`, sidebar under Goals, star icon), `game.js` (HQ_GAME), classes `gm-`. He asked for his life as a game, BitLife-style, competing only against himself, with small losses. This deliberately relaxes the v163 "no streaks or scores" tone rule for this tab only: Life, Today and Review keep it.
- **XP** (`calc.xpEvents`, `XP`): strength 50, run 30, mobility 15, Economics task 30, meal cooked 20, French 1/min (max 40 a day), experience 25, check-in 10, commitment done 10 / partly 5, a 7.5 h night 15, phone under his `discipline.target` 15. Losses: commitment missed −5, phone over target −10. Work clashes, moved and rest cost nothing. Only logged records count.
- **Levels** (`levelOf`, `lvStart` = 75·(L−1)·L: level 2 at 150, 10 at 6,750) with ranks (`RANKS`). `xpRun` never drops below the start of the highest level reached.
- **Screen.** Profile card (level ring, rank, age from the `born` fact, weight in lb from `day_log.weight_kg`, XP bar), boss fight (`settings.game.boss = {name, date}`, he sets it), You vs last week (against last week's pace up to the same weekday, and the whole week), Life stats (`lifeStats`, five 0–100 bars over 14 days), Lift ranks (`liftRanks`: estimated max ÷ bodyweight against rough tiers in `LIFT_STD`, Bronze → Champion; needs a weigh-in), Your story (last 7 days of XP lines), Personal bests and badges (`gameBests`), Rewards (`settings.game.rewards = [{id, what, level, got}]`, Claim once the level is reached), How XP works.
- **Level-up moment.** Full-screen overlay with confetti when the level is higher than `hq_game_seen` (device) and the tab is on screen. Reduced motion respected.
- All maths tested in `tests/calc.test.js` with made-up numbers.

## Level Up 2 (v180)

- **Seasons** (`seasonOf`, `seasonTier`, `seasons`): Season 1 runs until 1 Feb 2027 (he asked), then one per calendar month. Tiers Bronze → Champion by season XP (500 … 7,000 for 30 days, scaled to the season's length; Season 1's length counts from his first event). A finished ranked season pays 50–300 coins. Season XP resets; the level never does.
- **Skills** (`SKILLS`, `skillOf`, `skillLevels`): nine, each levelled from events tagged with `skill` (curve 25·(L−1)·L).
- **Boxing**: logged in the tab (`settings.game.boxing = [{d, min, kind}]`; HQ can't read Jab Club's own storage, it's another site). 2 XP a minute, up to 60 a day. Rank by total minutes (`BOX_RANKS`, Rookie → Champion). Link to Jab Club.
- **Daily quests** (`dailyQuests`): check in + body + brain on one day = +30. **Weekly challenges** (`WEEKLY`, `weeklyProgress`): 4 lifts, 2 runs or boxing days, 5 check-ins, 60 min French, +100 each, dated the day reached.
- **Boss fights** (`bossWins`, `bosses`): beat your own record (a ranked lift's estimated max, longest run, longest boxing day) = +150. The first record never pays. The countdown to a date is now "Big day".
- **Also XP**: shift worked +20 (dates before today), founder evidence +25 (`hustle`).
- **Coins and shop** (`coins`): 1 per 10 XP earned (losses don't take coins) + season rewards − spent (`settings.game.spent`). Day off pass 150 (today or tomorrow, in `settings.game.passes`): that day's missed commitments and phone-over-limit cost nothing. Starter treats (`STARTER` in game.js) until he edits the shop (`settings.game.shop`).
- **Player name**: `settings.game.name`, tap the name to change. Feed shows the last 5 days.

## Level Up 3 (v181)

- **Wraps** (`calc.wrap`): Monthly wrap (this month; the 1st–3rd show last month) and Year wrap (the first week of January shows last year), full-screen story slides (tap right/left, arrows, Esc). Only what happened; nothing judged.
- **Goals** (`settings.game.targets = [{id, type, created, …}]`, `calc.targetStatus`): lift (est. max lb), run pace (sec per km over km), run distance, bodyweight (lb, with `startLb`), boxing minutes, custom (Mark done). Reached = the first qualifying record on or after `created`: +200 XP (`XP.goal`). Suggestions: next tier of ranked lifts, 5:00/km over 5 km, +5 lb, 300 boxing minutes.
- **Ranks card**: lifts + run pace (`runRank`, `RUN_TIERS` in sec/km, best over runs of 1 km+) + boxing. New boss: fastest pace.
- **Copy rule (he asked)**: no "log it to see it" nagging in this tab. Empty states are short and neutral ("Unranked for now", "—").

## Quick log (v182)

- Top of Level Up: a 🎙 Talk button (the browser's own speech recognition, `webkitSpeechRecognition`, en-CA; only shown where it exists) and a text box. `calc.parseQuick` (tested, plain rules, no AI, no server) turns one sentence into entries; he sees them with checkboxes before "Save all".
- Saved where they already live: runs → `workouts` (kind cardio, minutes, km); French → `settings.french.log`; weight (lb → kg) → `day_log.weight_kg`; boxing → `settings.game.boxing`; gym/mobility → `settings.game.quick` (XP only: no sets, so it never touches the training program); meals → `settings.game.meals` (+10 XP each, up to 50 a day); Whoop strain/recovery/sleep % → `settings.game.whoop` (one row a day, +10 XP, shown on the profile card).

## Level Up 4 (v183)

- **Layers** (`calc.layers`, run inside `xpEvents`): combo (each 100+ XP day in a row adds 10% of that day's positive XP, max +50%; a quiet day resets), comeback (+50 on the first 100+ day after 2+ quiet days), day events (`dayEvent`: about one day in seven from a hash of the date; double XP, boss rush, get out there), Whoop recovery (green 67%+ with a boss beaten +50; red under 34% with mobility or a run +20, less than a normal training day so bad sleep never pays), weekly bounty from his lowest form stat (`bountyFor`, +150), co-op quest he ticks (`settings.game.coop`, weeks), hard mode weeks (`settings.game.hard`: doubled challenge targets, +50 each hit).
- **Whoop**: strain, recovery, sleep score, resting HR, HRV through Quick log (`parseQuick`); sleep score 80%+ = +20.
- **Health extras**: skincare (+10, up to twice a day, `settings.game.skin`), skipping rope (2 XP/min, max 40, in `settings.game.quick`). Shop starter items are health-first (weighted rope, skincare, sauna/massage, gloves/wraps) — he doesn't want the game focused on money.
- **Streak and shields** (`calc.streak`): check-in streak on the profile; a shield (100 coins) fills yesterday when the day before was checked in (`settings.game.shields`).
- **Titles** (`calc.titles`), wear one (`settings.game.title`). **Loot**: every boss pays 25–100 coins (`lootFor`). **Rival ghost**: last 7 days vs the same 7 days a month ago. **Avatar ring** changes at levels 5, 10, 20.
- **Unlocks**: Shop and Wraps at level 2, Skills and Titles at 3, Hard mode at 5; locked cards say what they do.
- **No prestige**: he turned it down ("I'm not resetting my actual body").

## Level Up polish (v184)

- **Sections** (`.gm-nav`, remembered in `hq_game_view`): Home (profile, Log, today's quests, season, you vs last week, closest win), Quests (weekly challenges, missions, goals), Progress (skills, ranks, bosses, bests and badges, current form, gain tracker, boxing), Shop (shop, rewards, titles), Story (wraps, player card, game settings, your story, how XP works). Card headings are small uppercase labels.
- **Game feel**: when total XP goes up while the tab is open, a short Web Audio chime, a vibration where supported, and a floating "+N XP" (`feel`). Sound can be turned off (`settings.game.sound`); reduced motion hides the float.
- **Intro**: 4 slides on first open (`hq_game_intro`), replayable from Story › Game settings.
- **Player card**: a 1080×1350 PNG drawn on a canvas (season rank, total XP, top lift ranks, run pace, top skills), shared through the share sheet or downloaded.
- **Gain tracker**: weight in lb as an SVG line with his weight goal as a dashed line. +25 XP per new whole pound above his first weigh-in (`XP.pound`).
- **Sleep boss**: a week with 5+ logged nights averaging 8 h = boss (+150 and loot). **Chests**: about one in five body entries pays 10–30 coins (`chestFor`). **Walks**: "walked 30 min" = +10.
- **Today**: a small Level Up bar with today's quests above the briefing (`#gm-mini`); tap opens the tab; can be hidden (`settings.game.onToday`).
- His player name is set in his `settings.game` row (not in code).

## Level Up review pass (v185)

- Profile card shows fewer numbers (no total XP chip). Boss icon is 🏆 (the ⚔ rendered like a close button). Badges fold under a "Badges · N of M" line, earned first.
- Log remembers his last sentences (`hq_game_recent`, this device) as one-tap "↺" chips.
- Removing a shop item asks first.
- Home-screen shortcut (long-press the HQ icon): `manifest.webmanifest` `shortcuts` → `./?tab=game`.
- The morning reminder reads "New day, new XP" and mentions the 3 quests (same timing and checks as before).
- **Mind** (v185, he asked): a sixth section (Home · Quests · Body · Mind · Shop · Story; "Progress" is now "Body"). Reading (`settings.game.reads = [{d, min, pages, book}]`: 1 XP a minute or 2 a page, max 40 a day), meditation and journaling (`settings.game.mind`, +10 each), all in the new **Mind** skill; French (French skill) and Economics (Smarts) count toward "Mind this week". `parseQuick` reads "read 20 pages of …", "meditated 10 min", "journaled"; French reading stays French. Title Bookworm (300 min read); the brains bounty counts reading too.

## Coins rebalanced (v186, his rule)

- `calc.coinFor(e)`: 1 coin for each completed thing, 2 for a training session (lift, run, boxing, quick gym), 3 for a big one (boss, goal, weekly challenge, bounty, co-op, hard mode, all three daily quests). Combos, comebacks and event bonuses are XP only; losses never take coins. Boss loot 2–5, chests 1–3, ranked seasons 5–30.
- Prices: day off pass 50 (about a normal good week), streak shield 20, starter shop 20–150. The feed shows the coins next to each line.
- (v188) Starter shop is his pick: weighted skipping rope, one pair of weighted boxing gloves, a haircut, dinner out, treat day, cheat meal, guilt-free phone night, guilt-free gaming. Skincare is out of the shop (he needs it; using it still earns XP).
- (v190) One-time items (`once: true`: the weighted rope and gloves, or any item he adds with "Buy once") show "Owned ✓" after buying and can't be bought again (matched by `spent[].item`).
- (v191) Recovery XP, kept very small (he asked): sauna +5 and cold plunge +5 (once a day each), hot tub +2, all Health; he has a sauna and hot tub at home and wants saunas about 4 times a week, so "4 saunas" is a fifth weekly challenge worth +30 (`WEEKLY` rows can carry their own XP). One-tap Sauna / Hot tub / Skincare chips in Log; `parseQuick` reads sauna, hot tub, cold plunge / ice bath / cold shower.
- (v192–193) **Private goal** (Mind section): "Kept it today" +15 XP, "Slipped" −30 XP, the biggest loss in the game (he asked: it's the number one thing he wants to stop). Never costs a level or coins; Undo today. Stored only as dates in `settings.game.privateDays` / `privateSlips`; labels are only "Private goal …", never on the player card. It does not read or write the encrypted Private area; keep the two separate.
- (v194) **Getting outside**: a walk (+10 XP, one-tap "Walk outside" = 20 min) and a ski day / hike / snowshoe (+20) are kind `outside` and pay 2 coins each; they count as the body quest. **Quest jackpot**: all three daily quests cleared on all 7 days of a week = +50 XP and 15 coins, dated Sunday.
- (v195) **Phone away** (Home): Start sets `hq_game_phone` (start time, this device), "I'm back" logs the minutes to `settings.game.phonefree = [{d, min}]` (max 12 h a session). Each full hour in a day = +5 XP and 1 coin, up to 6 hours. Quick log reads "phone in another room for 2 hours". Self-reported; HQ can't see his screen time.
- (v196) **Level trials** (`calc.TRIAL`, `trialFor`, inside `xpRun`): XP alone can't level him up (he asked: no farming one thing). From level L to L+1 he also needs, since his last level-up, lifts (2, +1 every 4 levels), runs/boxing/rope (1, +1 every 6), mind work (2, +1 every 4) and check-ins (2, +1 every 4). Extra XP banks (`lv.ready`, `lv.banked`); one level per finished trial. The trial shows under the XP bar and on the Today bar when the XP is full.
- (v197) Trials ease on work weeks (he asked: a long work week shouldn't demotivate him): every 3 shifts since the last level-up take 1 off each target, never below 1 (`eased` in `xpRun`; `trial[].full` keeps the normal number). Shifts still earn +20 XP and a coin.
- (v197) **Look**: an original SVG fighter (`fighter()` in game.js) inside an animated level ring: shoulders widen with Strength form, gloves once he's boxed 60 min, headband colour by tier, a belt from level 10, a smile and sparkles when today's quests are clear; idle breathing, blinking and an occasional jab. Apple-style quest rings (body, brain, check-in) on Today's quests. Coins and today's XP count up from what he last saw; cards slide in; bars fill on open; the level-up screen shows the fighter on slowly turning rays. All motion stops with reduced motion.

## One place for each thing (v198, his rule)

He finds HQ crowded when the same thing is said more than once. Rule from now on: **each fact has one home; other pages link to it, they don't repeat it.** Before adding a line, check it isn't already shown on that page or is the job of another tab.

- **Today.** Briefing: no "Next" row when it would only say "approve the three" (the card asks itself) or repeat What matters; "Realistic" only as a warning (hard day, short sleep, under 2 h); no Work row (the shift is in What matters and the plan; earnings are on Money). The quote under the greeting hides when the briefing shows (its principle is the one quote). Level Up bar: level and today's XP only (quests and the trial live in Level Up). Needs you: no School line. Money card: the total and its line only (accounts, TFSA, next cheque are on Money). Coming up: no shift that starts today, no trips (Next trip card and Goals); hidden when empty.
- **Money.** Chequing, savings and TFSA appear once, in Buckets (each bucket opens its sheet); the Checking tile only appears when there's money to move. No "Spending and experiences" bucket (it's in Next payday). The Meadow Park tile only shows when other income exists; otherwise "In this month" says Meadow Park and opens the job sheet.
- **Goals › Next chapter.** Days left and the decisions only; the move fund (Money), Economics (School), French (French) and the company gate (Ideas) are no longer copied in.
- **Life overview.** The date only; the shift and next session aren't restated above the cards.
- **Level Up › Log.** No Whoop line (recovery is on the profile card).

## Life game 4: fair, with ways out (v199)

He felt "always in debt, a little rigged". Checked first from his real start (400–1,000 seeds): sensible play never went into debt; random picks did about half the time, because a few moves (kids, university, quitting for a weak business, buying a company, upgrading your life) wrecked monthly money without saying so, and there was no way back.

- **Previews.** `calc.monthlyKept(st)` = pay + business after tax − loan − costs − student loan payment. Cards whose effect is certain (`PREVIEW`) carry `kept: [now, after]`, shown as "Each month: $A → $B" (red when it goes negative). The stats show "Each month" (today's numbers).
- **Ways out.** `rescue` cards: Consolidate the debt (6% instead of 10%, needs a job; `st.debtRate`), Move back home, Sell things you don't use. When money is going backwards (`cash < 0` or monthly < 0), one card in the hand is always a way out (or Cut costs / Extra shifts).
- **Realism fixes.** Tuition and a school-year shortfall (up to $10k/yr) go on a 0% student loan (`st.sloan`, Canada and BC student loans are interest-free), repaid over ~10 years after graduating. Kids +$800/mo after the Canada Child Benefit (estimate). His real savings start as the safety net (`X.bank`, savings accounts).
- **Depth.** New moves: Find a mentor (skill +2, businesses close less often), Weekend gig work (+$7,200 that year), Rent out a room (own home, −$900/mo). Each year shows its money: pay, business, student loan in, living, student loan payments, setbacks and big costs, debt interest, and the year's total (`entry.flow`, `entry.interest`, `entry.loan`).
- Balance (1,000 seeds, his real start, $1.5M target): an attentive player (random, but skips cards that go negative and takes a way out in debt) ends in debt 6% of runs, reaches freedom 34%; sensible play 0% debt, ~84% freedom.

## Life game 5: entrepreneurship (v200)

He wanted it "more about entrepreneurship and not just burnout the whole time". Measured first: a founder burned out ~3.7 times in 30 years and was hit ~1.5 times a year, mostly by small life costs; businesses ended with <1 owned and no exits.

- **Business moves** (`BIZ_MOVES`, `START_MOVES`, tagged "Business" on the card): Talk to 20 potential customers first (`st.validated`: the next business starts ×1.4 and closes less in its first 2 years), Raise your prices, Test a new sales channel, Bring in a partner for half (`b.share` 0.5, faster growth, energy back), Take a growth loan ($50k, ~7 years), Hire a manager and start your next one (the business moves to `st.holdings`, run for 75% of its profit), Sell one of your companies (2.5×), and an offer to buy your business (event `buyer` sets `st.offer`; the "Accept the offer" move is shown the next year, always). Exits counted in `st.exits`.
- **Hand.** With a business, two of the four moves are business moves; without one, one way to start is always there. A rescue still comes first when money is going backwards.
- **Companies you own** (`holdings`): ~2% real growth a year, 3% close a year (6% in a recession), a manager can quit. Their profit after tax is income. With no job and no business of your own, if they don't cover ~80% of living you go back to a job.
- **Business events**: a big client, a buyer's offer, a copycat, supplier costs, partner disputes.
- **Burnout is a risk, not a constant.** A normal year gives back 6 energy; a business beside a job costs 8, full-time 4 (a team or a partner gives it back). Burnout: 12% a year under 30 energy, certain under 15. Push costs 12, extra shifts 15. Small life costs are rarer (car 10%, rent 15%, laptop 6%, dental 3–6%, impulse 5–15%).
- **Score** adds 60 per company owned and 50 per business sold; the end story says how many were started, owned and sold. `calc.bizStage(b)`: Finding customers → Early → Growing → Profitable → Runs with a team.
- Balance (500 seeds, his real start, full 30 years): aggressive founder ~4.8 businesses started, ~1.1 owned at the end, ~0.7 sold, ~1.9 burnouts; careful player ~0.8 burnouts. Attentive random player: ~2% end in debt, ~50% reach his stop.
