# Gym Tracker: context for Claude Code

## What this is
A workout tracker used on an Android phone, mid-workout, served locally from Termux.
Vanilla JS, no framework, no npm. Authored as modules under `src/` and concatenated
by `build.py` (stdlib only) into one self-contained file, `app/gym-tracker.html`.
That shape is deliberate.

## Who it's for, and what it has to be good at
One user, Ross. He is a beginner, training three days a week, in kg, mostly at a
gym and sometimes at home (adjustable dumbbells and a bench). His plan keeps
changing as he improves, and his history must survive every change.

He values three things. Every feature should serve at least one of them:

1. **Designing effective workouts.** He builds and adjusts his own plan, so the app
   should give enough feedback (sets per muscle, balance, session length) for him
   to know a plan is sensible.
2. **Tracking progression.** He should always know what to lift next and whether
   he is progressing.
3. **Visualising progress.** He should see progress over weeks and months, in a
   way that keeps him turning up. Motivation is a feature, not decoration.

`docs/TRAINING-PLAN.md` has his programme history, the kit his gym lacks, and what
he has tried and disliked (for example supersets in the beginner plan, face pulls,
and three leg exercises in one session). Read it before proposing any plan or
preset change.

## Product principles
Use these to decide between options.

- **Logging speed comes first.** A set that matches last time should take two
  taps. A change that adds taps mid-workout is the wrong change unless Ross asks
  for it.
- **Insight over storage.** Answer "am I getting stronger?" and "what do I lift
  next?" without him doing any arithmetic.
- **A stable plan, progressed set by set.** The coach suggests and he decides. Don't
  generate workouts or reshuffle his plan automatically.
- **History belongs to the exercise**, not to the day or the plan.
- **Local and offline.** No accounts, cloud sync, social features, nutrition or
  wearables. `docs/MARKET-REVIEW.md` explains why. The one thing that leaves the
  phone is the backup copy `serve.py` sends to Ross's own private GitHub repo
  (chosen 2026-10-14, see "Server"). The app itself never talks to anything but
  its own server.
- **Plain language in the UI.** Match the existing copy: short and direct, and any
  jargon is explained where it appears (e.g. the note under "Est. 1RM").

## Commands
```bash
python3 build.py                # after any change in src/; writes app/gym-tracker.html
python3 build.py --check        # exits 1 if app/gym-tracker.html is stale
node --test 'test/*.test.js'    # the whole suite; nothing to install
./serve.py                      # http://localhost:8000/gym-tracker.html, backups go to ./gym-backups/
```
Use the quoted glob. `node --test test/` fails on Node 22 and later because it no
longer accepts a directory.

## Hard constraints
- **Edit `src/`, ship one file.** The app is authored as modules under `src/`
  (`head.html`, `style.css`, `shell.html`, `js/NN-name.js`, `tail.html`) and
  `python3 build.py` concatenates them — byte-for-byte, no rewriting, stdlib only —
  into `app/gym-tracker.html`, which is **committed** and is what the phone
  installs. Never edit `app/gym-tracker.html` directly: the build test fails if it
  drifts from `src/`. Always run `build.py` before the tests and commit both.
- **One file out.** `app/gym-tracker.html` must stay self-contained and runnable by
  `python3 -m http.server`. No npm, no bundler, no runtime CDN, no vendored
  libraries (charts are hand-rolled SVG; extend `buildChart()` in `68-chart.js`).
  The one narrow, deliberate exception is `app/sw.js` (offline shell cache) — a
  service worker has to be a same-origin file by browser security policy, a
  `blob:`/`data:` URL can't be registered as one, so it can't be inlined into the
  HTML. It's still no bundler, no CDN, and the app works fully without it if it's
  ever missing (registration is wrapped in a no-op `.catch()`). Don't add a third
  file without an equally load-bearing platform reason.
- **Three storage modes.** Claude artifact storage, localStorage, and none (file://,
  falls back to mirroring state into the URL hash). Don't collapse this.
- **Migrate, never orphan.** Ross has real history from 13 Aug 2026 onwards. Any
  change to the data model migrates the existing `gt4_*` keys. Test it by importing
  a backup exported from the previous build.
- **Migration is load-bearing.** Several older key formats are migrated on boot.
  `dropDupeDays()` (a session saved twice a day apart) runs once at boot behind
  `gt4_dedupe1`, and on every import. `pruneDays()` (2026-12-01) runs at every
  boot and import: it removes `cur`/`prev`/`warm` for days in neither the plan
  nor a saved routine, and unticked `cur` prefills for lifts no longer in a plan
  day. It never touches history.
  Never remove `MIGRATE`, `pullLegacy`, or `pullLegacyWeights` without a replacement.
  `migrate()` also recovers pre-2026-09-10 `baseId::slug` swap keys onto today's
  `hkey()` scheme (see below) — keep that in step with `hkey()` if it changes again.
