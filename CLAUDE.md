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

- **Colours.** Every dusk colour starts from the tokens at the top of `dusk.css`: ink navy `--bg #0A1020`, graphite panels, text `--fg #F1EFE9`, secondary `--muted #A3ACBD`, one amber `--amber #E8AC68`, `--green #69BE98`, `--red #D77D78`, `--blue #829DC8`. Change a colour there, not with a new override. Flat fills: no glows, no gradient buttons, no inset accent bars.
- **Today.** Top to bottom: the next move (`#hero`), four tiles (`#today-tiles`, drawn by `tiles()` in `deck.js`), then the plan with Coming up under it, beside Needs you. Weather is a chip beside the clock; tapping it opens the forecast.
- **The next move** is chosen by `pickNext()` in `calc.js` (tested): the latest step that has started and isn't ticked.
- **New.** Under Search in the sidebar on a laptop, in the middle of the bottom bar on a phone. Nothing floats over the page; don't bring back a floating button.
- **Sidebar groups.** Workspace, Strategy, Learning, System. Swiping on a phone follows this order.
- **Money wording.** Money received and money still to come are always labelled apart (`job.received` vs the estimate).
- **Lead cards (v129).** Each tab opens with one flat graphite card (the shared rule at the top of `tabs.css`). Big figures are ivory, never gradient text. Hover changes a border; nothing lifts or glows. Goals keeps its photography and was left as it was.
- **Automations.** One lead card per job, then Run history: one row per `activity_log` entry, the first sentence as the headline, the rest on opening the row. Status comes from the log's dates, never from a hard-coded label.
- **Obsidian** (Settings › Theme) is Dusk with other tokens: `body.theme-dusk.theme-obsidian` at the end of `dusk.css`. Near-black, no sky or mountains. Anything built for Dusk works in Obsidian as long as it uses the tokens.
- To look at a change before it is live: serve the repo locally and swap `vendor/supabase-*.js` for a stand-in that returns made-up rows (Playwright `route`). The real site needs William's login.

## Goals (v130)

- **Chapters.** `life_goals.chapters` is a list of `{name, from}`, where `from` is the name of the stop a chapter starts at. A heading is drawn above that stop. No `chapters`, no headings.
- **Road zoom.** "Next stops" shows the stop before the current one and the three after it; "Whole road" shows all. The choice lives in memory only.
- **What if.** Replaced by the Simulator in v131 (below).
- **Vision.** The button on the Goals hero opens the hero photos full screen. Arrow keys or a tap move on, Esc leaves. No auto-play, no captions beyond the name and its stop.

## Goals (v131): the opening and four views

- **Opening.** One photograph (`img/goals/dusk-zug.webp`, a generated image), a serif headline in the system serif (nothing is loaded), the stats row and a ring of stops reached. The slideshow is gone; the hero photos live in Vision.
- **Views.** Overview, Roadmap, Collection and Simulator are four panes of the one page (`setTab()` in `renderLife`); the choice lives in memory only. The cards under Goals (`#goal-cards`, trips, Details) show on Overview only.
- **Overview.** The journey by chapter, Capital allocation (yearly costs as "Kept invested", then each spot's one-time total) and Key destinations.
- **Collection.** Opens on one residence with what lives there; the arrow moves to the next. A home can carry `art: {url}` beside `photo` in `life_goals`: `art` is used on that feature only, with `photo` as the fallback.
- **Simulator.** Replaced What if. One monthly amount and a growth rate over 40 years, with `grow()` and `monthsTo()` from `calc.js`. It never writes to Supabase; the values are remembered on the device in `hq_sim`.
- **Today.** A photo behind the greeting (`dusk-peaks.webp`, not in Obsidian) and one card, `#today-goals`, that opens Goals. Goals and Today use a 1240px column.
- **Today cards (v133).** `renderTodayCards()` in `tabs.js` fills `#today-cards` (Financial position from the accounts, the TFSA and `worth_log`; Active projects from open `biz_todos` per business plus school; the next trip from `TRIPS`) and `#today-foot` (the four docs touched last; the last four `activity_log` rows). Read-only: it writes nothing.
- New class names start with `gq-`. Don't reuse short global names such as `.now` inside them: `styles.css` has global rules for some.

## Decided against (don't re-propose without a new reason)

- A framework, TypeScript or a bundler: 10,000 lines, one user, no build step is a feature.
- Lazy-loading tabs' data: the tables are tiny and the queries run in parallel.
- Keeping the Google token in memory only: it would mean a sign-in pop-up on every open.
- A chat assistant inside HQ: it needs a paid API key and a server function, and Claude already works on HQ from outside.

## Known small bugs (not requested yet)

- Timed tasks from earlier days can linger.
- There is no Content-Security-Policy. Adding one needs care: Google sign-in, fonts, the mail frame's inline script and the weather call all have to be allowed.
