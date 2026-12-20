# Architecture

## Data model

```js
PLAN = { name, startedISO, days: [ { id, name, tag, av, warm, items:[ {ex, sets, reps[], lo?, wu?, rest?, super?} ] } ] }
LIB  = { exerciseId: { n, g: group, m?: {muscle: 1|.5}, alts: [...], c: [form cues], custom?: true } }
```

`reps[]` is the top of the rep range per set and `lo` the bottom (absent: a default
from the top, see `loFor()`); `wu` is the number of warm-up rows shown above set 1,
which are not planned sets.

`g` is the coarse group (Chest / Back / Shoulders / Arms / Legs / Core, or Other for a
custom exercise), used to sort lists. `m` is what the exercise trains, keyed by
`MUSCLES` ids (chest, back, shoulders, biceps, triceps, quads, hamstrings, glutes,
calves, core -- abs and lower back, added 2026-10-26): 1 for the main muscle, .5 for a helper. Every built-in entry has one;
custom exercises don't (nothing stored changed when `m` arrived), so
`musclesFor()` gives them `MUSCLE_DEFAULT[g]`, and gives an `alt::` key the
muscles of the slot's exercise, or of the library exercise that lists it.

The plan references exercises by id. **All logged data is keyed by exercise id**, so
moving an exercise between days, reordering, removing, or re-adding preserves
history. This is the central design decision.

`rest` is seconds between sets for that slot, used by the auto-starting rest timer;
absent means `REST_DEFAULT` (60s), which is what every plan saved before 2026-09-16
gets without migration. Three built-in presets exist (`PRESETS`): `BEGINNER_PLAN()`
(full body beginner, dumbbells and machines), `DEFAULT_PLAN()` (push/pull/legs) and
`FULL_BODY_PLAN()` (3-day A/B/C, source of record `docs/full-body-plan.json`);
`loadPreset()` snapshots the outgoing plan into `gt4_routines` first unless an
identical one is already saved.

`super: true` pairs an item with the *next* item in the day as a superset
(`ssRole()`/`ssPartner()`): the cards render joined, no rest timer fires after the
first half (the bar points at the partner instead, `restCue()`), and the second
half's `rest` is the pair's rest (`restAfter()`). A chain of flags is one long round.

Two things are *not* keyed by exercise alone: `gt4_prev` and `gt4_cur` are keyed
`dayId -> exId`, and `gt4_swaps` is keyed by `exId` only, so an exercise that
appears on two days is swapped on both. The inline "last" hint (`lastSrc()`) covers
the prev gap: this day's prev, else the same exercise's prev on the most recently
finished other day, else the top set from history (weight only), else pre-v4
legacy weights. So a new preset shows real numbers from its first session.

## Storage keys