- **Every piece of user data is in the backup.** A new `gt4_*` key that holds user
  data goes into `backup()` and `applyImport()` (`76-data.js`) and into the storage
  key table in `docs/ARCHITECTURE.md`, with a round-trip test.
- **kg only.**
- **Custom exercise names are user input.** They're stripped of HTML-significant
  characters in `cleanName()` because the app renders with innerHTML throughout. If
  that ever changes, escape at render instead.

## How to work
- **Pushing to `main` deploys.** With the update URL set on the phone (README,
  "Deploying to the phone"), the launcher fetches `app/gym-tracker.html` from
  `main` on the next tap of the widget. Treat `main` as production and don't push
  a build that fails the tests.
- **Bump `BUILD`** in `src/js/20-plans.js` on every change, as the date plus a
  letter (e.g. `2026-10-14a`). It shows on the phone, so Ross can confirm which
  build he is running.
- **One change per commit.** Rebuild, run the tests, and commit `src/` and `app/`
  together. The message says what changed and what was tested.
- **Start a session with `docs/BACKLOG.md`.** It holds the agreed work, in order.
  Move an item to its "Done" section, with the commit hash, when it ships.
- **New ideas come from `docs/MARKET-REVIEW.md`.** Its proposals are not agreed
  yet. Confirm one with Ross, then add it to the backlog. Where the backlog and the
  review overlap, the backlog's order wins.
- **Phone first.** Every screen must work at phone width, one-handed, in both the
  light and dark themes.

## Server
`serve.py` (stdlib only) serves `app/` and handles `POST /api/save`, which the app
calls from `autoBackup()` after every finished session. It is embedded verbatim in
`termux/gym-setup.sh` as a heredoc and a test asserts the two match — edit
`serve.py`, then paste it into the heredoc (or regenerate) before committing.
`autoBackup()` must stay fire-and-forget: no UI, no error, if the endpoint is absent.

**GitHub copy** (`serve.py --offsite ~/gymtools/offsite.json`, passed by `serve.sh`).
When that settings file exists (`{"repo","token"}`, chmod 600, written by
`~/gymtools/offsite-setup.sh`), `OffsiteWorker` sends every dated backup to that
private repo through the contents API, stdlib `urllib` only. It sends on start,
after each save (`worker.wake`), and every `OFFSITE_RETRY` seconds while one is
waiting. `<backups>/.offsite.json` remembers each file's hash and sha, so only
new or changed days go up. A `.offsite.lock` flock keeps the server and
`--offsite-check` from sending at once. Rules that must hold:
- Refuse a public repo.
- Never print, log, or return the token.
- Never let a copy failure touch the save or the server.
- Errors are plain sentences, shown as they are.

`/api/status` reports `offsite: {enabled:false}` or `{enabled, repo, pending,
last_ok, error}`. The Data panel shows it, and the summary line asks it a few
times after a save (`offsiteAfterSave`), warning when nothing has got through for
`OFFSITE_STALE` (7) days. Tests use a fake GitHub on localhost via the settings
file's `api` and `retry` keys. Never point tests at the real API.

The Termux launcher (`serve.sh`, written by `gym-setup.sh`) self-updates: on every
tap it fetches `termux/gym-setup.sh` from the repo and re-runs it in
`GYM_SETUP_NOLAUNCH=1` mode when it has changed, so pushing a change to any
launcher script is enough. `test/launcher.test.js` runs that whole path against a
local server — keep it passing when touching `gym-setup.sh`. All remote fetches
carry a `?stamp` because raw.githubusercontent.com caches for ~5 minutes.

`app/sw.js` is network-first with the query string stripped from cache keys. Don't
go back to cache-first: the launcher URL has a fresh `?v=` stamp per tap, and
cache-first would either never match (offline broken) or show the previous build.

## File order
One script scope; later modules call earlier ones. `src/js/`:
`10-lib` (exercise library + cues) → `20-plans` (`DEFAULT_PLAN`, `FULL_BODY_PLAN`,
`BEGINNER_PLAN`, `PRESETS`, `MIGRATE`, `BUILD`) → `30-storage` → `40-state`
(helpers, PB, prefill, supersets, rest) → `45-phase` (cutting) → `47-maxtest` (max tests) → `50-render` → `55-rest` → `57-place`
(gym / home) → `58-coach` → `59-effort` → `60-progress` → `61-week` (sets per
muscle group, check-in, still-to-do strip, days done this week) → `62-cues` →
`63-compare` (Progress "How you're doing": span vs the span before) → `64-swap` →
`65-calendar` (Progress month grids) → `66-plates` → `67-histedit` (editing past
sets) → `68-chart` → `69-milestones` (milestones, monthly review) → `70-editor` →
`71-strength` (strengths and focus, bench standards, Strength Level links) →
`72-routines` → `74-theme` → `76-data`
(export/import) → `78-onthefly` (today-only extras, skips) → `80-bodyweight` →
`82-summary` → `83-sessions` (session log) → `84-autobackup` → `85-unsaved` (dating a workout, the unsaved-workout card) →
`86-actions` (finish) → `88-sheets` (focus, Escape, back button) → `90-migrate` → `99-boot`.
New module: pick a free number, end the file with a newline.

