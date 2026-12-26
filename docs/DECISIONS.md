# Clinch — decisions and gotchas

The hard-won detail behind the code: traps that each cost real time to find,
and the reasoning behind choices that look arbitrary but aren't. Read the
relevant section **before** changing that part of the app. Most entries record a
measurement and the bug that followed from ignoring it.

Moved here verbatim from `HANDOVER.md` on 2026-09-21, so the handover could stay
short. For what the app does and how it's built, see `README.md`.

## Decisions already made — don't re-litigate

- **A week is a schedule, not a time machine.** The week browser never moves the
  standings, seeds or bracket, and says so on every week but the current one.
  Standings *as of* week N would mean inventing historical seeds, since ESPN
  only exposes current ones — the same rule that governs everything else here.
- **Relative week labels count calendar positions, not week numbers.** The
  postseason restarts at week 1, so arithmetic on the numbers reported "100
  weeks ahead" for the Wild Card round. `relativeLabel` takes the calendar and
  uses indices.
- **Future weeks carry no team records.** Join them from the snapshot by
  abbreviation — every team's record, accent and name is already there.
- **⚠️ The nav says what each view is, and scrolls rather than shrinking.** Six
  full labels — Standings, Week Schedule, Team Schedule, In the Field,
  Playoffs, Settings — identical at every width, about 640px of them against a
  352px phone. They used to have a short phone variant each ("Table", "Week",
  "Picture"), which is what fitting an arbitrary 360px does to wording. The bar
  scrolls sideways instead, and **needs `contain: paint` for the same reason
  the week strip does**: without it those 640px count towards the document's
  own scrollable width and the whole page pans. The frame and the scroller are
  two elements on purpose — the border has to stay crisp and put while the
  labels move under it, and the edge fade has to dim the labels without dimming
  the border. The active tab is scrolled into view on arrival, but only when it
  isn't already visible: sliding the bar out from under a finger that just
  tapped a tab is worse than not centring it.
- **⚠️ An edge fade is not an affordance on its own, and the reason is subtle.**
  The nav's overflow cue is a fade *plus* a chevron (`ScrollCue` in
  `Header.tsx`), because the fade alone has nothing to act on at some widths.
  An inactive tab has no background — only its text paints — so a mask only
  dims something when the scroller's edge happens to land on a word. Land it in
  the ~28px of padding between two labels and it dims nothing at all, and the
  bar reads as if it simply ends there. Reproduced at a 432px viewport: the
  right edge falls at 394, inside "In the Field"'s leading padding (the tab
  spans 387–497, its text starts around 401), and the fade is invisible. The
  chevrons are painted regardless of what is underneath, are siblings of the
  scroller rather than children (a child would be erased by the very mask it
  exists to back up), and crossfade on the same `useOverflowEdges` state the
  mask uses, so the two can never disagree. Verified in all four states: at the
  start 0/1, mid-scroll 1/1, at the end 1/0, and 0/0 on a desktop where nothing
  overflows.
- **⚠️ The scroller carries the pill's radius too, or the active tab spills out
  of it.** The frame is `rounded-full` and clips nothing (`overflow: visible`,
  deliberately — it stays out of the scrolling chain). The clipping is done by
  the `<nav>` inside it, and **a clip is whatever shape that element is**. With
  the nav square, the active tab's white pill was cut off with a corner sitting
  about 5px outside the frame's curve, and the white peeked past the border
  whenever a selected tab was scrolled to an edge. Both now carry
  `rounded-full`, which is exactly concentric here and not a coincidence worth
  relying on blindly: the frame's inner radius is 19.6px, the nav is inset 2px
  by the frame's `p-0.5`, and `rounded-full` on a 35.25px-tall nav resolves to
  17.6px — the 2px difference, so the clip tracks the curve at a constant
  offset the whole way round. Change the padding and the radii stop agreeing.
  Seen by magnifying the frame 6× with a transform and toggling the nav's
  radius; at 1× it is a two-pixel sliver that only shows on a phone.
- **The conference switch is not global navigation.** It lives above the
  conference block it controls. It used to sit in the sticky bar, where it cost
  116px of a 390px row and left no room for a fourth tab.
  - **⚠️ The switch holds the scroll position itself (`onConference` in
    `App.tsx`).** The standings' conference block and division cards are size
    containers (`@container`), and WebKit lays a freshly inserted container out
    once without its content. For that moment the page is a conference shorter,
    Safari clamps the scroll position, and it stays clamped when the cards
    arrive. On an iPhone, scrolled down to the divisions, a tap on NFC threw
    the page most of the way back up. It went 494 → 286 px in Playwright WebKit,
    and 494 → 494 with every `container-type` turned off. Chrome never did it, and
    the playoff picture has no containers. So the swap is committed with
    `flushSync` and the old `scrollY` goes back before the paint. Don't turn it
    into a plain `setConference`, and don't "fix" it by keeping the cards
    mounted: the cards remounting is what makes them rise in. (2026-12-02)
- **The bracket's connectors are arithmetic, not measurement.** Round columns
  spread their matches with `flex-1`, so match *i* is always at (i + 0.5) / n of
  the column height — identical in every column at every size. That's why the
  elbows are a stretched SVG with fixed fractions instead of JS measuring DOM
  positions and re-measuring on resize. If you change how a round column lays
  its matches out, this breaks silently and invisibly.
- **The bracket never projects a winner.** It shipped once defaulting to chalk —
  higher seed advances — which filled the tree to the Super Bowl with games
  nobody had played. Eric asked for that out: only a real result or an explicit
  pick places a team, and every other slot says where its team will come from.
  Don't reintroduce a "complete the bracket" default; an empty slot is the
  honest state, and earlier screenshots showing a full tree in September are
  the behaviour that was removed.
- **Bracket picks live in `clinch-picks-v1`, by season** (2026-12-26). They used to go with
  the page. Each pick re-reads the stored ones and adds itself, so two tabs build one
  bracket. A pick whose pairing has moved on shows nothing and doesn't count as one.
- **On a bracket card, out is said by the mark and the grey, not by faint text** (2026-12-26).
  Losers keep readable names and scores (4.5:1); only the logo dims. The PICK badge sits on
  the line between the two teams, the only strip where it covers nothing.
- **ESPN's words are translated where they're shown, never where they arrive**
  (`lib/words.ts`): week addresses and the live clock are read from the English. The
  football terms stay English in German too; `tests/e2e` looks for anything else.
- **Real playoff results come from ESPN `seasontype=3`** (weeks 1/2/3/5 —
  week 4 is the Pro Bowl). Only fetched once the regular season is over, since
  there is nothing to read before that. `snapshot.postseason` is empty all season
  and that's correct, not a bug.
- **The divisional round waits for the whole wild card weekend.** The 1 seed
  draws the lowest remaining seed, so two of three results settle nothing. The
  bye team does take its divisional slot immediately — that's a rule, not a
  prediction.
- **German broadcasts have four states, not a boolean.** `confirmed`,
  `candidate`, `unavailable`, `unknown`. RTL names its Sunday picks about a week
  out, so "nobody has announced this yet" and "this is not on" are both common
  and completely different answers. A game is called `unavailable` **only** when
  listings covering its day were actually published; a failed or out-of-horizon
  fetch is `unknown`. Collapsing these to a boolean is the one change that would
  make the feature dishonest — don't.