| Key | Contents |
|---|---|
| `gt4_plan` | the editable plan |
| `gt4_cur` | in-progress session `{dayId: {exId: [{w,r,done,t?,rt?}]}}` -- `t` is the set type: undefined ('work'), 'warm', 'amrap', or 'drop'; `rt` is true once the reps were typed or stepped (a ticked set without it is flagged as unconfirmed); `wt` is true once the weight was typed or stepped (a carried-forward weight never overwrites it, and a place switch keeps it). An item with `wu` warm-up rows has them first, so working set i is at index `wu+i` |
| `gt4_barweight` | plate calculator's bar weight, kg (default 20) |
| `gt4_notes` | `{historyKey: text}`, per-exercise persistent notes (machine settings, bench angle, grip width) |
| `gt4_prev` | last completed session per day `{dayId: {exId: [{w,r,done,t?}], _date}}`, drives the "last" hint; `_date` (from 2026-09-16) ranks days when `lastSrc()` falls back to another day |
| `gt4_hist` | `{historyKey: [{date, top, reps, vol?, sets?, at?}]}`: one entry per lift per date, in date order (`addHistEntry`) -- `vol` (sets x reps x kg, working sets only) is present from 2026-09-11 onward; older entries lack it and count as 0 toward volume stats rather than being guessed at. `sets` (every ticked set, `{w, r, t?, ts?}`) from 2026-09-23; `ts` (tick time, ms) from 2026-12-20, used by `learnedRest` |
| `gt4_dedupe1` | set once the one-off duplicate-session clean-up (`dropDupeDays`) has run |
| `gt4_planfix1` | date the 2026-12-20 plan changes (`runPlanFix`, `90-migrate`) were made to the live plan; the plan before them is saved as the routine "Before 20 Dec changes". Not in backups |
| `gt4_checkin` | Monday (ISO date) of the week whose check-in card was dismissed |
| `gt4_monthseen` | `YYYY-MM` of the monthly review card last dismissed (UI state, like `gt4_checkin`; not in backups) |
| `gt4_weektarget` | sessions/week target shown on the main screen (default 3) |
| `gt4_routines` | `[{id, label, savedISO, days}]`, named snapshots of `PLAN.days`, switchable from the plan editor |
| `gt4_swaps` | `{exId: alternativeName}` |
| `gt4_custom` | user-created exercises |
| `gt4_legacylast` | weights recovered from older versions |
| `gt4_warm` | warmup ticked, per day per date |
| `gt4_bodyweight` | `[{date, kg}]`, one reading per day, sorted; logged from Progress or the post-session summary; in backup and CSV (as an exercise row named "Body weight") |
| `gt4_start` | `{dayId: ms}`, when the first set of the in-progress workout was ticked. It dates the workout when it is finished, flags it as unsaved on a later day (`85-unsaved`), and feeds the summary's minutes. Restarted when the only ticked set is a new one; cleared on finish or discard. Not in backups |
| `gt4_startat` | `{dayId: 'gym'\|'home'}`, where that first set was ticked. A workout saved on a later day keeps this place and its swaps; one finished the same day uses the current place. Moves with a mid-workout place switch; cleared with `gt4_start`. Not in backups |
| `gt4_autobackup` | `{date, file}` of the last successful POST to `/api/save` (see `serve.py`); shown in the Data panel |
| `gt4_incs` | `{historyKey: kg}`, per-exercise weight jump overriding the kit default (`incFor()`); 0 = bodyweight, reps only. In backups (`incs`) |
| `gt4_place` | `'gym'` or `'home'`, where today's session is; stays on the last pick. In backups (`place`) |
| `gt4_effort` | `{date: 'easy'\|'solid'\|'hard'\|'off'}`, one rating per session date. In backups (`effort`) |
| `gt4_homeswaps` | `{exId: altName}`, swaps chosen at home (`''` = keep the planned exercise); the gym map stays in `gt4_swaps`. In backups (`homeSwaps`) |
| `gt4_myalts` | `{exId: [name]}`, swap names typed on the swap sheet (grips, attachments, straps), offered again for that exercise. Each logs under `hkey()` like any swap name. In backups (`myAlts`); a backup without it loads with none |
| `gt4_profile` | `{sex, bw}`: `sex` (`'male'`/`'female'`) for the gym comparison, `bw` one body weight number in kg (2026-12-20), used before the `gt4_bodyweight` log (`bodyNow`). In backups (`profile`); a backup without it loads with none |
| `gt4_targets` | `{historyKey: [Beginner, Novice, Intermediate, Advanced, Elite]}`, kg one-rep maxes Ross types per lift (`71-strength`, 2026-12-20), five ascending numbers (`cleanLevels`). In backups (`targets`); bad rows are dropped on import |
| `gt4_phases` | `[{kind:'cut', start, end, sets, stopped?}]`, cutting phases (`45-phase`). While one has no `stopped`, every plan item shows `min(sets, its sets)` working sets; the plan itself is unchanged. In backups (`phases`); a backup without it loads with none |
| `gt4_sessions` | `[{date, day, name, at, start, end, sets, lifts}]`, one record per Finish (`83-sessions`); `at` is `'gym'`/`'home'`/`'both'`, `start`/`end` ms (null for a workout saved on a later day). In backups (`sessions`); a backup without it loads with none |
| `gt4_sessnote` | `{date: text}`, one short note per session date (≤140 chars, stored as typed, escaped when shown). In backups (`sessNotes`); a backup without it loads with none |
| `gt4_active`, `gt4_theme` | UI state |