## Key concepts
- **History key**: `hkey(exId, alt)`. Unswapped, it's `exerciseId`. Swapped, it
  resolves the alternate's *name* — case-insensitively — against every library
  entry's display name first: if it matches a real tracked exercise (e.g. Incline
  swapped to "Bench Press", or Pull Ups swapped to "Lat Pulldown"), the key is that
  exercise's own id, merging straight into its existing history. Only when the name
  matches nothing does it fall back to a global `alt::slug` key. That global key is
  shared by name alone, not by which slot it was swapped from — "Machine Chest
  Press" is the same machine whether it stood in for Bench, Incline or Push-ups
  (it's listed as an alt on all three), so its PB must be one number, not three.
  Never go back to prefixing alt keys with the base exercise id — that was the
  original bug (PBs on a shared alternate didn't "translate" between the
  exercises it was swapped in for).
- **PB**: heavier weight, *or* same weight for more reps. Both count.
- **Rest**: per plan item, `it.rest` seconds, read through `restFor(it)`. Absent means
  `REST_DEFAULT` (60s) — that's the migration for every pre-2026-09-16 plan and
  routine, so never make `rest` required.
- **Typed swap names** (`64-swap`, 2026-10-26, Ross asked: grips,
  attachments, straps, a second machine): the swap sheet takes a typed name
  (`cleanName`), kept per exercise in `myAlts` (`gt4_myalts`, `myAlts` in
  backups) and offered again with a "Yours" flag and a × that drops it from
  the list but never touches its history. It's an ordinary swap name to
  `hkey()`: its own `alt::slug` history unless it matches a library name. A
  swap in use is always listed, even if its name is gone from every list.
- **Promoting an alt to a real exercise**: if a name that was only ever in some
  `alts:[]` list gets its own `LIB` entry (as Chest-Supported Row did), `hkey()` starts
  resolving that name to the new id. `migrate()` handles this generically — any
  `alt::<slug>` key whose slug matches a library name is merged into that id — so
  adding the entry is enough, no `MIGRATE` line needed.
- **Making a swap the planned exercise**: `promoteSwap(exId)` (the button under an
  active swap) rewrites the plan item on every day to the alt. A name that matches a
  library entry reuses that id; anything else becomes a custom exercise with the old
  main first in its `alts`, and `migrate()` moves its `alt::slug` history across — the
  same generic path as promoting an alt in `LIB`. Swaps themselves are global per
  exercise id and persist until switched back.
- **Today-only changes**: `it.extra` (added from the workout screen) and `it.skip`
  (skipped today) are flags on plan items, so they ride along with the plan in storage
  and backups. `doNewSession()` records history, then `endOfSession()` drops extras
  and clears skips. Anything snapshotting a plan (routines, `loadPreset`) goes through
  `cleanDays()`. Skipping also deletes the item's `cur` slots, so its prefills don't
  ride into `prev`.
- **Only ticked sets count.** `topOf`, `topWithReps`, `setVol` and `doneSets` all skip
  unticked slots, which still hold last session's prefill. Ties at the top weight go
  to the set with more reps.
- **History entries**: `{date, top, reps, vol, sets}`. `sets` (every ticked set as
  `{w, r, t?}`, warm-ups included and flagged) exists from 2026-09-23 on; older
  entries only have the top set, so every reader must fall back to `top`/`reps`.
  When an entry has `sets`, `top`/`reps`/`vol` are derived: `entryFromSets(sets)`
  is the only rule, used by `doNewSession()` (through `addHistEntry`) and by every edit in `67-histedit`
  (`histEditSet`, `histToggleWarm`, `histDeleteSet`). Never write `top`/`reps` on
  such an entry directly. Only entries without `sets` are edited by their top set
  (`histEditTop`). An edit never leaves a session without a working set; deleting
  its only set deletes the session.
- **Unsaved workouts** (`85-unsaved`, 2026-10-15): a workout is saved only when
  Finish is tapped.
  - Its date is the day of its first ticked set (`sessionDate()`, from
    `sessionStart` / `gt4_start`), not the day Finish is tapped.
  - A workout from an earlier day keeps the place it was trained
    (`sessionAt` / `gt4_startat`) and is filed under that place's swaps
    (`swapsFor()`). A same-day finish uses `PLACE`, as before.
  - A plan day with ticks from an earlier day gets a card on the workout
    screen (`staleCard()`, shown before the monthly and weekly cards): save it
    as that date, or discard it with a second tap (`discardSession()`, which
    never touches history).
  - `noteTick()` restarts the clock when the only ticked set is a new one.
  - History holds one entry per lift per date, inserted in date order by
    `addHistEntry()`. A second finish on the same date appends its sets and
    derives the entry again with `entryFromSets`; an entry without `sets`
    keeps the better top set.
  - Anything new that writes history goes through `addHistEntry()`.
- **Session note**: one per date in `sessNotes` (`gt4_sessnote`, `sessNotes` in
  backups), typed on the summary sheet beside the effort rating. Stored as typed and
  shown through `escHTML()`, unlike exercise names, which are stripped at input.
- **Rep ranges**: `it.reps` is the top of the range per set, `it.lo` the bottom.
  `lo` is optional — `loFor(it)` defaults it from the top (10 → 8, 12 → 8,
  15 → 12, else ~¾), which is the migration for every pre-2026-10-07 plan, so
  never make it required.
- **Coach** (`58-coach`): double progression, "top set + floor", from the last
  history entry for the slot's key. `judged(e)` drops warm-ups plus a ramp-up
  (leading sets >10% lighter than the top weight, marked or not); `setsNeeded()`
  works out how many working sets were due (a warm-up in a planned row uses one up,
  one in a warm-up row or an extra row doesn't). First of those at the top weight
  ≥ the top of the range and none below `lo` → `up` one jump; under `lo` two
  sessions running at the same weight → `down` to the weight before; `stall` (drop
  ~10%) when none of the last 3 sessions beat the best before them, unless the
  weight climbed at least a jump across those 3 (a reset under way); else `stay`.
  Everything but a hit carries `why`, shown on the card. No plan item (exercise not
  planned) → always `stay`. Jumps come from `incFor(k)`: kit defaults (DB 2, pin
  machine 5, else 2.5, bodyweight 0 = reps only), overridden per key in `gt4_incs`
  (in backups; moved by `promoteSwap`); the card's weight +/− buttons step by the
  same jump. Rep records (`repRecords`) are the heaviest weight for ≥N reps and
  feed a third PB kind, `range`. Estimated 1RM is displayed only for ≤10 reps
  (`e1RMShown`); `trendFor`/`stalled` still use raw Epley because they only compare
  an exercise with itself.
- **Warm-up rows**: `it.wu` rows above set 1, always typed `'warm'`, not planned
  sets. They prefill (and show "last") only from a past warm-up (`warmLast()`):
  the same row last time if it was a warm-up, otherwise the latest session with
  one, otherwise empty. Never a working weight. Loading a preset or routine
  rebuilds every untouched prefill (`refreshPrefills()`), so a newly added
  warm-up row never inherits the old plan's set 1. They're a plan property (kept by `endOfSession` and `cleanDays`), so
  `prev` lines up row for row. Anything indexing working sets in `cur` must offset
  by `wuOf(it)`: `done`, `updateProgress`, `applyCoach`, `removeSet`.
- **Start at the target** (2026-10-15, Ross asked): before a workout starts
  (nothing ticked on the day), `render()` calls `applyTargets(d)`, which sets
  every working set to the coach's weight for this session (`coach().w`) instead
  of last time's. Weights typed by hand, warm-up rows and drop sets keep theirs.
  Once a set is ticked the day is left alone and carryWeight takes over. The
  "last" hint under each set still shows last time's weight.
- **Coaching nudges** (2026-10-26, agreed with Ross; in `58-coach`):
  - `sinceJump(k)` / `sinceJumpTxt(k)`: sessions in a row at the current working
    weight, comparing the first set's reps and the total reps then and now. It's
    shown on the card and the chart page, so a weight that hasn't moved still
    shows progress.
  - A big default machine jump (`incDefault` ≥ 5, no `incs` override, over 5%
    of the weight) asks for 2 reps past the top of the range before "up". A jump
    set by hand on the chart page is used as it is.
  - `setNudge()` puts a note on the rest bar after a ticked set. A first set
    2+ reps past the top of its range gets "save some for sets 2 and 3". A set
    3+ reps down on the one before gets 30s more rest.
  - `warmSuggest()`: a warm-up row with no past warm-up prefills about 55% of
    the session's target (75% and 85% for later rows) on the lift's own step,
    for 10 reps.
- **Warm-up rest** (`warmRest()` in `58-coach`, 2026-11-08, Ross chose it):
  after a warm-up (a warm-up row, or a planned row marked warm) the rest
  goes by its weight against the first working row's weight. Under 60%
  gets 45s, 60–80% gets 75s, and over 80% gets two-thirds of the exercise's
  rest (at least 90s). It's never more than the full rest, and the middle
  tier is used when there's nothing to compare. The rest bar reads
  "Warm-up rest", and `setNudge` doesn't apply to warm-ups.
- **Weight carries forward** (2026-10-15, Ross asked): ticking a working set
  gives the sets after it its weight (`carryWeight()`), on screen and in `cur`.
  - Ticked sets, weights typed or stepped by hand (`wt` on the slot), warm-up
    rows and drop sets keep their own weight.
  - Nothing carries from a warm-up row or a drop set, which is why a lighter
    build-up set belongs in the warm-up row.
  - Nothing carries from a set under `WARM_SHARE` (80%) of the weight the next
    sets show either. That's a warm-up done in a normal row (2026-10-23: a
    14kg warm-up had dropped the working sets to 14). One or two jumps down
    still carry.
  - Only the rows on screen change.
- **Unconfirmed reps**: ticking a set with empty reps still fills the target (two
  taps per set stays), but a slot only gets `rt` once its reps are typed or
  stepped. Without it the row is flagged, and `finishChecks()` lists untyped sets
  and exercises identical to their last entry on the finish sheet.
- **Week balance** (`61-week`): working sets per muscle against the plan's
  weekly sets (every day once), not kg. Only plan days count from `cur`
  (`liveDays()`) — a previous plan's unfinished sets stay in `cur` indefinitely.
  Muscles come from `musclesFor(k, exId)`: `LIB[id].m` (1 for the main muscle,
  .5 for a helper), a custom exercise's `MUSCLE_DEFAULT[g]`, and for an `alt::`
  key the slot's exercise or the library exercise that lists it. Counts are
  fractional; show them with `fmtSets()` and names with `muscleName()`. The coarse
  `g` only sorts lists. Every tally goes through `addSets()`, so a new view
  should too. The same model feeds the plan editor's weekly block
  (`weekVolBlock`), the still-to-do strip (four muscles, then "+N more"),
  Progress, and its week-by-week bars (`muscleWeeks`).
- **Gym / home** (`57-place`): `PLACE` (`gt4_place`, in backups) is where today's
  session is and stays on whatever was picked last. Finishing stamps `at` on each
  history entry and `_at` on `prev`; no `at` means gym (everything before
  2026-10-08). `coach()` judges only the entries at `PLACE` when there are any
  (`coachOn` is the old body); with none it uses them all and, for dumbbell lifts,
  snaps the weight onto `rackAt(PLACE)`, the dumbbells logged there. `lastSrc()`
  skips a prev from the other place once this place has history. PBs, the
  check-in and Compare are still place-blind (Compare labels home sessions).
  For PBs that is deliberate: on 2026-10-14 Ross chose one record across both
  places, so don't make PBs place-aware.
  Past sessions are re-tagged a whole date at a time (`tagDate`).
- **Home kit** (`57-place`): home is adjustable dumbbells + an adjustable bench.
  At home `swaps` is a computed map (`homeSwapMap()`, marked `__home`) and the gym
  map waits in `gymSwaps`; at the gym `swaps` is the gym map, as always. Anything
  that replaces `swaps` or the plan must be followed by `enterPlace()` (`render()`
  calls it). Each slot's home pick: the user's choice made at home (`homePicks`,
  `gt4_homeswaps`, `''` = planned), else the gym swap if `homeOk()`, else the
  planned exercise if it is, else `HOME_PREF`, else the first workable alt.
  Backups and the URL hash store the gym map (`gymSwapMap()`). `prev._keys`
  (stamped on finish) records the history key each slot was logged as, so a
  prefill never crosses exercises; older prevs count as logged under the gym map.
  Since 2026-12-01, `mergePrev()` replaces only the lifts with a ticked set in
  that save. Each lift keeps its own key, place (`_ats`) and date (`_dates`),
  so a home add-on on a tab used at the gym earlier the same day doesn't wipe
  the gym lifts' last time. `_date`/`_at` are the latest save, used for "days
  done" and as the fallback for older prevs.
- **Split sessions** (2026-12-01, Ross asked: gym, then finish a lift or two
  at home, one Finish).
  - Ticking a set stamps it with what it was done as and where:
    `y.al` (the swap name, `''` = planned), `y.k` (its history key) and
    `y.at`. `stampSet`/`unstampSet` do this, called from the tick handler only.
  - `curAlt(dId, exId)` is the exercise a card shows. It's the stamped one
    once a set is ticked, else `swaps`, so a started lift keeps its exercise
    when the place switches. The card, `lastSrc`, `warmLast`, `warmSuggest`,
    the summary and `finishChecks` read it.
  - `doNewSession` files ticked sets by `setGroups()`, one group per
    (key, place). Unstamped sets from before this build fall back to the
    swap and place at Finish. A warm-up-only group isn't an entry.
  - `mergePrev` takes `_keys`/`_ats` from the stamps.
  - The summary reads "gym, then home".
- **Session log** (`83-sessions`, `gt4_sessions`, `sessions` in backups,
  2026-12-01): `logSession()` adds one record per Finish:
  `{date, day, name, at:'gym'|'home'|'both', start, end, sets, lifts}`.
  `start`/`end` are null for a workout saved on a later day. A date can hold
  several (a gym session and a home add-on). The calendar detail shows
  `sessionLines(date)`. Days before 2026-12-01 have no records, and every
  reader copes with that.
- **Max tests** (`47-maxtest`, 2026-12-16, Ross asked). A 90kg × 2 pulldown
  single had become "last session" and set the coach's target.
  - A set with `t:'max'` is a max test. It's logged in a MAX row: "+ Max
    test" sets `it.maxAdd`, today-only like `cutAdd`, prefilled with
    `lastTestW`. A set's type can also be cycled to max.
    `shiftMaxSlots` keeps MAX slots after the working sets when ± Set
    changes their number.
  - Records keep them: `entryFromSets` counts max like any non-warm set,
    so it's a weight PB, it's on the charts (`.cx-dot.test` marker) and it
    feeds the bench level.
  - The coach never sees them. `coach()`, `stalled()` and `sinceJump()` go
    through `coachHist()`/`noTests()`, which strip max sets and drop
    test-only sessions.
  - Also excluded: carry-forward, start-at-target, `setNudge`, `warmRest`'s
    working weight, weekly set counts, the summary's set count, and the
    "last" hint for working rows.
  - Rest after a max set is at least `MAX_REST` (3:00).
  - The chart page shows `testLine(k)`.
  - `pastTests()` finds 1–3 rep sets at least 10% over that day's heaviest
    5+ rep set (or the previous session's, for a test-only day). Progress
    lists them for Ross to confirm (`markTests`); "Not tests" hides them
    (`gt4_testsseen`, UI state).
- **Effort** (`59-effort`): Felt strong / Normal / Hard work / Tired or unwell
  (keys `easy`/`solid`/`hard`/`off`; relabelled 2026-10-26), kept per date in
  `efforts` (`gt4_effort`, `effort` in backups), not on history entries. Picking
  one on the finish sheet is required (Ross asked, 2026-10-26): `finishSave()`
  waits on `canSave(dId)`, a rating for that workout's `sessionDate`. The
  unsaved-workout card's Save opens the same sheet (`openSheet(dId)`, place row
  hidden). The summary sheet still lets him change it. `coach()` drops off-day entries before judging (unless that
  leaves none) and says so in `why`; the other ratings are only shown.
- **Strength check** (`71-strength`, 2026-10-26, agreed with Ross): a
  Progress section (`strengthBlock`) with three parts.
  - Strengths and focus over the plan's lifts (`planKeys`): fastest 4-week
    gains through `liftThenNow`, plus stalled or flat lifts.
  - Opposing-muscle balance (`pairBalance`: back/chest, hamstrings/quads,
    biceps/triceps): working sets in 4 weeks, flagged under 75%. Sets, not kg.
  - Against other lifters (2026-12-20, Ross chose it): FitnessVolt's open gym
    percentiles (`GYM_PCT`: 25th/median/75th/90th by body weight class, CC BY 4.0
    from their strength-data page) for bench, incline bench and shoulder press;
    `GYM_MAP` maps his keys, dumbbells per hand converted at 2×DB/0.8. The
    credit "Powered by FitnessVolt" must stay wherever they're shown. Their
    Beginner-to-Elite tables are their own model marked All Rights Reserved, so
    they're not used (the old `BENCH_STD` came from one and was removed).
    His own levels per lift (`targets`, `gt4_targets`, five kg one-rep maxes)
    cover every other lift; the app ships none. Both need `bestE1(k)` (8 weeks,
    ≤10 reps). Body weight is one number (`profile.bw`, `bodyNow()`, falls back
    to the log); `bwNear` uses it too when there's no log. Shown on the Lifts
    tab (`standardsBody`) and the chart page (`stdLine`, plus a dashed
    `nextMark` line on Est. max).
  - Each chart page links to Strength Level (`SL_SLUG`, pages confirmed to
    exist). Their terms forbid copying their standards, so it is a link only.
    The app never fetches from either site.
- **Cutting** (`45-phase`, 2026-11-04, Ross asked): he diets in two 8-week
  blocks with a break around Christmas, keeping intensity and dropping
  volume. A cut is a date range in `phases` (`gt4_phases`, in backups):
  `{kind:'cut', start, end, sets:2, stopped?}`. It's started and ended from
  the top of the plan editor, and a bar on the workout screen shows "week n
  of 8".
  - The plan is never edited. `setsOf(it)` caps sets while a cut is on, and
    `repsFor()` goes through it, so everything that reads `repsFor` follows:
    cards, the coach, targets, the finish count, and the weekly targets
    (`plannedByGroup`, `plannedSetsFor`).
  - `planReps()` is the plan's own list. The editor and add/remove set use
    it.
  - During a cut, the card's + Set adds a set for today only (`it.cutAdd`,
    Ross asked 2026-11-08). It's cleared by `endOfSession`/`cleanDays`, like
    `skip`, and − Set takes back only what was added.
  - The coach doesn't suggest a stall reset during a cut; it says hold.
  - Strength check shows no focus flags during a cut.
  - The monthly review says "Held:" instead of "No gain".
  - Charts shade cut periods (`cutBands`).
  - A cut ended the day it started is deleted, since that was a mistake.
