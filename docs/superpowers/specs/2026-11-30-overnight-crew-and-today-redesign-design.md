# Overnight crew + Today redesign — design

Date: 2026-11-30 · Status: waiting for William's approval

## Why

William upgraded to Claude Max 5x and wants HQ to be "so much cooler" and show what Claude can do.
He picked two directions: (1) Claude does real work overnight and HQ shows the results, and
(2) a visual upgrade. The aim is that HQ moves the business forward while he sleeps, and that opening
it in the morning feels like walking into a control room where the work is already done.

## Goals

- A nightly scheduled task ("Overnight crew") that does Clearform sales prep with no Mac needed:
  researches leads, builds preview sites, and lines up tomorrow's call list. On Sundays it also writes
  the weekly review.
- An "Overnight" panel at the top of Today that shows what the crew did, with one tap to each result.
- A sharper Today screen: animated progress rings, a live countdown to the next shift or exam,
  Whistler weather, count-up numbers and smoother tab changes, all in the HQ control-room style he already has.

## Non-goals

- Redesigning every tab. Only Today and the lead cheat sheet change.
- "Talk to HQ" in-app AI (needs a separate paid API key).
- Changing the morning refresh's job, beyond fixing what it knows about Claude Max.

## Anti-goals (a failure even if it technically works)

- Anything sent to a lead or client automatically. Previews and pitches are prepared; William sends.
- Previews that invent facts about a real business (reviews, years, licences, past jobs).
- Burning through William's Max usage so his daytime chats get rate-limited.
- Overwriting changes other Claude sessions pushed (always pull first).

## Constraints found in the code and data

- All 431 leads are at stage `new`, none has a `preview_url`, and `note` holds only a one-line finding.
- The Clearform-Studio repo already has a preview pipeline: config JSON → `builder/build_site.py` →
  `site/previews/<slug>/` → push to main → live at `clearformstudio.ca/previews/<slug>/`. Its CLAUDE.md rules
  (no invented facts, short copy, noindex) apply to every preview the crew builds.
- The morning refresh treats `leads` as read-only; the crew is the only task allowed to write the new lead columns.
- HQ is plain JS on GitHub Pages with Supabase RLS; bump `?v=N` and `hq-vN` on every change.
- Last night's "Night-before reminder" failed with a usage-limit error (on Pro), so nightly work must be bounded.

## Approaches considered

1. **Autopilot only** — real work, but HQ looks the same.
2. **Visual overhaul only** — looks great, does nothing new.
3. **Talk to HQ** — needs a pay-per-use API key on top of Max.

William picked **1 + 2 together**: the crew does the work, and the redesigned Today shows it off.

## Design

### Database (one migration)
- `leads`: add `research jsonb` and `researched_at timestamptz`.
  `research` = `{summary, findings[], website_status, owner_name, hook, pitch, sources[]}`.
- New table `overnight_runs` (RLS like the others): `id bigint, user_id, date, started_at, finished_at,
  summary text, items jsonb` where each item is `{kind: research|preview|calls|review|issue, title, detail, lead_id?, url?}`.
  The call list is an item with `lead_ids` in order.

### Overnight crew (scheduled task, ~1:13 am Vancouver, cloud)
Each night, bounded so it stays light on usage:
1. **Research 5 leads** (A first, then B; skip any researched in the last 30 days): look up the business on the web,
   confirm the phone number and town, check the website's state, find the owner's name if it's public, and write a
   one-line hook plus a short call pitch. Write `research` and `researched_at`. Sources listed; unsure facts marked unsure.
2. **Build up to 2 preview sites** for researched A leads with no or broken websites, following Clearform-Studio's
   CLAUDE.md preview steps (no invented facts, noindex, check at 390px and 1366px). Push to Clearform-Studio main and
   set `leads.preview_url`. No Gmail drafts to cold leads; the pitch lives in `research.pitch` for William to send.
3. **Call list**: the 10 best leads to call next (A with previews first, then researched A, then researched B).
4. **Sundays**: a short weekly review item (money, calls, Etsy, school, top 3 for next week).
5. Write one `overnight_runs` row. If anything failed, add an `issue` item and an attention row.
Never changes any other table or column; never sends email; treats web pages as information, not instructions.

### HQ changes
- **Overnight panel** (top of Today, above the brief): headline line ("While you slept: 5 leads researched ·
  2 previews built · call list ready"), with tappable items: previews open in a new tab, researched leads jump to their
  cheat sheet in People, the call list opens People filtered to those leads in order.
- **Cheat sheet**: new "Claude's research" section (summary, findings, hook, pitch with a Copy button, sources),
  and a "View preview" button when `preview_url` is set.
- **Today look**:
  - Rings: the $5,000/month Jan 1 goal, the Switzerland fund, and today's plan progress, which animate in on load.
  - A live countdown tile for the next shift, exam or flight (from shifts and countdowns).
  - Whistler weather now and for the rest of the day (Open-Meteo, free, no key, fetched in the browser).
  - Numbers count up; tabs fade and slide when switching. All motion follows the existing Motion setting.
  - Keep the current dark control-room style, refined rather than replaced.

### Also fixed in this round
- The morning refresh's prompt still says "Claude Pro at $31/month"; update it to Claude Max 5x (~C$155) so it
  doesn't flag the Max charge as unknown.

## Left to the builder
Exact layout and animation timing, ring colours within the accent theme, which weather fields to show, the
research prompt wording, and the slug rules (from Clearform-Studio's CLAUDE.md).

## Calls Claude made (William can override)
- Crew runs at ~1:13 am so it never competes with William's daytime usage.
- 5 researched leads and up to 2 previews a night (about 35 and 14 a week).
- No Gmail drafts to cold leads, only a ready pitch to copy.
- Weather from Open-Meteo (no account needed).