## Files on the phone (outside the app)

Kept by `serve.py` and the launcher, not by the app, so not in its backups:

| Path | Contents |
|---|---|
| `~/gym-backups/gym-backup-<date>.json` | one auto-backup per day, newest 20 kept; `gym-latest.json` is the newest again |
| `~/gym-backups/.offsite.json` | GitHub copy state: `{repo, files: {name: {hash, sha}}, last_ok, error}`. Only files whose hash changed are sent again; a new repo gets everything |
| `~/gymtools/offsite.json` | GitHub copy settings `{repo, token}`, chmod 600, written by `offsite-setup.sh`. Absent means the copy is off |

## Storage modes

`Store` picks one at boot:

1. `claude` — `window.storage` (Claude artifact)
2. `local` — `localStorage` (served over http://)
3. `none` — neither (file:// in Chrome); state mirrors into `location.hash` so a
   refresh survives, and a banner tells the user

## PB rules
A personal best is a heavier top set, **or** the same weight for more reps. `pbOf()`
returns `{w, reps, bestReps, sessions}`; `pbCheck()` compares the live session.

## History keys and swaps
`hkey(exId, alt)` decides where a set's history lives:
- No swap: the exercise's own id (`bench`).
- Swapped to a name that matches another library exercise's display name
  (case-insensitively): that exercise's own id — a "Bench Press" alternate on
  Incline day merges straight into Bench Press's own record, because it's the
  same lift.
- Swapped to anything else: a global `alt::slug` key, keyed by the alternate's
  name alone — not by which exercise it was swapped in for. "Machine Chest
  Press" is listed as an alt on Bench, Incline and Push-ups; all three produce
  the same key, so its PB is one number no matter which slot it stood in for.

`variantMap(exId)` returns `{key: displayName}` for an exercise and its
alternates, so a swap (or an empty variant) can still show a sibling's best as
a reference point.

## Migration
`MIGRATE` maps ids from every prior version to current library ids. `pullLegacy()`
reads old history blobs; `pullLegacyWeights()` recovers weights from sessions never
"finished". Both run only when `gt4_hist` is absent. `migrate()` additionally
recovers pre-2026-09-10 swap keys (`baseId::slug`, one per base exercise a name was
swapped into) onto the current `hkey()` scheme, by matching the slug back against
the base exercise's alt list and re-deriving the key — so history logged before
this change merges rather than going dark.

## Known rough edges
- The test suite (`node --test 'test/*.test.js'`) runs the app in a `vm` sandbox
  with a stub DOM, so it covers logic but nothing rendered (see CLAUDE.md,
  "Testing")
- `innerHTML` throughout; safe because custom names/notes are stripped/escaped at
  input and render respectively
- Hand-rolled SVG chart in `68-chart.js`. Points with a date are placed by date
  and the dots shrink past 30, so a few months read fine; the range chips keep
  longer histories readable. No zoom or tap-for-value
- `app/sw.js` (see CLAUDE.md) caches the shell for offline use once loaded at least
  once over http://. It's network-first, so a brand new build shows as soon as the
  server has it; the cache only answers when the server can't be reached

### Set stamps (2026-12-01)
A ticked slot in `gt4_cur` also carries `al` (the swap name it was done as,
`''` = the planned exercise), `k` (its history key) and `at` (`'gym'` /
`'home'`). Finish files each group of sets by `k` and `at` (`setGroups`), so
one session can span both places. Slots ticked before this build have none
and use the swap and place at Finish.