- **Changing Ross's plan** (2026-12-20): never by editing a preset for him to
  load. Loading replaces the whole plan and wiped his own order, rest, sets and
  warm-up rows (15 Oct, 26 Oct). Make a one-off change to the live plan at boot,
  behind its own flag, touching only the named exercises, and save the plan
  before it as a routine (`runPlanFix`/`planFix20Dec` in `90-migrate`, flag
  `gt4_planfix1`, is the pattern).
- **Swapping mid-workout** (`refillAfterSwap`, 64-swap, 2026-12-20): sets not
  yet touched take the new exercise's target weight and last reps. Ticked,
  typed or stepped sets, warm-up rows and max rows keep theirs.
- **Workout screen layout** (design review batch 3, 2026-12-20, Ross chose
  set row option A): the header shows one status line (this week, Saved, sets
  done); `statusRow()` holds the place chip (one tap switches gym/home) and the
  cut; the monthly review is a banner until tapped (`monthOpen`); the warm-up is
  one row. Each card shows swap, chart and ⋯ (tips, plates), the coach's reason
  on one line that expands on tap, and + Set with the rest under ⋯ More. The
  set row is one line with 30×44 steppers; the rep range lives in the header
  pill. Finish is an outline until a set is ticked. `headOpen`, `footOpen`,
  `whyOpen`, `warmOpen`, `monthOpen` are UI state, never stored. Progress has
  three tabs (`progTab`: Overview, Lifts, Balance); all three are built and only
  shown or hidden, so every `wire*()` still finds its elements.