- **German TV is off until the reader turns it on** (`germanTv`, 2026-12-23, the
  user's call). It covers everything that names RTL: the badges, the week's band
  with its filter, and the calendar entry (`tv=off`). `tvOnly` is kept but does
  nothing while it's off, or a week would be filtered with no control in sight.
- **Broadcast matching is on the team pair, never the separator.** German
  listings write home-first with a dash ("Bills – Lions") and away-first with
  "at" ("Giants at Rams"), both in the same week. `teamsInTitle()` scans for all
  32 full names and treats the result as a set; home/away comes from ESPN.
  Parsing the separator will look fine for a week and then silently invert.
- **A German TV day runs past midnight.** The Sunday-night game kicking off
  02:20 Monday is printed on *Sunday's* listings page. `listingsDay()` shifts
  anything before 05:00 Berlin back a day. Reading the calendar date finds
  nothing and calls the game unwatchable.
- **`GAME_PREFIX` has a canary, and it must stay.** The `American Football:`
  title prefix is the one assumption whose failure is *wrong* rather than
  absent — drop a broadcast because the prefix changed and the game reads as
  "not on", the only answer worse than "don't know". So a day carrying football
  programmes of which **none** parse as broadcasts is reported `published:
  false`. A day with no football at all is genuinely a Tuesday and stays
  trusted. Verified by simulating the regression against live HTML.
- **ran.joyn blocks with more than two team names are dropped**, not resolved.
  The prose occasionally runs two fixtures into one paragraph and guessing which
  pair was meant puts a badge on the wrong game. A single name still resolves —
  within a week a team plays once — but only when exactly one game matches.
- **DST is handled and tested.** `berlinWallClockToUtc` resolves the offset
  twice; verified either side of the 25 Oct 2026 CEST→CET fallback, plus the
  spring-forward morning and a CET afternoon kickoff. A one-hour error would not
  produce wrong badges, it would silently lose them (the kickoff would fall
  outside the sanity window), so it is worth keeping tested.
- **TV Spielfilm serves a fallback page past its ~14-day horizon** — today's
  all-channel grid, HTTP 200, no error. The only tell is that the rows belong to
  other channels, so `fetchDay()` requires the requested channel to appear
  before it believes the day. Without that check every far-future week reads as
  "nothing on RTL".
- **RTL+ is not in any TV listing** and its own app API is behind a Didomi
  consent-or-pay wall (consent to ad tracking with 171 partners, or €3.99/mo) —
  both purposes are marked required, so there is no decline-and-continue path.
  The one game it adds per week comes from `ran.joyn.de` instead, which only
  ever describes the *current* week, so it is applied to that week and no other.
  That page is hand-written and ships typos ("Los Ageles Rams"), which is why
  one recognised team is enough to resolve a game — within a week a team plays
  once.
- **Shutdown must end the SSE streams itself.** `server.close()` waits for open
  connections to finish, and an event stream never finishes — so with a single
  browser tab connected the close callback never fired and the process just sat
  there. Pressing Ctrl+C again made it worse: every press called
  `server.close(cb)` again and each call registers another one-shot `close`
  listener, which is where `MaxListenersExceededWarning: 11 close listeners
  added to [Server]` came from. The warning was the symptom, the open stream was
  the cause. `index.ts` now tracks open streams, ends them on the signal, guards
  against a second signal re-entering, and force-exits after a 3s unref'd grace.
  If you add another long-lived connection type, it has to join that set.
  Reproduce the old behaviour with: start the server, `curl -sN .../api/stream`,
  then `kill -TERM` — it used to hang forever.
  In production this was every container restart eating Docker's full 10s
  SIGTERM grace before the SIGKILL.
- **Settings live in `clinch-settings-v1`, ported from PLANUM.** One key, and
  `normalize()` merges field by field onto the defaults — a corrupt value costs
  that one setting, not all of them. Verified: `{"theme":42,"lang":"de",
  "landing":"nonsense","motion":"reduced"}` keeps the German and the reduced
  motion and defaults only the two bad fields. Don't replace it with a trusting
  `JSON.parse`.
- **The light theme is measured, and the measurement is the feature.** The token
  ramp reverses cleanly, but the 32 team accents *and* the five semantic colours
  (brand/gold/jade/ice/live) were picked for a near-black page: on white only
  3 of 32 accents and 0 of 5 semantics cleared 4.5:1, gold at 1.58:1. Both are
  darkened — accents at runtime in `lib/accentFor.ts`, semantics as literals in
  the `[data-theme="light"]` block. Both target ~5.4:1 against white rather than
  4.5, because the card grounds are tinted; targeting 4.5 exactly left real rows
  at 4.06. Re-run the in-page contrast audit after touching any of it.
- **`--color-plate` must not follow the theme.** It is a constant of the
  *artwork* — a light disc is the only ground all 32 marks clear 3:1 on. It is
  written with literal hexes for that reason. Inverting it on light brings back
  the invisible Giants.
- **⚠️ A record never breaks onto two lines.** Every hyphen in "7-4-1" is a
  place the browser may break, and the standings' record column was a fixed
  52px: five characters at 16.5px measure 49.5px, so "7-4-1" fitted with 2.5px
  to spare, and "10-1-1" broke. Live scores make six-character records
  common, because a level game counts as a tie while it's on (10-1 becomes
  10-1-1). Every span that shows a record carries `whitespace-nowrap`. The
  standings' record columns are `min-w-*`, not `w-*`, so a longer record
  widens its column to the left. Checked with every record on the page set to
  "10-6-1" at 320 and 390px, in Chrome and Playwright WebKit: no breaks and
  no overflowing rows. (2026-12-07)
- **⚠️ A keyframe must never restate an element's resting transform.** Tailwind
  v4 centres with the *individual* `translate` property (`translate: 0 -50%`),
  and CSS applies `translate` and `transform` independently — so a keyframe whose
  `transform` repeats that -50% gets it applied **twice**. That was the bug
  behind "lots of team logos mispositioned": every watermark sat 61px above its
  card. Keyframes here express only the movement (`translate3d(0, -9px, 0)`),
  never the position. Same trap bit `bloom-wander` horizontally. Check with
  `getComputedStyle(el).translate` — if it isn't `none`, your transform stacks.
