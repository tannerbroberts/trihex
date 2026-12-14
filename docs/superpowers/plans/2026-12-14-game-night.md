# Trihex Game Night Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Trihex a hosted, phones-only family game: name on first visit, a two-step table setup, QR sharing first and a share link second, host-admitted late arrivals, a first-round coach and a visual polish pass, deployed to Railway.

**Architecture:** The single Express + `ws` process stays. It gains a production mode that serves only `dist/` and `/api/health`, per-IP limits, and a join-request flow in `server/rooms.ts`. The client stays vanilla TS + SVG: new screens live in small modules under `src/client/`, and pure logic (presets, name rules, set storage) is split out so vitest can test it without a DOM. Railway runs `npm run build` and then `npm start`. Deploys are manual (`railway up`), with no GitHub auto-deploy.

**Tech Stack:** Node 24, TypeScript 7, Express 5, ws 8, Vite 8, Vitest 5, qrcode, Railway CLI.

**Spec:** `docs/superpowers/specs/2026-12-14-game-night-design.md`

## Global Constraints

- Node 24+. `package.json` gets `"engines": { "node": ">=24" }`.
- Phones only: there is no big-screen view.
- No player-visible developer vocabulary: never show "server", "port", "localhost", "websocket", "LAN" or "IP" in player-facing copy.
- 4-letter room codes stay, and they're the only key to a table. There's no secret token in links.
- A table holds up to 12. Setup doesn't ask for a seat count.
- In production (`NODE_ENV=production`), `/api/info` and `/api/sets*` are not served. `GET /api/health` returns 200.
- Respect `prefers-reduced-motion` for every animation added.
- Deploys are manual from `master` via `railway up`. Never connect GitHub auto-deploy, because a deploy drops live tables.
- Keep the existing dark palette and the triangle-hexagon logo as the visual base.

## Review Focus

1. **A whole family on one home Wi-Fi** shares one IP: 12 phones connecting, reconnecting after sleep, and joining must never hit a limit. *(Task 2 test: `one IP can seat a full table`.)*
2. **The host's phone locks while someone is asking to join.** The request must survive, it must still be there when the host comes back, and it must pass to the new host if the host role moves. *(Task 3 test: `requests survive host disconnect and follow the crown`.)*
3. **A latecomer admitted mid-round must not change that round.** They mustn't block round end, change the point scale, or receive the puzzle. They play from the next round. *(Task 3 test: `admitted latecomer sits out the current round`.)*
4. **The requester's phone sleeps or reloads while asking.** On reconnect they must see "Asking…" again, not a dead screen. Repeated asks must not create duplicate host banners. *(Task 3 tests: `requester reconnect restores asking state`, `asking twice keeps one request`.)*
5. **A stale link to a table that's gone** (a deploy or 10-minute expiry) gets a friendly "That table has ended" with "Start your own table", not a raw error. *(Task 2 test: `unknown code errors with not_found`. Task 7 renders it.)*

---

### Task 1: Production server mode and health check

**Files:**
- Create: `server/app.ts`
- Modify: `server/index.ts` (use `createApp`; keep Vite middleware in dev and `listen`)
- Modify: `src/client/play/play.ts:45-51` (only fetch `/api/info` when `location.hostname` is local; otherwise `lanBase = location.origin`)
- Modify: `package.json` (add `engines`)
- Test: `tests/app.test.ts`