- **Sheets** (`88-sheets`, 2026-12-20): a MutationObserver on every
  `.sheet-bg` sees it open and close. Opening moves focus into the sheet and
  pushes a history entry, so the phone's back button closes the sheet; closing
  returns focus and takes the entry off. Escape closes the top sheet. Closing is
  done by clicking the backdrop, so a new sheet needs nothing more than the
  usual backdrop listener. The rest bar is announced through `#restSay`
  (aria-live) at start and end; it already vibrated at the end.
- **Style tokens** (design review batch 4, 2026-12-20): type scale `--fs-xs`
  12 / `--fs-sm` 13 / `--fs-md` 15 / `--fs-lg` 17 / `--fs-xl` 20 / `--fs-2xl` 24,
  radii `--r-sm` 8 / `--r-md` 12 / `--r-lg` 16 / `--r-pill`, spacing `--sp-1..6`
  and `--tap` 44. New rules use them. Buttons come in four looks (primary,
  secondary, chip, icon), grouped at the end of `style.css`; a new button joins
  a group rather than getting its own look. Static inline styles live in `u-*`
  utility classes; inline `style=` is only for computed widths and positions.
- **Learned rest** (`40-state`, 2026-12-20, Ross asked): each ticked set
  gets `ts` (tick time) in `stampSet`, carried into history by `doneSets`.
  `learnedRest(k)` is the median of the last 12 gaps between working sets,
  less 3s a rep for the set itself, rounded to 15s, once there are 4 over 2+
  sessions (gaps under 20s or over 10 min ignored). `restAfter` uses it
  through `restNow`, in place of the plan's rest; the plan isn't changed.
  The card shows "rest 2:30 · yours" and the editor says which it uses.