- **Creative's motion has to be fast enough to see.** The first pass ran at
  26s / 19s / 15s with ±5px amplitudes, and Eric's verdict was simply "not
  motion" — a sway that slow is an expensive still image. Now 13s / 9s / 7.5s /
  6s with ±9px drift, 80px bloom travel and a 1.0→1.22 breathe. Verified by
  sampling the computed transform over time rather than by eye, since the
  Claude Code browser pane paints nothing while hidden even though the
  animation clock keeps running (`document.visibilityState` is always "hidden"
  there — sample `currentTime` and the matrix, don't screenshot).
- **Creative is CSS-only, deliberately.** `field-drift`, `bloom-wander`,
  `mark-drift`, `.hero-sweep` and — since 2026-09-22 — the sheen are keyframes
  gated on `:root[data-theme="creative"]`. That is why "creative but reduced-motion"
  needs no code: the existing reduced-motion rules clamp every animation to
  0.01ms. Verified — 21 animations, none running meaningfully. If you add
  creative motion in JS, you have to defeat it by hand, so don't.
- **Motion has three states and the media query is scoped.**
  `@media (prefers-reduced-motion: reduce)` is wrapped in
  `:root:not([data-motion="full"])` so a reader can opt *back into* motion on an
  OS that asks for less. Removing that scope silently breaks the Full setting.
- **⚠️ Settings is a page (`/settings`), not a sheet — and why.** It was a
  bottom sheet opened from a cog. On Eric's iPhone (Chrome, i.e. WebKit) it
  "froze when I tap the cog", and kept doing so through four rounds of fixes,
  each of which removed something real and measurable:
  1. `inert` on the whole app restyled ~1,600 nodes per open (64–74ms at 6×
     CPU) — replaced by a Tab trap and `aria-modal`.
  2. `onClose` as an effect dependency tore the lock down and rebuilt it on
     every render while open (21 lock mutations for 3 taps) — read through a
     ref instead.
  3. A full-screen `backdrop-filter` scrim, and ambient motion that never
     stopped (the idle page cost 420–460ms/s of compositing) — plain scrim,
     motion creative-only.
  4. Pinning the body to lock scrolling re-laid out and repainted the whole
     page on open and close — replaced by `overflow: hidden` on the body.
  After the fourth it felt clean at first, then froze again "after some time"
  on tapping the toggle. Unexplained, and not reproducible anywhere measurable
  here (headless Chrome is Blink; the phone is WebKit). So on 2026-09-22, at
  Eric's request, it became an ordinary route: no overlay, no scroll lock, no
  focus handling. **For whoever builds a sheet again:** get a recording from
  the phone first (the iOS Simulator runs the real WebKit — see Process
  notes). Leads not yet ruled out: something that only builds up over time
  (the SSE stream or a reconnect after the phone sleeps, both of which
  re-render the whole app); WebKit-specific cost in toggling a theme (every CSS
  variable changes, so everything repaints, blurs included); and "the toggle"
  may have meant a setting inside the sheet rather than the cog. The last
  version of the sheet is in git history before this change
  (`client/src/components/SettingsDialog.tsx`, `lib/useDismissable.ts`).
- **⚠️ The page must be completely still when nothing is happening.** Outside
  Creative there is no infinite animation anywhere, and that is measured, not
  taste. The sheen — a 9s opacity drift on the two floodlight blooms and every
  division banner — changed what sits behind each `backdrop-filter` on the
  page (sticky bar, hero, division cards), so every one of those blurs was
  recomputed every frame, forever. With compositing forced onto the CPU (see
  Process notes), the idle dark page cost **420–460ms of CPU per second**;
  with the sheen held still it is **0–4ms**. Knocking out each suspect alone
  pinned it: stopping only the 150px bloom *filter* changed almost nothing;
  removing every backdrop-filter halved it; stopping the sheen removed all of
  it. On a 120Hz phone that was a GPU that never rested, and every dialog
  animation had to fight it for frames. If you add ambient motion, gate it on
  Creative, and never animate anything that sits behind a backdrop-filter.
- **Ambient motion pauses under the game dialog.** GameModal sets
  `data-overlay` on the root, and index.css pauses whatever motion is left
  underneath — only Creative has any now.
- **Accents are themed once, in `themedSnapshot()`.** Components read
  `team.accent` in 35 places; rewriting the snapshot is what keeps a theme from
  being a 35-site change. It is a no-op on dark and creative.
- **ESPN's `playoffSeed` is authoritative.** It has the NFL's full tiebreaker
  chain applied. Reimplementing head-to-head/common-games/strength-of-victory
  would be a lot of code that is subtly wrong all season.
- **No playoff odds or win probabilities.** Every label is settled arithmetic —
  sufficient conditions only, so Clinch is sometimes late to call a team out and
  never calls one out wrongly. A "63%" would invite trust it can't earn.
- **Division winner vs wild card comes from `divisionRank`, not the seed
  number.** Seeds 1–4 are only the four division leaders once every team has
  played; in week 1 a second-place team can hold seed 4. This was a real bug.
- **Unranked teams are normalised, not dropped.** ESPN returns
  `playoffSeed: 0` before a team's first game, which sorted it above the whole
  conference. `normaliseSeeds()` slots them in by win differential. No-op from
  week 2 onward — but it *is* load-bearing every September.
- **Row columns use container queries, not viewport breakpoints.** With both
  conferences side by side a division card is ~400px on a 1800px screen —
  narrower than the same card on a phone. Viewport breakpoints overflowed it.
  If you add a column, gate it on `@…/card`, never on `sm:`/`lg:`.
- **Nicknames are hidden on narrow cards, records and form are not.** When the
  row was made bolder the names started truncating to "Pat…" / "Commande…". The
  logo and abbreviation already identify the team, and every data column beats a
  half-word — so the nickname is what gives way, from `@sm/card` down.
- **`TeamWatermark` exists because Tailwind emits `.relative` after
  `.absolute`.** `TeamLogo` sets `relative` on itself, so a positioning class
  passed in from outside silently loses and the watermark stays in flow. Don't
  merge the two components back together.
- **⚠️ The game detail is Folio's `<ewo-sheet>`, not a dialog of Clinch's
  own.** Since 2026-10-19, at Eric's request: on the phone the old dialog
  popped in, vanished on close, opened with Safari's focus ring on its big
  close button, couldn't be dragged away, and closed on `pointerup`, which let
  the tap's click open the game behind it (see "The way out" below). The sheet
  is the family's, used by about fifteen apps and tuned on the iPhone: it
  slides up and out, drags down by its grip or header, brings the shared
  backdrop, locks the page (Folio's `lockScroll()`, which picks `<html>` here
  because of the clip), gives focus back without a ring, and closes on the
  backdrop's `click`. From 720px it is a centred card (`wide`, 720px).
  Clinch's part, in `GameModal`: it stays mounted, `open` follows `?game=`,
  `oncancel` calls `closeGame` at once (state first, as below), and the game
  on screen is kept until the sheet's `close`, so it slides out whole instead
  of collapsing to its header. **The scoreboard is the top of the sheet**
  (Eric, the same day: team colours and marks right up to the edge, as
  before): the sheet's grip and header leave the flow and float on it
  (`::part(grip)`, `::part(header)` absolute), the board keeps clear with
  `--game-sheet-top` and carries the week and the day on the close button's
  row, and the drag still starts on that strip. Once the content scrolls up
  under them, `GameModal` masks the body's top edge in proportion to the
  scroll (clear for 58px at most, whole by ~100px); at rest no mask is drawn.
  Verified
  that day in Chromium and WebKit at 390 and 1280px (tap, a tap beside it over
  another game, the close button, Escape, back, a `?game=` link, the lock, the
  height steady through the slide-out) and in the iOS Simulator (a drag down,
  two live pushes underneath, a section expanding). Vendored from Folio
  566f909; refresh with Folio's `npm run vendor -- clinch`.
- **⚠️ The game dialog is a native `<dialog>`, and the card→dialog morph is
  gone. Don't bring view transitions back.** Removed on 2026-09-22 at Eric's
  request, after it had been rebuilt four times and still broke: the dialog
  sometimes refused to close, the blur flickered on WebKit (snapshots are
  painted with compositing layers flattened, and backdrop-filter only exists as
  a compositing layer there), and each fix traded one engine's bug for
  another's. Everything it needed is gone with it — `morphCardId` threaded
  through four components, `view-transition-name` handed to exactly one card at
  a time, `flushSync` around the update, `data-morph` on the root, `html.vt`,
  and a scrim that had to outlive the dialog to fade out. `GameModal` now calls
  `showModal()` and gets the focus trap, Escape, the top layer, `aria-modal`
  and focus restored to the card for free; the dim and blur are one element
  inside it (`.game-dialog__veil`). The old reason for hand-building the
  overlay — that view transitions can't see the top layer — no longer applies.
  (Since 2026-10-19 that native dialog is the one inside Folio's sheet, entry
  above, and `.game-dialog__veil` is gone.) Verified: opens from the strip, closes by button, backdrop tap (including a
  drifting one), Escape and the back button; the URL, the scroll lock and focus
  come back clean each way, and a tap on the panel never closes it.
- **The sticky controls bar is a sibling of `<header>`, not its child.** Inside a
  164px `<header>` it had nowhere to stick to and scrolled away with the logo,
  tabs and cog included (bar top 100 / 40 / −50 / −300 / −800 at scroll
  0 / 60 / 150 / 400 / 900). Header.tsx now returns a fragment, so the bar's
  parent is the page. It keeps sticking while a dialog locks scrolling —
  measured at 0 with both dialogs open, scrolled — **as long as the lock is on
  the body, not on `<html>`** (see the scroll-lock entry). Don't wrap it back
  inside `<header>` or any short container.
- **The favourite's game is pinned, never duplicated.** The week view lifts it
  out of its day group into "Your team" rather than showing it twice. A second
  card would carry the same `data-game-id`, which is how the dialog finds its
  way back — and it was worse under the old morph, where two elements sharing a
  `view-transition-name` silently skipped it. The pinned card also survives the "On TV" filter, because your own
  team's kickoff is worth seeing even when you can't watch it.
- **The favourite star is drawn in the team's colour, not gold.** Gold already
  means "division leader" on the playoff picture, and a favourite isn't a status.
- **Games abroad are keyed on ESPN's venue country, not `neutralSite`.** The
  2026 schedule has nine, and all nine are `neutralSite: true` — but so is a
  Super Bowl in New Orleans. `country !== "USA"` is the rule; the client maps
  the country to a flag and gives the city its German name ("München",
  "Mexiko-Stadt"). "Saint-Denis" is shown as Paris, which is how the NFL sells it.
- **Calendar: the file leads, Google's add-event link is second, both from the
  server.** Both come from one `gameEvent()` in `server/src/calendar.ts`,
  because only the server's week data knows the channel. The file is first
  because it is the only one that can reach a calendar on an iPhone (see the
  entry below). It is sent `inline` **only to Safari**, which turns that into
  its "Add to Calendar" sheet; every other browser ignores an inline calendar
  and does nothing visible — on Chrome for iOS the tap looked like it had
  failed — so they get `attachment` and show their own download UI. The dialog
  also says where the file went once it's tapped, because the page cannot tell
  whether it landed.
- **⚠️ The calendar buttons are desktop-only, from 1280px up.** Neither route
  works on Eric's phone — the Google link is swallowed by the Google Calendar
  app (see the entry below) and the `.ics` lands somewhere Chrome for iOS never
  surfaces, so the tap reads as having done nothing. Removed from the phone on
  2026-09-23 at his request: a button that silently fails is worse than no
  button. The gate is `xl:` in `GameModal`'s `CalendarLinks`, matching the
  app's own `DESKTOP_QUERY`, and it is a width standing in for the real
  condition — an iPad in landscape still sees them. Done in CSS, not with a
  media-query hook, so there is no frame where the buttons exist and then
  vanish. If this is revisited, the *file* is the half worth keeping: it is the
  only one that can reach a calendar on an iPhone at all, via Safari turning an
  inline `text/calendar` into its own "Add to Calendar" sheet.
- **⚠️ A link cannot put an event into the Google Calendar app on an iPhone.**
  Settled on the device, twice. iOS hands a link to `calendar.google.com` to
  the installed Google Calendar app, and the app ignores `action=TEMPLATE`
  entirely — it opens, empty. A 302 through our own domain behaves the same,
  and so does a page that forwards itself by script (`googleCalendarPage()`,
  kept because it is right everywhere else): iOS still counts it as the same
  tapped navigation. Don't spend more time on it — the app is the blocker, not
  the link. Hence the file first on a phone, Google second for desktop and
  Android. To get games *into* Google Calendar from the iPhone, the route is
  his Google account added to the iOS Calendar app as the default calendar;
  then the file lands in Google.
- **The way out of the game sheet is a button and a drag, not the backdrop.**
  The sheet's header carries a close button that never scrolls away, and on a
  phone the grip or the header drags it down; the backdrop and Escape are
  extras. Until 2026-10-19 it was a 52px round button floating above the panel
  (`.game-dialog__close`), which went with the sheet. It got there the long
  way: the backdrop tap missed about one
  time in twenty, because a tap that drifts a few pixels is a drag to the
  browser, which then sends no click. Pointer events with 32px of slop fixed
  that in synthetic tests (0/6/12/28px of travel close, 85px doesn't), but Eric
  reported it *worse* on the phone — so the dialog stopped depending on it.
  The sheet's backdrop closes on `click`, so a tap that drifts past the
  browser's slop doesn't close it; accepted, since the drag and the button
  cover it.
  **⚠️ Never close an overlay on `pointerup`.** The tap's `click` comes after
  it, when the overlay is gone, and lands on whatever was under the finger:
  that is how a tap beside an open game opened the game behind it (2026-10-19,
  Eric's iPhone on the Team Schedule; every time in Chromium with touch, a
  race in WebKit that the Simulator never lost). Check overlays with a touch
  tap (Playwright `touchscreen.tap`, `hasTouch`), not a mouse click, which
  never showed it.
- **The game dialog is loaded as a value, not through `React.lazy`.**
  `loadGameModal()` in App.tsx holds the component itself and puts it in state
  (on idle, on tap, or on a `?game=` arrival), so it renders synchronously; the
  chunk is still split out (13.8 kB). This was load-bearing while the dialog
  morphed — `lazy` suspends on its *first* render even with the chunk already
  downloaded, so the browser captured the Suspense fallback and the morph never
  ran on a first open. The morph is gone, but a dialog that opens on real
  content instead of a flash of skeleton is worth keeping.
- **⚠️ `closeGame` must change state synchronously.** It used to close by
  calling `history.back()` and waiting for `popstate`. That meant closing a
  shared `?game=` link left the site entirely: the entry is the tab's own, not
  one this app pushed, so "back" went wherever the reader came from — confirmed
  as a real `back_forward` navigation. State changes first now, and the URL
  follows: our own entry is popped, an arrived-on one is rewritten in place.
- **Unplayed quarters must be gated on `status.period`.** ESPN reports a quarter
  that hasn't happened as `'0'`, not as absent, so a game in the 1st quarter
  would otherwise render as three scoreless ones. Overtime adds linescore
  entries beyond `format.regulation.periods` — don't assume four columns.
- **The sheet's body scrolls, never the sheet.** The old dialog's close button
  was positioned on its panel; when the panel scrolled, expanding the folded
  sections carried the button off-screen and the dialog could not be closed.
  `<ewo-sheet>` keeps its header, close button included, fixed and scrolls
  only its body, and sizes itself in `dvh`, not `vh` (`vh` on iOS counts the
  area behind the browser chrome).
- **Background scroll is locked with `overflow: hidden` — not a body pin.**
  Folio's `lockScroll()`, which the sheet takes while open (Clinch's own
  `lib/scrollLock.ts` did the same until 2026-10-19). This replaced pinning the
  body at `position: fixed; top: -scrollY`, which moved every layer on the
  page, so WebKit re-laid out and repainted the whole visible page on every
  open and again on close (and the game dialog did it *inside* the view
  transition's update). The reason for the pin is gone: WebKit fixed
  `overflow: hidden` not stopping touch scrolling in 2021 (bug 153852), and its
  last loophole — scrolling once Safari's toolbar had collapsed — in Safari
  26.4 (bug 240859). The old dialog added `touch-action: none` on top, belt
  and braces; the sheet doesn't need it. **Which element carries the lock** is the entry
  "The scroll lock goes on `<html>`" further down: it sat on the body until
  `<html>` got `overflow-x: clip`, which silently turned a body lock into a
  no-op. (This entry used to say "on the body, not `<html>`"; that was right
  only before the clip.) Verified with touch
  drags: page stays put under drags on the scrim and the sheet header, the
  settings list still scrolls, scroll position survives close untouched.
- **Team colour never goes *behind* a logo.** The first version put a blurred
  disc of the team's accent behind the mark, which erased the Jets, Eagles,
  Seahawks and Giants — their logos are the same hue as their brand. `TeamLogo`
  draws a neutral plate ringed in the team colour instead. Don't "restore the
  glow".
- **The logo plate is light for every team, and that is arithmetic.** Measured
  over all 32 marks (percentile luminance of the opaque pixels, WCAG contrast
  against each candidate ground): the marks span **34×**, NYG 0.019 to PIT 0.643.
  On the card ground NYG is 1.24:1, LAR 1.77:1, NYJ 2.21:1 — the Jets were a
  green blob. On a near-paper disc the worst team in the league is **4.2:1**, and
  contrast improves monotonically as the plate lightens past ~70% paper. There is
  no dark plate that serves both ends of that range, so don't "tone the disc down
  to fit the theme" — it will silently re-break those three. The white halo that
  used to lift dark marks is gone; on a light plate it only muddied the bright
  ones.
- **Watermarks are the real artwork, and must stay that way.** They shipped once
  as accent-filled silhouettes (logo-as-mask). It was perfectly uniform and Eric
  rejected it on sight — "less cool", he wanted the logos back in full glory.
  Uniformity now comes from measurement instead: `scripts/measure-marks.py`
  measures each asset's *ink* (`mean sRGB × √coverage`) and writes
  `client/src/lib/markWeight.ts`; `TeamWatermark` applies a per-mark opacity
  multiplier plus a gentle `brightness()`. Don't reintroduce masking, and don't
  hand-edit the generated table.
- **Use "ink", not relative luminance, to judge a mark's weight.** Luminance
  weights blue at 0.072, so the Giants' solid navy measures 34× below the
  Steelers; correcting by that factor produced `brightness(3.4)` and a vivid blue
  slab that dominated the NFC East card — visibly worse than the problem. Mean
  sRGB tracks apparent presence far better, and the √coverage term separates a
  big solid shape from a thin outline. Under ink the faintest marks are the
  Panthers and Jets, which is what the eye agrees with. Spread: 11× raw → 1.7×
  corrected, with brightness never above 1.7.
- **The brightness/alpha caps are deliberately mild.** This is artwork; pushing
  harder to close the last of the gap distorts it. A near-black mark being
  slightly quieter than a bright one is honest.
- **Watermark placement lives in the component, deliberately.** One edge,
  vertically centred; `side="left"` exists only for the genuinely mirrored game
  dialog. It used to take a className and the call sites diverged — SeasonHero
  mirrored the NFC card's mark onto the left, straight under its own logo, and
  SeedRow bled its mark into the bottom-right corner where the record and form
  dots live. **A watermark may only go where the right side carries no data**,
  which is why `SeedRow` now has none.
- **Accents come from context (`lib/accents.tsx`), not props.** A chip could
  otherwise render grey simply because its caller only had an abbreviation — that
  was the real reason the schedule strip and the opponent chips inside an
  expanded row looked different from every other mark. Don't reintroduce
  "pass the accent down three levels".
- **Fonts and logos are served locally** (two variable woff2 files, 32 webp
  marks, ~290 kB total). The page makes no third-party requests — no Google
  Fonts, no ESPN CDN hotlinking.
- **Logos load lazily, and the page fetches all 32 once the first screen is up**
  (`lib/logos.ts`). Lazy alone left every tab's new marks a round trip late.
  Loading them all eagerly was measured and is worse: in WebKit at 200 ms
  latency (over HTTP/1.1) the first screen's marks went from 0.23 s to 0.74 s
  behind their rows. The fetch waits for the service worker to take over,
  because marks fetched before that are fetched again for the next tab. Still
  not part of the worker's install, which stays small.
- **The offline shell is a service worker, and it is network-first on purpose.**
  `client/public/sw.js`. Installed to a home screen the app looked like an app
  but opened like a website — a blank screen until the network answered. Three
  rules, and the reasoning is the part worth keeping: navigations and API data
  go to the **network first** and fall back to the cache, because cache-first
  would mean a deploy cannot reach a reader who keeps the app installed, and
  this ships several times a week; fingerprinted files under `/assets/` go
  cache-first, since a hit is always correct; and a snapshot served from the
  cache is rewritten with `stale: true` on the way out, so the page shows the
  banner it already has for old data instead of presenting last Sunday's table
  as this Sunday's. Three things learned the hard way while verifying it:
  - **`fetch(request)` inside a worker can be answered by the browser's own
    HTTP cache**, so "network first" quietly meant "HTTP cache first" — a stale
    snapshot arrived looking live and a redeployed shell never landed. Every
    network-first fetch passes `cache: "no-store"`. `/api/snapshot` is now sent
    `no-store` by the server too, for the same reason.
  - **A navigation request cannot be re-created with different options** (the
    Request constructor rejects mode `navigate`), so the shell is fetched by URL
    instead. One cached entry answers every route, which also stops a `?game=`
    link putting a copy of the shell in the cache per game.
  - **The worker precaches what the shell names.** It is a plain file the
    bundler never sees, so it cannot know this build's hashed filenames — it
    reads them back out of the HTML it just fetched. Without that, a reader who
    installs the app and is next offline gets an unstyled page, because nothing
    but the HTML was cached.
  - **⚠️ The worker fetches the snapshot itself, and that line is load-bearing.**
    The page asks for `/api/snapshot` once, when it mounts — and on a first
    visit that request is already in flight before the worker is installed, let
    alone controlling the page, so it never reaches the fetch handler and
    nothing lands in the data cache. Eric installed the app, closed it, turned
    on flight mode, opened it again and got the shell with no data in it. The
    install step now fetches the snapshot too: one extra request, on the first
    visit ever, and the difference between an app that works offline and one
    that only looks like it does. Don't delete it because "the page already
    fetches that" — the page fetching it is exactly what cannot be relied on.
  - **⚠️ The snapshot is kept in `localStorage` as well, and that is the copy
    that actually has to work.** The worker's cache is the browser's to evict,
    its lifecycle differs between engines, and after the install-time precache
    above was deployed the app *still* opened empty in flight mode on Eric's
    iPhone — with no way to see why from here, since none of it reproduces in
    Chrome. `localStorage` is synchronous, behaves the same everywhere, and is
    already how settings survive. `useSnapshot` hydrates from it on the first
    frame, writes on the first snapshot of a session and again on the way out.
    Verified by deleting the worker's data cache outright and going offline:
    the table still renders, marked stale. Treat the worker's copy as the
    optimisation and this as the guarantee.
  - **Live scores are handed over when the app goes into the background.** They
    arrive over SSE, which the worker never sees, so its copy would otherwise be
    whatever the last page *load* fetched — an app left open through a Sunday
    would still show the 19:00 table on Tuesday. `useSnapshot` posts the current
    snapshot to the worker on `visibilitychange`, which is the moment before it
    might next be opened with no signal, and cheaper than writing to the cache
    every 25 seconds through a game.
  **How to verify it, and two ways this has already been got wrong.** Drive a
  headless Chrome through the real sequence — one ordinary visit, navigate away,
  **stop the server**, visit again — and assert on what renders.
  - Don't use CDP's offline emulation. `Network.emulateNetworkConditions`
    applies to the page's network context and not the worker's, so the worker
    keeps fetching happily and every offline assertion passes for the wrong
    reason. Stop the server instead: that is offline for everybody.
  - Don't let the script fetch anything by hand. The first version of this test
    did `fetch("/api/snapshot")` after the worker took control, which populated
    the data cache — work the real app does not do. It passed, shipped, and
    failed on Eric's phone the same evening. **The test must do nothing the app
    would not do.**
  Checked, after both: installs and takes control, precaches the shell, JS, CSS
  and fonts, caches the snapshot at install, restores the data cache when the
  app is backgrounded, boots with the server down showing the last table marked
  stale, never serves `/api/stream` from cache, and a redeploy still reaches an
  installed reader.
- **A team's season is assembled from the week cache, not fetched per team.**
  `/api/team/:abbr/schedule`. The store already caches every week the poll loop
  has read, so the first team asked for costs only the weeks nobody had opened
  yet, and the next team usually costs nothing. Read six weeks at a time rather
  than eighteen at once — this is somebody else's server, and the first reader
  to open a team in March would otherwise fire seventeen requests in one
  breath. A week that fails is left out rather than failing the season: a
  schedule with a gap in it is still a schedule. The bye is *the week with no
  game in it*, derived rather than stored, and it is rendered in its place in
  the order because a list that skips from 6 to 8 reads as a bug.
- **⚠️ A team's season is a tab, and it took three wrong homes to get there.**
  `/team/:abbr`, `TeamSeason`. Don't move it back. It was:
  1. A section under the week's games. Measured at 430×932 it started **3.5
     screens down a 4.8-screen page** and ran 900px on its own — something you
     find once, by accident.
  2. The second half of a full-width `This week / By team` pill *above* the
     week heading. That shouted louder than the "Week 4" it sat on, which is
     the thing that should be biggest on that screen.
  3. The same switch moved into the week's control panel. Better, but still a
     whole view hidden behind a control that looks like a filter.
  It is a place you go, not a setting you flip, so it is a place: its own tab,
  its own URL, 2.0 screens starting at the top. Three things give a list of
  seventeen near-identical rows some shape — a strip of week cells above it
  (the season at a glance, bye as a gap, a nine-wide grid on a phone rather
  than a ragged wrap), the next game marked with a divider and the opponent's
  accent, and the opponent's **full name** filling the width the first version
  left as a hole between the date and the result. The column is capped at
  760px: seventeen one-line rows stretched across 1800px is a worse read.
- **The team view's air is vertical, never horizontal.** It shipped cramped and
  was opened up on Eric's word — 44px rows (50 from `sm`), 8px between them,
  24–28px between sections. What did *not* change is the row's horizontal
  geometry: `px-2.5` until `sm`, the 21px logo, the 10px gaps. Every pixel
  taken from those comes straight off the opponent's name, which at 390px has
  about 160px for "Los Angeles Chargers" and loses. A first pass raised the
  padding on both axes and pushed three more names into an ellipsis. If the
  truncation ever needs fixing, take the width from the date column (stack the
  day over the time — the taller rows have the room now) rather than from the
  padding.
- **A team's season needs the year, like a week does.** `/api/season/:year/team/
  :abbr/schedule` next to the live one, both over `assembleTeamSchedule` in
  `server/src/teamSchedule.ts` — the live store feeds it the poll cache, the
  archive store its own year-keyed one. The assembly lived inside
  `SnapshotStore` while a team's season was a corner of the week view, and an
  archived season quietly serving *this* season's fixtures was a lie nobody
  would catch, because it looks exactly like a schedule. Making it a tab made
  that prominent enough to fix.
- **Every control the week view has lives in one panel.** The "only games on TV"
  filter sits in a single bordered box under the week heading (`BroadcastBand`,
  which is just a frame around `BroadcastSummary` — the box-less version exists
  for anywhere that wants to supply its own). The team view uses the same box
  for its team picker, capped at 430px so it doesn't stretch on a desktop.
- **There is one way to pick a team, and it is the settings one.** The team view's
  team picker uses the same frame, type and **division grouping** as the
  favourite-team picker in settings — eight short lists rather than two of
  sixteen, alphabetical inside each because the standings order moves every week
  and a list you pick from shouldn't. Note that this keeps settings' 12.5px,
  which is under the 16px that stops iOS zooming a form control on focus:
  consistency won, and the horizontal panning that zoom was once suspected of
  causing turned out to be the week strip. If it ever does bite, both places
  need the same fix.
- **⚠️ An expandable info block must look like `Legend`.** The standings and the
  playoff picture both end with one, so the schedule's does too: same section,
  same button, the same `+` that rotates 45° into a cross, and the same grid of
  titled paragraphs. The first version of `ScheduleHow` invented its own — a
  display-font heading and a chevron — and Eric spotted it immediately. If you
  add a third, copy `Legend` rather than the last thing you wrote.
- **The schedule explainer is the league's formula, not a reading of the data.**
  `ScheduleHow`, at the foot of the schedule, closed by default — it is
  reference to be read once, not something to scroll past every Sunday. The
  content comes from the NFL's published scheduling formula (six in the
  division, four and four against rotating divisions, three from last season's
  finishing positions), which means it cannot drift when the data does. It
  **deliberately says nothing about how bye weeks are placed**: the league's own
  page doesn't state a rule, and the pattern of recent seasons is an observation
  rather than a rule. Don't add it from memory.
- **⚠️ "Apply live scores" is a projection, and the honest part is what it
  refuses to do.** `client/src/lib/liveStandings.ts`. It counts every game in
  progress as if it had just ended — records, points, streak, form, seeds,
  clinch labels. That is not the guessing this app refuses elsewhere: every
  number is arithmetic on a score already on the board. **But it cannot do
  tiebreakers**, which is the whole reason ESPN's `playoffSeed` is taken as
  given in the first place. So the ranking rule is the NFL's seeding on win
  percentage: each division's best record leads it, the four leaders take
  seeds 1–4 by record, everyone else follows by record. Every sort is stable
  over a list that arrives in seed order (divisions in division order), so
  teams that come out level keep the order the real tiebreakers gave them, and
  only a genuine pass moves anybody. Don't "improve" this into a tiebreaker
  implementation, and don't drop the note the toggle shows while it is on; it
  is what makes showing the table at all defensible. The switch only exists
  while something is being played, so there is no dead control six days a
  week.
  - **⚠️ Never rank a conference by record alone.** Until 2026-11-30 the
    projection did, and on 2026-11-29 (week 12) it broke the playoff picture:
    Carolina led the NFC South at 5-5 below two 8-3 wild cards, so with any
    game live Carolina fell out of the field and Detroit and Minnesota took
    seeds 3 and 4. One game in progress anywhere was enough, because every
    projection re-sorts the whole conference. The lockstep test below could
    not see it: it hands the projection's own seeds to the server.
    `tests/liveStandings.test.ts` now replays that week from the real
    snapshot (Monday night live leaves ESPN's table alone; the whole week
    played back live arrives at ESPN's table, labels included) and checks 200
    simulated game days for the shape: one leader per division in 1–4, each
    its division's best record, by record within 1–4 and within 5–16, the
    bye and the wild card round following the seeds.
  - **⚠️ Sort on the record, not on ESPN's `winPct`.** ESPN sends it as a
    32-bit float (8-3 is 0.72727275, 7-4 is 0.6363636), while a team the
    projection moves gets an exact one: two teams on the same record compare
    unequal, and a level team jumps the queue, up at 8-3 and down at 7-4.
- **The projection runs on the client, and that is a measurement.**
  `conferences` is **70 kB of a 75 kB snapshot** — so serving a second,
  adjusted copy would nearly double every SSE push, every 25 seconds, for
  hours, on a phone, in exactly the hours the feature exists for. The page
  already has every number. The cost is that the clinch arithmetic now lives in
  two places (`server/src/derive.ts` and `liveStandings.ts`), and the thing
  that stops them drifting is in `tests/liveStandings.test.ts`: it runs the
  projection over games in progress, then has the *server* build the same
  season from those games as finished results, and asserts the two tables match
  field for field. Change one implementation without the other and that goes
  red. It has already earned its place — five of ten mutations slipped past the
  first version of those tests, including ranking by wins instead of win
  percentage and letting level teams reshuffle.
- **⚠️ Every view that shows a score follows the stream.** Only the snapshot
  arrives over SSE; the Week and Team Schedules are requests of their own. On
  2026-10-18 the Week Schedule, open on an iPhone through a game day, kept the
  score it had loaded an hour earlier, and the refresh button, which renews
  the snapshot, could not touch it. The team schedule was held for the whole
  session. Both now reload when `scoresVersion(snapshot)` changes (a score, a
  clock, a state or a kickoff in the snapshot's games): every poll while a
  game is on, never between games. A reload that fails keeps what is on
  screen. A new view with scores in it takes the same key.
- **⚠️ Every upstream call settles on our clock, and so does every poll.**
  On 2026-10-09, after two days of the NAS losing DNS on and off, one poll
  never settled: no answer, no error, no timeout, although `getJson` aborted
  its request after 12 seconds. The loop waits for a poll to finish before it
  schedules the next, so the server kept Friday's table through a whole Sunday
  of games: 0–0 everywhere, no live state, so no "Apply live scores", and a
  refresh button that only joined the stuck poll. `/api/health` still said
  ok, so nothing noticed. Now `withDeadline` (`server/src/deadline.ts`) races
  every ESPN and listings request against its own timer instead of trusting
  `fetch` to honour the abort, a whole poll has a deadline of its own
  (`CLINCH_POLL_DEADLINE_MS`, five minutes, above a cold start's two dozen
  requests timing out one after another), and `/api/health` answers 503 when
  no poll has finished for longer than a working loop allows, which Docker
  and Pulse both see. `tests/polling.test.ts` stubs a `fetch` that never
  answers.
- **The refresh button goes upstream, not to the cache.** An installed app has
  no browser chrome to pull down on, so there is no pull-to-refresh — hence a
  button, next to the sync pill where a reader already looks to see how current
  the page is. It POSTs `/api/refresh`, which makes the server poll ESPN now
  rather than on its 120-second idle cadence; a button that only re-read what
  the server already had would visibly do nothing. Guarded twice: `refresh()`
  joins the poll already in flight rather than starting a second, and a poll
  from the last five seconds is answered as-is. It also rebuilds the `EventSource`, and **that is
  the half that matters on a phone** — iOS suspends a backgrounded app and the
  stream it was holding never comes back, which is how an installed app sits
  showing Sunday's table on Monday. Returning to the app does the same thing by
  itself, on `visibilitychange`.
- **The refresh overlay is held open on purpose, and never shows on the silent
  path.** The request usually answers faster than the eye can register, so
  without something deliberate on screen, refreshing an already-current page is
  indistinguishable from pressing a dead button. `useSnapshot` therefore keeps
  the acknowledgement up for a minimum (700ms, then a 260ms fade) — it only
  ever *extends*, so a slow refresh shows for exactly as long as it takes. Two
  things worth not undoing:
  - **The timing lives with the action, not with the overlay.** Every state
    change happens in an event handler or a timer callback, which is what keeps
    `RefreshOverlay` stateless and out of the "setState inside an effect"
    pattern that mirroring a prop would need. An earlier version used a
    `useHeld` hook and a mirrored `mounted` flag; it worked and cost two lint
    warnings, and moving the clock into `useSnapshot` removed both.
  - **`visibilitychange` refreshes silently.** Coming back to a backgrounded
    app refreshes too, and blurring the page on every switch back would be
    intolerable. Only the button is loud.
  The veil follows the old game dialog's recipe: `backdrop-filter` **unprefixed
  only** (Lightning CSS adds the -webkit- form; writing both keeps just the
  last), and `data-overlay` on the root to pause ambient motion underneath,
  because animating anything behind a blur recomputes it every frame. The
  reduced-motion rules already force `animation-iteration-count: 1`, so the
  spinning ring stops rather than thrashing at 0.01ms — worth knowing before
  adding another infinite animation anywhere near a blur.
- **⚠️ The week strip needs `contain: paint`, or the whole page pans sideways.**
  `WeekGames`' horizontal strip is sixteen 148px cards behind `overflow-x:
  auto`. That clips them *visually*, but their scrollable overflow — about
  2000px of it — still counted towards the document's own scrollable area, so
  the page could be dragged left with nothing visible out there. Measured:
  `documentElement.scrollWidth` 2004 against a 500px viewport, and `<header>`
  physically moving 400px on `scrollTo(400, 0)`. **`overflow-x: hidden` on
  `<html>` and `<body>` does not stop it**, and neither did the bleed margins,
  a `max-width`, `overscroll-behavior`, or clipping any ancestor; paint
  containment is the one thing that does, because it stops the overflow
  propagating at all (scrollWidth drops to 490). Only applied while it is a
  scroller — from `sm` up it is an ordinary grid. Reproduce by reading
  `header.getBoundingClientRect().left` after `window.scrollTo(400, 0)`:
  `window.scrollX` alone lies, it reports 400 whether or not anything moved.
- **A form control under 16px makes iOS zoom, and a zoomed page pans.** The
  season picker was a 12.5px `<select>`, which is the size the header chrome is
  drawn at — and focusing it zoomed the whole page in on iPhone. The select is
  now transparent, 16px, and sits *over* a visible span that carries the design
  at 12.5px. Don't merge them back together, and don't reach for
  `maximum-scale=1` on the viewport: it buys the same thing by taking pinch
  zoom away from everyone.
- **⚠️ The scroll lock goes on `<html>`, and the reason is the line above it.**
  Folio's `lockScroll()` checks for this and locks `<html>` whenever it has an
  overflow of its own (Clinch's `lib/scrollLock.ts` did it by hand until
  2026-10-19). CSS gives the *viewport's* overflow to the
  root element, with one exception: when `<html>` is `visible` in **both** axes
  the viewport takes `<body>`'s values instead. The lock used to sit on the
  body for exactly that reason — and then the horizontal-panning fix gave
  `<html>` an `overflow-x: clip`, which took it out of `visible`, cancelled the
  exception, and turned `body { overflow: hidden }` into a no-op. **The scroll
  lock did nothing for weeks and nobody saw it**, because `touch-action: none`
  on the dialog still caught most drags; it only leaked when a drag began in
  the dialog's own scroller, so it showed up as "sometimes the background
  scrolls on mobile". Measured at 390px from scroll 600: body-hidden let a
  wheel move the page, html-hidden held it. Two CSS changes in different files,
  each correct alone, that broke each other — if you touch either, re-check the
  other.
- **The lock pays back the scrollbar it takes.** Hiding the root's overflow
  removes the scrollbar, and on a classic one that returns its width to the
  page: 1270 → 1280 at desktop width, everything jumping 10px on open and back
  on close. `lockScroll()` (Folio's now, Clinch's before) measures `innerWidth - clientWidth` *before* hiding
  and replaces it with `padding-right`. `scrollbar-gutter: stable` is the
  tidier answer and was tried first — Chromium computes it and does not honour
  it on the root under `overflow: hidden`, same 10px jump. Zero on overlay
  scrollbars, so it never runs on Eric's machines.
- **`overflow-x: clip` on `<html>` and `<body>`, never `hidden`.** `hidden`
  against a visible other axis computes that axis to `auto`, which makes the
  element a scroll container — and an overflow on `<html>` then leaves `<body>`
  as a scroller wrapping the page, which is what threw the sticky bar 20px out
  (see the scroll-lock entries above). `clip` creates no scroll container. Verified after
  the change: vertical scrolling lands exactly at 0/150/400/900 and the sticky
  bar sits at 106 then pins to 0, unchanged.
- **The flag and the city in the abroad badge share a baseline, not a box
  centre.** A flag emoji's ink is about 16px tall inside an 11px line box while
  the mono face's is 8px, so centring the two *boxes* leaves the flag visibly
  off against the text — by a different amount on each engine. Measured with
  canvas metrics: relative to the baseline both inks are centred at the same
  offset (−4.0px at 11px), so aligning baselines aligns the ink without a
  per-platform nudge. The pill itself stays centred in its row and 19px tall to
  match the broadcast badge.
- **An archived season is a separate store, not a season argument.** 2021–2025,
  `server/src/archiveStore.ts`, `/api/season/:year`. `SnapshotStore`'s week
  cache is keyed by week alone — correct while only one season is ever in it,
  and silently wrong the moment 2023's week 3 can land in the same slot as this
  week's. The archive keys by year as well, caches the *promise* rather than the
  result (so two readers on a cold container don't both spend 22 requests), and
  deletes a season that failed to build so one bad afternoon upstream doesn't
  break that year until the container restarts. A finished season cannot change,
  so it is held forever and is the one response here a browser may cache.
  The list stops at 2021 deliberately: the 17th game arrived that year and the
  seventh seed in 2020, so an older season would render and be quietly wrong.
- **⚠️ Elimination asks `finishesAhead`, not ceiling-against-floor.** Found by
  the archive: Seattle finished 2023 at 9-8, level with the Packers, who took
  the last NFC place on tiebreakers — and the raw comparison only had Seattle's
  ceiling *equalling* the cut's floor, so it read "on the bubble" in January
  with no games left to play. `finishesAhead` already handled the settled case
  for clinching (both teams done, level, the seed decides); elimination now uses
  it too. Live-season behaviour is unchanged — it is a strict generalisation.
- **⚠️ Out means both doors are shut: the wild card and the division.** Since
  2026-11-30 a team is eliminated only when the 7 seed finishes ahead of it
  *and* a division rival does. Seeds 1–4 go to the division winners whatever
  their records, so in a division led at 7-8 a 6-9 team in week 16 is alive
  however far ahead the wild cards are; the cut alone called it out. The rule
  is in `derive.ts` and `liveStandings.ts` alike, pinned by the lockstep test.
- **The season lives in the URL, not in settings.** `?season=2023`, preserved
  across every navigation by `useRoute`. It is a property of what you are
  looking at rather than a preference: a link to the 2023 table should open the
  2023 table for whoever you send it to. Changing season drops the week, because
  `/week/14` of 2023 and of this season are different pages and the one you were
  reading may not exist in the other.
- **The season picker is a native `<select>`.** It is the one control that has
  to open on top of everything else, and every hard bug in this app has been an
  overlay. On iOS the native one is a wheel the reader already knows. It sits
  where the year was already printed in the header, so it costs no width on a
  phone — the sticky row below is already five tabs wide.
- **The tests cover what goes quiet and then has to be right.** `tests/`, run
  with `npm test`. Four choices in it are deliberate:
  - **Node's own runner, and no test framework.** `node --test` with `tsx` for
    the TypeScript. The suite added three devDependencies to the repo root and
    nothing to either package; the same reasoning as no UI framework and no
    icon package.
  - **The fixtures are real responses, not shapes invented to pass.** The 2025
    standings are ESPN's own JSON, trimmed to the fields `espn.ts` declares.
    The listings are the anchor tags lifted verbatim out of a live TV Spielfilm
    page — including a Sunday-night game printed on Sunday and timed 02:00 on
    Monday — and out of a genuinely past-horizon request, which answers with 25
    other channels' programmes and no RTL row at all. The ran.joyn page is kept
    with its own typos ("Septmeber", "Los Ageles Rams"), because surviving
    those is the documented behaviour. Re-cut them from live sources rather
    than editing them by hand.
  - **The 2025 season is the golden table, and it earns its place.** Carolina
    won the NFC South at 8-9 and is seeded above two 12-5 teams; Green Bay
    finished 9-7-1, so the half-win currency is load-bearing; Denver and New
    England both finished 14-3, so the bye rests entirely on the settled-seed
    tiebreak. ESPN returns the AFC West as LAC, KC, LV, DEN — the division
    winner last — which is what the sort-by-seed exists to fix.
  - **Every test was checked by breaking the code.** 63 mutations, each
    reverting one documented decision (chalk in the bracket, the parser canary,
    ties as whole wins, `unavailable` for an unknown day, folding `.ics` by
    character); all 36 turned the suite red. Two early versions of tests passed
    against a broken build and were rewritten — a test nobody has seen fail is
    not yet evidence of anything. The script was scratch, not in the repo;
    doing it again by hand is a few minutes' work and worth it when you add a
    test to this suite.

  What it does **not** cover: anything rendered. No component, browser or
  visual tests — layout, colour, motion and the dialog are still checked by
  hand, and on a phone. `snapshotStore`, the SSE fan-out and `index.ts` are
  untested too; they are mostly I/O and shutdown sequencing, and the shutdown
  behaviour has its own reproduction in the entry above.
- **The Stats view (2026-12-22): leaderboards, with a map on top of the teams.**
  Three looks were drawn with real numbers (`plans/clinch-stats/` in the
  workspace repo); Eric took the cards built like a division card, plus the
  attack-against-defence map from another one. Twelve player stats, ten for
  teams, eight facts about the season. Returns, punting and anything that
  predicts are left out on purpose.
  - **Not in the snapshot, not in the poll loop.** It takes sixteen requests
    upstream, so `statsStore.ts` builds it when somebody opens the tab and
    keeps it: half an hour, five minutes while games are on, a minute once a
    game has ended or when a list was missing, for good for a finished season.
  - **⚠️ Not from ESPN's `leaders` endpoint**, although it has every category in
    one answer: 2.5 MB, and for a past season it answers 500 to anything above
    the top eight or nine. One sorted `byathlete` request per stat works for
    every season and names the team the player was on that year.
  - **⚠️ ESPN's passer rating has no minimum.** Unfiltered, the leader was a
    backup with 34 throws. The NFL's rule is applied here: 14 throws for every
    game his team has played.
  - **`dates=2026` on the scoreboard is the calendar year**, so the season's
    last two weeks are asked for by number and last January's games dropped.
    A range of dates answers 400. Checked: 272 of 272 games for 2023 and 2026.
  - The numbers stay the regular season's in January.
  - The map nudges marks apart where they would overlap, so a mark's exact
    numbers are in its label, not in its pixel.
- **The reader chooses the tabs (2026-12-22), and what's stored is the hidden
  ones** (`hiddenTabs`, `client/src/lib/tabs.ts`). With the seventh tab the bar
  had outgrown a phone by more than half. Storing the kept ones instead would
  hide every future view from anyone who had touched the setting. Settings
  can't be hidden, nor the last view. Hiding isn't removing: the URL still
  opens, and the tab shows while its page does. "Opens on" keeps the reader's
  pick and only works around it while that tab is hidden.
- **And their order (2026-12-22)**: `tabOrder`, on Folio's `<ewo-reorder>`, dragged by the grip so the
  page still scrolls under a finger. The full order is stored, hidden tabs included, so one switched
  back on returns to its place. A view added later goes behind the one it usually follows
  (`orderTabs`).

- **Update notices come from Dashboard (2026-12-22), and Clinch is the pilot.**
  A banner or dialog shown once after a bigger update; Eric decides per update
  on Dashboard's What's new page. It arrives in the `/_f.js` the app relays
  already, so Clinch holds one thing only: `useRoute` takes the button's
  `ewo-notice-open` event and opens the page in place. Who sees it and when is
  `dashboard/widget/notice.ts`; it waits while a game's sheet is open.
  **⚠️ `/_f.js` is loaded with a number that changes every five minutes.**
  Cloudflare sends every `.js` with a four-hour browser cache, whatever the
  server says, so a notice would have reached a returning reader hours late.
  **A commit with a `Release-note:` adds a draft for it** to the top of `notices` in
  `client/public/ewo.config.json`: the note word for word, a title of a few words and the text in
  German, and the page the button opens. Dashboard fills its form with it; `tests/family.test.ts`
  checks the limits. Drop the oldest when there are more than 20.

## Process notes

- **Deployed and live.** `github.com/ewolution94/clinch` is **public**, CI is
  green, and `ghcr.io/ewolution94/clinch:latest` is **public and multi-arch**
  (amd64 + arm64) — verified pullable anonymously, so Portainer needs no
  registry credentials. Running on the NAS behind the Cloudflare Tunnel at
  **clinch.ewolution.cloud**, port 4600, no volume.
- **⚠️ Work on `release`. Never check out `main`.** Eric said so directly on
  2026-09-17 after it happened twice. `release` is the CI branch and the one he
  lives on; don't "tidy up" the divergence between the two, and don't
  fast-forward `main` onto it. This supersedes the older advice in this section.
- **To redeploy:** commit on `release` and push it. That is the whole deploy as
  of **2026-09-28**: the branch is the CI trigger, a green run publishes
  `:latest`, and Watchtower on the NAS follows it within ~5 minutes. Confirmed
  live from the container's own log — `scanned=1 failed=0`, repeated every
  poll, which is both halves of the proof: it sees exactly the one labelled
  container (so the label scoping works) and the anonymous GHCR pull raises no
  auth error. No more manual Portainer "Recreate".
  The Clinch stack is `deploy/portainer-stack.yml`; it must NOT be the repo's
  `docker-compose.yml`, which has `build: .` and would make Portainer build
  instead of pull.
- **⚠️ The deploy ends at the NAS, not at the phone.** An installed iOS PWA
  suspends rather than quits, so tabbing back to it resumes the existing
  document and never re-fetches. Swipe it out of the app switcher and reopen to
  pick up a deploy. The in-app refresh button does not do it — it re-fetches
  the snapshot, not the document.
- **Watchtower isn't part of Clinch.** It started as a second service in this stack, then
  lived in `deploy/watchtower-stack.yml`. On 2026-10-20 the user made it a topic of its own:
  its stack file and the decisions that were here (no polling without it, its own stack,
  anonymous pulls, label scoping, the pinned fork) moved to the workspace repo,
  `development/.claude/skills/portainer/watchtower/`, owned by the Workspace session.
  Clinch keeps only its `watchtower.enable` label.
- **No Docker on the dev machine.** The image is only ever built by CI, so a
  Dockerfile change cannot be smoke-tested locally — push to `release` and watch
  the Actions run.
- **Broadcast sources are scraped HTML, not APIs.** Neither `tvspielfilm.de` nor
  `ran.joyn.de` promises us anything; both were verified to answer Clinch's own
  user-agent (no browser UA needed) and `robots.txt` allows the paths used.
  Volume is ~7 requests per week view behind a 6-hour cache. If either markup
  changes, badges vanish and nothing else breaks — that is by design, and
  `CLINCH_BROADCAST=off` turns the whole thing off.
- **Adding Nitro or Sky is an env change, not code.** `CLINCH_OUTLETS` defaults
  to `RTL,RTL+`; the parser already sees Nitro (`RTL-N`, which carries the free
  Sunday 19:00 *Sky NFL-Konferenz* whiparound) and Sky (`SKYSTE`). Eric was
  asked and chose RTL + RTL+ only.

### What has actually been verified

**By the suite** (`npm test`, 226 tests, ~2s) — derivation, the bracket, the
listings parser and the four broadcast states, the calendar export, the season
archive, week labelling and the settings guard. See the testing entry above for what it
deliberately doesn't cover.

**By hand**, everything below, and everything visual. There is no browser or
component test, so anything about layout, colour or motion is still a person
looking at it.

- **Derivation** against the finished 2025 season: every clinch/elimination
  label correct, including the 1 seed and the 8-9 division winner. Plus a
  synthetic week-13 table for the mid-season branches.
- **Contrast, measured in the page** rather than eyeballed (the audit script is
  worth rebuilding if you touch colour): light went 55 failing → **0 of 608**
  elements; dark is 0. The one flagged "AFC" is the gradient-clipped heading,
  whose `color` is transparent, so the probe can't read it — a false positive.
- **Logos**: 169 chips across all four routes at 375px and 1280px, live 2026 and
  `CLINCH_SEASON=2025`. None missing plate or ring, none without a team colour,
  **zero glyph overlaps** with any watermark. The game sheet is the one
  intentional exception — its marks sit behind the header text by design.
- **Broadcasts** against live listings: week 2 six of sixteen (five RTL + the
  RTL+ exclusive), week 3 correctly `candidate`, week 8 `unknown`, a forced
  timeout degrading to `unknown` rather than `unavailable`.
- **Settings**: German day/month names render while *Wild Card* and *Bye* stay
  English; landing redirects from `/` only and `/week/3` deep-links through;
  creative + reduced clamps all 21 animations; the corrupt-value guard keeps
  good fields and defaults only bad ones.
- **Shutdown**: SIGTERM with one, three and twelve signals, and three `tsx
  watch` reloads with a stream held open — all exit in 0s with no warnings.

**Chrome on an iPhone is WebKit.** Every iOS browser is. So anything that
differs between Blink and WebKit — view-transition snapshots, backdrop-filter,
scroll locking — cannot be seen from headless Chrome, and it is where the
hardest bugs here came from. The Mac has Xcode and an iOS runtime installed;
once the Xcode licence is accepted
(`sudo /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild -license accept`
— `xcode-select` points at the Command Line Tools, so plain `xcodebuild`
fails), the iOS Simulator runs the real iOS WebKit and is the way to check.

**GPU cost, approximated: run Chrome with `--disable-gpu`.** Compositing then
happens on the CPU, and `SystemInfo.getProcessInfo` over CDP reports the GPU
process's CPU time — blurs, filters and layer blending included. Diff it over
a few idle seconds and around an interaction. That is how the always-animating
page was found (420–460ms/s idle → 0–4ms/s). Knock suspects out one at a time
by injecting a `<style>` and re-measuring.

**Filming a transition: pause and seek it over CDP.** Racing screenshots
against a running animation lies (captures lag the screen). Instead listen for
`Animation.animationStarted`, `Animation.setPaused` every animation, then
`Animation.seekAnimations` to exact times and screenshot each. It catches CSS
transitions too. And `Page.captureScreenshot`'s `clip` is in *document*
coordinates — on a scrolled page it photographs the wrong region.

**Performance: don't time things in the Claude Code browser pane.** It is
always `visibilityState: "hidden"`, so timers get throttled harder the longer
the page sits: the same second open of the settings dialog measured 14ms early
in a session and 4.5s later on. What worked was the local Chrome
(`/Applications/Google Chrome.app`) run headless and driven over CDP with
Node's built-in `WebSocket`: a 390×844 @3x mobile viewport,
`Emulation.setCPUThrottlingRate` at 4–6, tap → double-rAF to the first real
frame, and a `longtask` PerformanceObserver. Serve two builds side by side
(proxying `/api` to the dev server) and **alternate which runs first**. The first
measurement in a fresh Chrome process carries a ~110ms cold-start task whichever
build it is, and that confound made the fixed build look worse in one run. Two gotchas
in writing the driver: Chrome may bind the debugging port to IPv6 `::1`, so
pass `--remote-debugging-address=127.0.0.1`; and attach the WebSocket `open`
listener (or check `readyState`) *before* any `await`, or the event can fire
unheard and the script hangs forever on `about:blank`. Kill spawned Chromes by
PID — a hung driver leaves them behind. The scripts were scratch files and are
not in the repo.

**Not verified, and needing a human or time:**

- **Whether creative actually looks good in motion.** Sampled numerically only.
- **Animation and dialog behaviour can't be exercised in the Claude Code pane**
  — it is always `hidden`, so animations freeze and its screenshots are frozen
  frames. Headless Chrome reports `visible` and its `Page.captureScreenshot` is
  reliable; drive input with `Input.dispatchTouchEvent` and check state with
  `Runtime.evaluate`. Two traps met while testing the dialog: the profile
  persists `localStorage` between runs, so "where I left off" silently
  redirects a later run to another route — set the settings key first; and a
  `Input.dispatchTouchEvent` can hang after certain sequences, so give every
  protocol call a timeout and print results as they come rather than at the
  end.
- **Broadcasts beyond the ~14-day listings horizon** — postseason, Munich,
  Thanksgiving, Saturday weeks.
- **The Dockerfile**, since there is no Docker on the dev machine: push to
  `release` and watch the Actions run.

- **Eric reviews on a phone first.** Several rounds of feedback were purely
  mobile: type too small, a dialog that couldn't be closed, the page scrolling
  behind a sheet. Check 390px before calling anything done.
- `CLINCH_SEASON=2025` is the fastest way to see the UI with a full season of
  data in it — worth doing before judging any change to the playoff view, since
  week 1 shows almost everything tied.
- **Stop dev servers by exact PID**, never a broad `pkill -f vite` (that once
  killed his unrelated projects). Every verification server from this session
  was stopped.
- `.claude/launch.json` was added so the Claude Code browser pane can start the
  dev server itself (`preview_start`, name `clinch`). It is not needed by
  `npm run dev`.
- **Give commands with a `cd` in them.** Two separate steps were lost to
  commands run from `~/Documents/development` instead of the repo
  (`npm --prefix clinch` resolving to `clinch/clinch`, and a `git push` outside
  a work tree). Self-contained one-liners only.