**Interfaces:**
- Produces: `createApp(opts: { prod: boolean; store?: Store }): express.Express`. It sets `trust proxy` to `1` when `prod`. It serves `GET /api/health → 200 {"ok":true}` always. When `!prod` it serves `GET /api/info` and `GET /api/sets`, `GET /api/sets/:id` (read-only, for Task 5's one-time localhost import). When `prod` it serves `express.static(dist)` plus the SPA fallback for non-`/api` paths.

- [ ] **Step 1: Write failing tests** in `tests/app.test.ts`. Listen on port 0 and use `fetch`:
  - `health is 200 in both modes`: `GET /api/health` → 200, body `{ ok: true }`, for `prod: true` and for `prod: false`.
  - `prod hides info and sets`: with `prod: true`, `GET /api/info` and `GET /api/sets` are not JSON 200. Assert `res.headers.get('content-type')` doesn't include `application/json`, or the status is 404.
  - `dev serves info`: with `prod: false`, `GET /api/info` → 200 with `lan` an array.
  - `no POST or DELETE on sets in any mode`: `POST /api/sets` → 404 for both modes.
- [ ] **Step 2: Run** `npx vitest run tests/app.test.ts`. Expected: FAIL (cannot find `../server/app.ts`).
- [ ] **Step 3: Implement** `createApp` in `server/app.ts`, move the routes out of `server/index.ts`, and delete the POST/DELETE set routes. Add `"engines": { "node": ">=24" }` to `package.json`. Change `play.ts` so it doesn't request `/api/info` off localhost.
- [ ] **Step 4: Run** `npx vitest run tests/app.test.ts && npm run typecheck`. Expected: PASS, no type errors.
- [ ] **Step 5: Commit** `feat(server): production mode with health check and no shared set store`.

### Task 2: Per-IP limits, room cap and error codes

**Files:**
- Create: `server/limits.ts`
- Modify: `server/rooms.ts` (constructor options; `handle` takes `ip`; error codes)
- Modify: `server/ws.ts` (client IP, per-IP socket cap, pass `ip` to `handle`)
- Modify: `src/core/protocol.ts` (error code)
- Modify: `server/index.ts` (`attachWs(server, rooms, { trustProxy: prod })`)
- Test: `tests/limits.test.ts`, `tests/rooms.test.ts`, `tests/ws.test.ts`

**Interfaces:**
- Produces in `server/limits.ts`:
  - `class RateLimiter { constructor(max: number, windowMs: number); hit(key: string, now?: number): boolean }`. It returns `false` once `key` exceeds `max` hits in the trailing `windowMs`, and it prunes old keys.
  - `clientIp(req: http.IncomingMessage, trustProxy: boolean): string`. This is the first `x-forwarded-for` entry when `trustProxy`, otherwise `req.socket.remoteAddress ?? 'unknown'`.
- Produces in `src/core/protocol.ts`: `export type ErrorCode = 'not_found' | 'full' | 'busy' | 'rate_limited'`. `ServerMsg` error becomes `{ t: 'error'; msg: string; code?: ErrorCode }`.
- Produces in `server/rooms.ts`:
  - `interface Limits { maxRooms: number; createsPerMin: number; joinsPerMin: number }`, with defaults `{ maxRooms: 500, createsPerMin: 10, joinsPerMin: 60 }`.
  - `new Rooms(limits?: Partial<Limits>)`.
  - `handle(token: string, m: ClientMsg, ip = 'local')`. Rate limits apply only to `create` and `join`.
- Produces in `server/ws.ts`: `attachWs(server, rooms, opts?: { maxSocketsPerIp?: number /* default 30 */; trustProxy?: boolean })`. Sockets over the cap are closed with code `1008`.

- [ ] **Step 1: Write failing tests:**
  - `tests/limits.test.ts`:
    - `allows max hits then refuses within window`: `new RateLimiter(3, 1000)`, hits at now=0,1,2 → true, now=3 → false, now=1001 → true.
    - `clientIp honours proxy only when trusted`: a request with header `x-forwarded-for: '1.2.3.4, 10.0.0.1'` and socket `9.9.9.9` gives `'1.2.3.4'` when trusted and `'9.9.9.9'` when not.
  - `tests/rooms.test.ts`:
    - `unknown code errors with not_found`: join `'ZZZZ'` → the last error has `code: 'not_found'`.
    - `room cap returns busy`: `new Rooms({ maxRooms: 1 })`. A second create from a different token → `code: 'busy'`, and `rooms.rooms.size === 1`.
    - `create rate limit per ip`: `new Rooms({ createsPerMin: 2 })`. Three creates from ip `'1.1.1.1'`: the third gives `code: 'rate_limited'`. A create from `'2.2.2.2'` still succeeds.
    - `one IP can seat a full table`: with default limits, 12 tokens from ip `'5.5.5.5'` create or join one room, and all 12 are seated with no error messages.
  - `tests/ws.test.ts`:
    - `caps sockets per ip`: `attachWs(server, new Rooms(), { maxSocketsPerIp: 2 })`. The third concurrent connection receives close code 1008, and the first two stay open.
- [ ] **Step 2: Run** `npx vitest run tests/limits.test.ts tests/rooms.test.ts tests/ws.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `limits.ts`, the `Rooms` options and IP handling, and the error codes. Existing errors map to codes as follows: `'Room not found'` → `not_found`, `'Room is full'` → `full`. Keep the existing tests passing; they call `handle` without `ip`.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): per-ip limits, room cap and error codes`.

### Task 3: Join requests, admit, and waiting latecomers (server)

**Files:**
- Modify: `src/core/protocol.ts`
- Modify: `server/rooms.ts`
- Test: `tests/rooms.test.ts`

**Interfaces:**
- Consumes: `ErrorCode` and `handle(token, m, ip)` from Task 2.
- Produces in `src/core/protocol.ts`:
  - `PlayerView` gains `waiting: boolean`, which is true for a player admitted mid-game until the next round starts.
  - `RoomView` gains `pending: { id: string; name: string }[]` (public ids only).
  - `ClientMsg`: `create.seats` becomes optional. Add `{ t: 'admit'; id: string; accept: boolean }` (host only) and `{ t: 'cancelJoin' }`.
  - `ServerMsg` adds `{ t: 'joinRequest'; state: 'asking' | 'declined'; code: string; host: string }`, where `host` is the host's display name.
- Server behaviour:
  - `create` without `seats` gives 12 seats.
  - `join` when `phase !== 'lobby'` records a request (`{ token, pid, name }` on the room, plus a `Rooms.asking: Map<token, code>`), sends `joinRequest asking` to the requester, and broadcasts. One request per token: asking again re-sends `asking` and doesn't add a duplicate.
  - `admit accept:true` (host only) seats the player with `waiting: true`. `accept:false` removes the request and sends `joinRequest declined`.
  - `cancelJoin` removes the requester's request.
  - `connect` for a token in `asking` re-sends `joinRequest asking`.
  - `toLobby` (reset) seats every pending requester normally and clears `waiting`.
  - Waiting players are skipped by `maybeEndRound`, by the `scoreRound` player count, by `puzzleFor` and by `fill`. `startRound` clears `waiting`.
  - Admitting into a full table sends the host `error` with code `full`.

- [ ] **Step 1: Write failing tests** in `tests/rooms.test.ts`. Use a helper `midGame()`: two players ready up, so the phase is `playing`.
  - `join mid-game asks instead of erroring`: `c` joins → `s.c.last('joinRequest')` is `{ state: 'asking', code, host: <a's name> }`, `s.a.room.pending` has length 1, and `c` is not in `players`.
  - `asking twice keeps one request`: `c` joins twice → `pending.length === 1`.
  - `host admits`: `a` sends `admit` with `pending[0].id` and `accept: true` → `c` is in `players` with `waiting: true`, and `pending` is empty.
  - `host declines`: `accept: false` → `s.c.last('joinRequest').state === 'declined'`, and `c` is not seated.
  - `non-host cannot admit`: `b` sends `admit` → `pending` is unchanged.
  - `cancelJoin withdraws`: `c` cancels → `pending` is empty.
  - `admitted latecomer sits out the current round`: after admitting `c`, `a` and `b` both complete valid fills (reuse the existing solve-fill helper in this file). The round ends, the winner's `lastPoints === 2` (scored for 2 players, not 3), and `c` received no `puzzle` message. When the next round starts, `c.waiting === false` and `c` receives a `puzzle`.
  - `requests survive host disconnect and follow the crown`: `c` asks, then `drop('a')` and advance fake timers by `HOST_GRACE_MS`. `b` is host and `s.b.room.pending.length === 1`. `b` admits successfully.
  - `requester reconnect restores asking state`: `c` asks, `drop('c')`, `conn('c')` → the newest `joinRequest` for the new socket is `asking`.
  - `back to lobby seats pending requesters`: finish all rounds to `final`, `c` asks, host sends `toLobby` → `c` is seated with `waiting: false`, and `pending` is empty.
  - `create without seats gives 12`: `create` with no `seats` → `room.seats === 12`.
- [ ] **Step 2: Run** `npx vitest run tests/rooms.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the protocol additions and the `Rooms` behaviour above.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Expected: PASS. Fix the client type errors from the new `PlayerView` and `RoomView` fields with minimal edits; the screens come in Task 7.
- [ ] **Step 5: Commit** `feat(rooms): host-admitted late arrivals who play from the next round`.

### Task 4: Pure client logic: presets and the name rule

**Files:**
- Create: `src/client/presets.ts`
- Create: `src/client/name.ts`
- Test: `tests/presets.test.ts`, `tests/name.test.ts`

**Interfaces:**
- Produces in `src/client/presets.ts`:
  - `type PresetKey = 'easy' | 'medium' | 'tricky'`.
  - `PRESETS: Record<PresetKey, { label: string; blurb: string; settings: Omit<RoomSettings, 'rounds'> }>`.
  - `presetOf(s: RoomSettings): PresetKey | null`.
  - `ROUND_CHOICES = [1, 3, 5] as const`, and the default rounds is `3`.
  - Starting values, which the builder may tune if playtesting shows they're off:
    - easy `{ n: 2, min: 3, max: 5, missing: 3, connected: true, rotate: true, flip: true }`, blurb "Quick and friendly. Great for kids."
    - medium `{ n: 3, min: 4, max: 6, missing: 4, connected: true, rotate: true, flip: true }` (the current default), blurb "A good puzzle for everyone."
    - tricky `{ n: 4, min: 4, max: 7, missing: 7, connected: false, rotate: true, flip: true }`, blurb "For puzzle lovers."
- Produces in `src/client/name.ts`:
  - `cleanName(raw: string): string`, which trims, collapses inner whitespace and cuts to 20 characters.
  - `needsName(stored: string | null): boolean`, which is true when `cleanName(stored ?? '')` is empty.

- [ ] **Step 1: Write failing tests:**
  - `tests/presets.test.ts`:
    - `presets are already sanitized`: for each key, `sanitizeSettings({ ...settings, rounds: 3 })` deep-equals the input with `rounds: 3`.
    - `every preset deals a playable round`: for each key and seeds 1..20, `makeRound({ ...settings, rounds: 3 }, mulberry32(seed))` doesn't throw, and the round has at least one hole and tray piece.
    - `presetOf round-trips`: `presetOf({ ...PRESETS.easy.settings, rounds: 5 }) === 'easy'`, and a customized setting gives `null`.
  - `tests/name.test.ts`:
    - `cleanName('  Grand   ma  ') === 'Grand ma'`.
    - `cleanName('x'.repeat(30)).length === 20`.
    - `needsName(null)`, `needsName('   ')` → true. `needsName('Bo')` → false.
- [ ] **Step 2: Run** `npx vitest run tests/presets.test.ts tests/name.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both modules. Check the `makeRound` signature and the `Round` fields in `src/core/game.ts` for the hole and tray assertions.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): difficulty presets and name rules`.

### Task 5: Creative sets move into the browser

**Files:**
- Create: `src/client/creative/set-store.ts`
- Modify: `src/client/creative/creative.ts:448-485` (persistence functions use the store)
- Test: `tests/set-store.test.ts`

**Interfaces:**
- Produces: `class SetStore { constructor(storage: Pick<Storage, 'getItem' | 'setItem'>, key = 'trihex.sets'); list(): SavedSet[]; get(id: string): SavedSet | undefined; upsert(s: Omit<SavedSet, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): SavedSet; remove(id: string): void; importAll(sets: SavedSet[]): number }`.
  - Reuse the `SavedSet` shape from `server/store.ts`: move the interface to `src/core/saved-set.ts` and import it from both places.
  - `list()` returns the newest `updatedAt` first.
  - `importAll` skips ids that are already present and returns the count added.
  - A corrupt JSON value reads as an empty list.
- One-time import: on localhost only, if the store is empty and `localStorage['trihex.setsImported']` is unset, fetch `/api/sets` (served in dev by Task 1), then `GET /api/sets/:id` for each set, call `importAll`, and set the flag. Ignore failures silently.

- [ ] **Step 1: Write failing tests** with a `Map`-backed fake storage:
  - `upsert assigns id and timestamps; second upsert updates in place`.
  - `list orders newest first`.
  - `remove deletes`.
  - `importAll skips existing ids and returns count`.
  - `corrupt storage reads as empty`: `setItem(key, '{oops')` → `list()` is `[]`.
- [ ] **Step 2: Run** `npx vitest run tests/set-store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `SetStore`, move `SavedSet`, rewire `creative.ts` save/load/remove/refresh to the store (they become synchronous), and add the localhost import.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Expected: PASS. Then run `npm run dev`, open `/#/creative`, carve and save a set, reload, and confirm it's still listed.
- [ ] **Step 5: Commit** `feat(creative): save piece sets in the browser`.