- **Days done this week**: read from `prev[dayId]._date` (stamped on finish), not
  history -- history entries don't record which day they came from. The tabs show
  "✓ Done Tue" and mark the not-done day finished longest ago as "Up next".
- **Compare** (`63-compare`): per lift, best entry in the span by `entryScore`
  vs the best in the span before (else the latest before it, else its first
  session). Early entries with no reps are skipped as baselines when a rep-logged
  one exists, and compared by top weight when not -- otherwise a weight-only
  entry scores as one rep and every gain looks huge.
- **Calendar** (`65-calendar`): Progress month grids from `allSessionDates()`,
  newest first, three months (six on "Show 6 months"). Filled dot gym, ringed home,
  half-filled for a day with lifts at both (`dayPlace()` → `'both'`, 2026-12-01; the
  detail then marks each lift gym or home, and "Where you trained" shows a fixed
  "Gym + home" rather than a toggle that would re-tag the whole day); tapping a
  day shows its lifts, place, effort and note. Dates are UTC
  ISO days, like `today()` and history.
- **Milestones** (`69-milestones`): worked out from history on every call
  (`milestones()`), never stored, so sessions from before the feature earn them
  and an edited or deleted session moves them. Thresholds are the `MS_*` arrays.
  Dumbbell milestones go by `dumbbellKey()` (a 2kg default jump); bodyweight
  ratios need a reading (`bwNear()`, nearest date) and are skipped without one.
  The summary shows the ones the session's date reached (`milestonesOn()`).