### Task 6: Name moment, home and table setup

**Files:**
- Create: `src/client/welcome.ts` (the name moment)
- Create: `src/client/play/setup.ts` (the two-step setup)
- Modify: `src/client/main.ts` (name gate before any route)
- Modify: `src/client/home.ts` (new layout)
- Modify: `src/client/play/play.ts` (the `create` screen renders `setup.ts`; no seats stepper)

**Interfaces:**
- Consumes: `needsName`, `cleanName` (Task 4); `PRESETS`, `ROUND_CHOICES`, `presetOf` (Task 4); `settingsForm` (existing); `create` without `seats` (Task 3).
- Produces:
  - `renderWelcome(app: HTMLElement, onDone: () => void): () => void`. It saves the name with `setName(cleanName(v))`. The "Let's go" button is disabled while `needsName(v)`, and Enter submits.
  - `renderSetup(container: HTMLElement, onCreate: (settings: RoomSettings) => void): () => void`.
- Behaviour:
  - `main.ts` `route()`: if `needsName(getName())`, render welcome, then call `route()` again on done. The hash is untouched, so a scanned `#/r/CODE` continues to that table.
  - Home on a phone: the logo, "Trihex", "Race to fill the hexagon with friends.", a primary **Start a table** (`#/play`), and a row with a code input and **Join**. A small "Creative studio (best on a computer) ›" link sits below. There's no name field on home.
  - Setup step 1, **How tricky?**: three large cards (Easy, Medium preselected, Tricky). Each card shows a small static board preview (an SVG hexagon of side `n` with `missing`-ish holes; reuse `svg.ts` helpers) plus its blurb. A quiet "Customize" link reveals `settingsForm` without rounds; editing it deselects the cards.
  - Setup step 2, **How many rounds?**: big 1 / 3 / 5 buttons, with **Create table** below.
  - A back arrow and a 2-dot progress indicator.