- **Monthly review**: `monthReport(ym)` gives sessions against `WEEKTARGET`, PBs,
  the three biggest gains, lifts that didn't beat their best, bodyweight and
  milestones. `monthCard()` shows it on the workout screen in a new month until
  "Got it" (`monthSeen`, `gt4_monthseen`, UI state, not backed up). `render()`
  shows one card at a time: the monthly review comes before the weekly check-in.
  Two PB counters exist. `recentPBs()` (Progress list, Compare, PB milestones)
  counts heavier and more-reps PBs. `pbEvents()` (monthly review, by kind) also
  counts rep-range PBs, like `pbCheck()` does live. A month's count can therefore
  be higher than Compare's for the same weeks.
- **Supersets**: `it.super` on a plan item = "paired with the next item". Roles come
  from `ssRole(d, idx)` — always pass the day and index, never infer from the item
  alone, since the pairing is positional. Rest fires after the second half only.
- **Session summary**: `summarise(d)` runs *before* `doNewSession` writes history,
  so its PB list compares against the previous record. Keep that ordering.
  A save on a date that already has history is an add-on (`S.addon`): no
  "x / planned" sets and no volume comparison against a whole day.
- **Presets vs routines**: `PRESETS` are the three built-in plans; `routines` are the
  user's saved snapshots. `loadPreset()` snapshots the outgoing plan into routines
  first. `prev`/`cur` are keyed by day id; `lastSrc()` falls back across days and
  then to history so a new preset's "last" hints aren't blank.

## Testing
```bash
python3 build.py && node --test 'test/*.test.js'
```

No npm, nothing to install: `test/harness.js` evaluates the app's `<script>` in a
`vm` sandbox with a stub DOM (every element is a Proxy that swallows everything),
so the whole file boots and every top-level function/variable is reachable as
`app.name`, assignable via `set('name', value)`. Storage lands in `Store`'s
in-memory fallback, so each `load()` is a clean slate. Sandbox values have their
own prototypes — compare with `deq()` (JSON round-trip) not `assert.deepEqual`.
Coverage: migration, PB detection, volume/trend/1RM, the coach, the finish-session
flow, backup round-trip, presets, gym/home, effort, supersets, warm-ups, the chart
(ranges, metrics, since-you-started), muscles and the weekly views (week by week
too), history editing, the per-set CSV, the session note, the calendar, milestones,
the monthly review, unsaved workouts, the build, the server, the GitHub copy and the launcher. Add a
test whenever you touch any of those, and write it first when the change touches
stored history.

The suite doesn't render anything, so still serve and click through after a UI
change: log a set, swap an exercise, edit the plan, create a custom exercise,
finish a session, open Progress, export a backup, re-import it.

To see a UI change in the cloud dev container, install headless Chromium with
`pip install --break-system-packages playwright && python3 -m playwright install
chromium`. Serve `app/`, seed `localStorage` (`gt4_hist`, `gt4_theme`) with an
init script, open the sheet with `page.evaluate` (e.g. `openChart('dbbench')`),
and screenshot it at a 360px-wide viewport in both themes. Watch for console
errors.

## Docs
| File | What it is |
|---|---|
| `docs/BACKLOG.md` | Agreed work, in order. The source of truth for what's next. |
| `docs/MARKET-REVIEW.md` | October 2026 review of Hevy, Strong, Alpha Progression, Fitbod, Boostcamp, Liftosaur, RP Hypertrophy and JEFIT. The proposals Ross agreed are now in the backlog; the rest are background. |
| `docs/TRAINING-PLAN.md` | Programme history, progression rules, and what Ross has disliked. |
| `docs/full-body-plan.json` | Source of record for `FULL_BODY_PLAN()`. |
| `docs/ARCHITECTURE.md` | Data model, every storage key, migration. Keep the key table in step whenever a key is added. |
| `docs/ROADMAP.md` | The original September brief, now delivered. **Historical only:** its cache-first service worker and "stop after item 3" instructions are superseded by this file. |

## Product direction
Logging and progression coaching were already as good as the leading apps (see
`docs/MARKET-REVIEW.md`). The thinnest areas were **visualisation**, then **plan
design**. The plan agreed on 2026-10-14 to strengthen them is complete; each item
is recorded under "Done" in `docs/BACKLOG.md`. Its phases:

0. Tidy the docs. *Done 2026-10-14.*
1. **See your progress:** chart ranges spaced by date, a metric switch, and a
   then-vs-now line. *Done 2026-10-14.*
2. **Design plans with feedback:** weekly sets per muscle group in the editor,
   then finer muscle groups with secondary muscles. *Done 2026-10-14.*
3. **Fix the record:** per-set history editing, per-set CSV, and a session note.
   *Done 2026-10-14.*
4. **Motivation over months:** a training calendar, muscle-group sets over
   time, and milestones with a monthly report. *Done 2026-10-14.*

Copying backups off the phone (backlog F) followed the same day. Agree the next
piece of work with Ross before starting it; `docs/BACKLOG.md` lists the open
candidates.