- [ ] **Step 1: Implement** the welcome, the gate, home and setup to the behaviour above.
- [ ] **Step 2: Verify in a phone viewport:** `npm run dev`. With Playwright at 390×844, clear localStorage and open `/#/r/ABCD` → the welcome shows. Enter "Grandma" → it lands on the join attempt for ABCD. Open `/` → home shows no name field. Tap Start a table → step 1 has Medium selected, then step 2, then Create table → the share screen (Task 7) or the lobby appears.
- [ ] **Step 3: Run** `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 4: Commit** `feat(client): first-visit name moment, new home and two-step table setup`.

### Task 7: Share screen, lobby, join requests and friendly errors

**Files:**
- Create: `src/client/play/share.ts`
- Create: `src/client/play/requests.ts` (host admit banner, requester screens)
- Modify: `src/client/play/play.ts` (new screens: `share`, `asking`, `declined`, `waiting`; friendly `gone` copy by error code; lobby restructure)

**Interfaces:**
- Consumes: `RoomView.pending`, `PlayerView.waiting`, `joinRequest`, `admit`, `cancelJoin`, `ErrorCode` (Tasks 2–3).
- Produces:
  - `renderShare(room: RoomView, url: string, onDone: () => void): HTMLElement`.
  - `shareLink(url: string, hostName: string): Promise<void>`. It uses `navigator.share({ title: 'Trihex', text: \`Join ${hostName}'s Trihex table\`, url })` when available, otherwise copies and toasts "Link copied". An `AbortError` from the share sheet is silently ignored.
  - `adminBanner(pending: RoomView['pending'], onAnswer: (id: string, accept: boolean) => void): HTMLElement | null`.
- Behaviour, with copy fixed by the spec:
  - **Share** shows right after the host creates the table, and again from the lobby's **Invite more** button. It has the title "{host}'s table · {CODE}", the line "Have everyone scan this with their phone's camera", a QR code filling most of the width, and players under it appearing live as they join (pop-in animation). Then **Send link instead** (`shareLink`) and **Everyone's here →** (to the lobby).
  - **Lobby:** the code pill, the players with ready states, a small "Change name" affordance, **Invite more**, the settings read-only and folded ("Puzzle: Medium · 3 rounds ›"; the host can open the full editor), and the sticky **I'm ready** CTA.
  - **Host admit banner:** shown on every host screen, including over the game screen, without blocking input. It reads "{name} wants to join", with **Admit** and **Not now**. When there are several requests, show them stacked.
  - **Asking:** "Asking {host} to let you in…", the person's name, and a **Cancel** button (`cancelJoin`).
  - **Declined:** "{host} isn't letting new players in right now", with **Ask again** (re-sends `join`) and **Start your own table**.
  - **Waiting** (`me.waiting` while `playing`): "You're in! You'll play from the next round", with live standings under it.
  - **Gone** by code:
    - `not_found`: "That table has ended", with **Start your own table** and **Home**.
    - `full`: "That table is full".
    - `busy` / `rate_limited`: "Trihex is busy. Try again in a minute", with **Try again**.

- [ ] **Step 1: Implement** the share screen, the lobby restructure, the banner, the requester screens and the friendly gone copy.
- [ ] **Step 2: Verify with two browser contexts** (Playwright, 390×844, separate storage):
  - The host creates a table and the share screen shows; the guest scans the URL and appears live on it.
  - Both ready up and the round starts. A third context opens the link and sees Asking; the host sees the banner during play. Not now → the guest sees Declined. Ask again, then Admit → the guest sees Waiting, then plays the next round.
  - Open `#/r/QQQQ` → "That table has ended".
- [ ] **Step 3: Grep check:** `grep -rniE "server|localhost|websocket|\\bLAN\\b|\\bIP\\b|port" src/client --include=*.ts` shows no hits in player-facing strings.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): QR-first share screen, admit banner and friendly table errors`.

### Task 8: First-round coach

**Files:**
- Create: `src/client/play/coach.ts`
- Modify: `src/client/play/game.ts` (mount the coach when a round starts; notify it on drag, rotate/flip and return)

**Interfaces:**
- Produces: `class Coach { constructor(root: HTMLElement, anchors: { tray: HTMLElement; board: Element; rotate: HTMLElement; flip: HTMLElement }); event(e: 'placed' | 'turned' | 'returned'): void; destroy(): void }`, plus `coachSeen(): boolean`. The coach is shown only when `!coachSeen()`, and it sets `localStorage['trihex.coachSeen'] = '1'` once all three hints have been satisfied or dismissed.
- Hints, in order. Each advances on its event or on tap-to-dismiss:
  1. "Drag a piece onto the gap" (anchored to the tray; advances on `placed`).
  2. "Rotate or flip the piece you're holding" (anchored to the buttons; advances on `turned`). It's skipped if the room settings disallow both rotate and flip.
  3. "Tap a placed piece to take it back" (anchored to the board; advances on `returned`).
- Hints use `pointer-events: none`, except for the small dismiss ×. They never block the board or pause the clock.

- [ ] **Step 1: Implement** the coach and wire the events in `game.ts`.
- [ ] **Step 2: Verify:** in a fresh context, the first round shows hint 1. Placing a piece shows hint 2, and so on. Reload mid-game: there's no coach once the hints are done. A second device context shows the coach again.
- [ ] **Step 3: Run** `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 4: Commit** `feat(client): one-time first-round coach`.

### Task 9: Visual polish and the review checkpoint

**Files:**
- Modify: `src/client/style.css`, `src/client/dom.ts` (an animated `logo` option), `src/client/play/play.ts` (results celebration)
- Create: `src/client/fx.ts` (`celebrate(root: HTMLElement): void`, a burst of coloured triangles; it does nothing under reduced motion)
- Create: `docs/screenshots/game-night/*.png`

**Interfaces:**
- Produces: `celebrate(root: HTMLElement): void`, called when a player finishes, on round results when you scored, and on final standings for the winner.

**Direction:**
- Keep the dark palette and the logo.
- A consistent type scale and spacing tokens as CSS variables.
- A 200–250 ms fade and slide between screens.
- Players pop in on join, the ready state pulses, and a placed piece snaps with a small scale bounce.
- Buttons are at least 52 px tall on phones, and the primary CTA always sits in the thumb zone.
- `@media (prefers-reduced-motion: reduce)` disables all transforms and transitions.

- [ ] **Step 1: Implement** the polish.
- [ ] **Step 2: Capture screenshots** at 390×844 into `docs/screenshots/game-night/`: `01-welcome`, `02-home`, `03-setup-difficulty`, `04-setup-rounds`, `05-share`, `06-lobby`, `07-asking`, `08-host-banner-in-game`, `09-waiting`, `10-coach`, `11-results`, `12-final`, `13-table-ended`.
- [ ] **Step 3: Run** `npm run typecheck && npm test && npm run build`. Expected: PASS, and the build writes `dist/`.
- [ ] **Step 4: Commit** `feat(client): game-night visual polish`.
- [ ] **Step 5: STOP. Show Tanner the 13 screenshots and wait for approval.** Fix what they ask for, then recapture. Task 10's deploy doesn't start until they approve.

### Task 10: Railway deploy

**Files:**
- Create: `railway.json`
- Modify: `README.md` (a new top section "Play it" with the public URL; move local hosting under "Run your own copy")

**Interfaces:**
- `railway.json`:
  ```json
  {
    "$schema": "https://railway.com/railway.schema.json",
    "build": { "builder": "RAILPACK", "buildCommand": "npm run build" },
    "deploy": { "startCommand": "npm start", "healthcheckPath": "/api/health", "restartPolicyType": "ON_FAILURE" }
  }
  ```

- [ ] **Step 1: Verify the production start locally:** `npm run build && PORT=8090 npm start`, then `curl -s localhost:8090/api/health` → `{"ok":true}`. `curl -s -o /dev/null -w '%{http_code}' localhost:8090/api/sets` → not a JSON 200. Then load `/` in the browser.
- [ ] **Step 2: Commit** `railway.json` and the README changes. Finish the branch (merge to `master` per superpowers:finishing-a-development-branch, with Tanner's choice of merge or PR).
- [ ] **Step 3: Create the service (use the `use-railway` skill):** `railway init` (project "trihex"), then add one service. Don't connect the GitHub repo. Generate the default domain.
- [ ] **Step 4: Deploy from a clean `master` checkout:** `railway up --detach`, then watch `railway logs` until the "Trihex running" line appears.
- [ ] **Step 5: Verify live:**
  - `curl -s https://<domain>/api/health` → `{"ok":true}`, and `/api/info` → not JSON.
  - Two phone contexts against the public URL: create, scan, join over `wss`, play one round, and the results show.
- [ ] **Step 6: Update the README** "Play it" section with the domain, then commit and push `master`.
