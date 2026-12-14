# Trihex game night — design

## Intent

Trihex should work for a family game night with no setup and no technical knowledge. One person
opens a web address on their phone, sets up a table in a few taps, and holds up a QR code.
Everyone else scans it and plays on their own phone. No step may leave someone unsure what to do
next.

The original plan was "an AI agent clones the repo and runs a local server". That plan was
dropped because it asks families to climb developer hills: installing Node, firewall prompts,
keeping a PC awake, and Wi-Fi client isolation. Instead, Trihex is hosted publicly on Railway.

## Goals

- **Public hosting on Railway**, on the user's account (the CLI is logged in), deployed from this
  repo. One service and one instance. It uses Railway's default `*.up.railway.app` domain for
  now.
- **Phones only.** There is no big-screen or TV view.
- **A guided table setup** for the person creating the table: a short, step-by-step flow with
  no wall of settings.
- **Sharing by QR code is the default**, and it is the next thing the host sees once setup is
  done. A **share link** option (the phone's share sheet, with copy-link as the fallback) covers
  people who aren't in the room.
- **A name moment on first visit**: the very first time someone reaches the site (on any page,
  including from a QR code), they're asked for their name before anything else. After that the
  device remembers it.
- **A friction-free join flow**: scan, and you're at the table.
- **Late arrivals**: someone who joins after the game has started can ask to join, and the host
  admits them.
- **Beautiful visuals**: polished, cohesive and a little celebratory. It should feel like a
  game, not a settings form.
- **A first-round coach**: one-time, non-blocking hints for drag, rotate, flip and tap-to-return
  on a player's first round on that device.

## Non-goals

- Accounts, or rooms that survive a server restart or deploy. A deploy drops live tables, so
  deploy outside game night.
- A shared big-screen view.
- A custom domain. It can be added later without code changes.
- Running more than one server instance. Rooms live in memory.
- The "run it yourself with an AI agent" path. The README keeps its developer section, and
  nothing more is built for it now.

## Anti-goals (a failure even if it technically works)

- Any player-facing screen whose next action is unclear without reading paragraphs.
- Any developer vocabulary a player can see: server, port, localhost, websocket, LAN, IP.
- A host having to understand every setting before they can start.
- Anyone on the internet stumbling into, or griefing, a family's table.

## Constraints and current state

- `server/index.ts` is one Express + `ws` process. It honours `PORT` and serves `dist/` when
  `NODE_ENV=production`. `npm start` runs it with `tsx`. Node 24+.
- The client (`src/client/play/play.ts`) already uses `wss` on https. The QR code already falls
  back to `location.origin` when the page isn't on localhost, so the share URL needs no change.
- `/api/info` exposes home-network addresses for local hosting. This leaks host details on a
  public server, so production must not serve it.
- The creative studio saves sets through `/api/sets` into a shared `data/sets.json`. In public,
  every visitor would see and delete everyone's sets.
- Rooms use 4-letter codes from a 24-letter alphabet (about 330k codes), with no rate limiting.
- A round starts automatically once every player at the table is ready. A join after the game has
  started is refused with "Game already in progress".
- The current create screen is one long form: seats, then eight puzzle settings. The lobby
  stacks name, QR, seats and settings in one scroll.

## Approaches considered

1. **Hosted on Railway (chosen).** Zero install for families, and it works on cellular. Costs a
   few dollars a month, and Tanner keeps it running.
2. **A static site with the host's browser acting as the server (WebRTC).** Free and nothing to
   maintain, but it means rewriting the networking, and peer-to-peer connections fail on some
   networks with an error nobody can act on.
3. **A downloadable desktop app.** Still hits the firewall, OS "unknown publisher" warnings, Apple
   signing costs and a sleeping PC.

## Decisions

### Hosting (Railway)

- One Railway service from this GitHub repo: build with `npm ci && npm run build`, start with
  `npm start`, Node 24.
- `GET /api/health` returns 200 and is used as the Railway healthcheck.
- Express trusts the proxy (`app.set('trust proxy', 1)`) so per-IP limits see real client
  addresses.
- `/api/info` and `/api/sets*` are not served in production.

### Abuse protection (rooms)

- Per-IP rate limits on room create and on join attempts, and a per-IP cap on concurrent
  websocket connections.
- A global cap on live rooms. Over the cap, creating a table shows a friendly "Trihex is busy,
  try again in a minute".
- A failed join says plainly that the table doesn't exist and offers to retry or start your own.
- 4-letter codes stay, and they're the only key to a table: Tanner decided a guessed code is low
  risk, especially with the host admitting latecomers. There's no secret in the link.

### Creative studio sets

- Saved sets move to the browser's `localStorage`. The server store and `data/sets.json` routes
  go away.
- The studio stays reachable from the home page, below the game-night actions.

### Flow: first visit (name moment)

```
        [ hex logo, gently animated ]
          Welcome to Trihex!
       What should we call you?
   [ Ann                            ]
   [            Let's go            ]
```

- It appears on the first visit to any route, until the device has a name, and then the person
  continues where they were heading (home, or the table they scanned into).
- The name can still be changed later from the lobby.

### Flow: home (phone)

```
        [ hex logo, gently animated ]
                 Trihex
   Race to fill the hexagon with friends.

   [        Start a table         ]   ← primary
   [   Join with a code  ABCD  →  ]

        Creative studio (desktop) ›
```

### Flow: table setup (host)

Two short steps (the name is already known from the first visit), one decision each, with a back arrow and a progress indicator:

1. **How tricky?** Three large cards, each with a small board preview:
   **Easy · Medium · Tricky**. Medium is the default. Each preset maps to the existing
   `RoomSettings` fields; the builder tunes the values so Easy is quick for a child and Tricky
   challenges an adult. A quiet "Customize" link opens the existing full settings form for
   anyone who wants it.
2. **How many rounds?** 1 / 3 / 5 as big buttons, default 3. "Create table".

The seat count is no longer asked: the table holds up to 12, and the host can still remove
people.

### Flow: share (host, right after setup)

```
          Ann's table · LANH
   Have everyone scan this with their
        phone's camera
      ┌─────────────────────┐
      │                     │
      │      [QR CODE]      │
      │                     │
      └─────────────────────┘
     Bo ✓   Cy ✓   (joining live)

   [  Send link instead  ]     ← share sheet; copies if unavailable
   [  Everyone's here →  ]     ← to lobby
```

- The QR code fills most of the screen, and players appear under it live as they join.
- The lobby has an "Invite more" button that reopens this screen.

### Flow: join (guest)

- Scanning opens `…/#/r/CODE`. Before the game starts, it goes straight to the lobby (after the
  name moment, on a first visit). There's no extra confirm screen.
- The lobby shows the players, a ready state, and the settings read-only, folded away by
  default. "I'm ready" is the one obvious action.

### Late arrivals (host admits)

- **Before the first round** anyone with the code joins freely, as today.
- **Once the game has started**, a join becomes a request. The newcomer sees "Asking Ann to let you
  in…" with their name and a cancel button. Each host phone shows a non-blocking banner, even
  mid-round: "Grandma wants to join · **Admit** · Not now".
- **Admitted**: they're seated and see "You're in! You'll play from the next round", watching
  the scores until it starts. Their score starts at 0. *(Builder's call: they don't join the round
  in progress, because its board and timing were already dealt.)*
- **Not now**: they see "Ann isn't letting new players in right now", with buttons for "Ask again"
  and "Start your own table".
- Requests wait until the host answers or the newcomer cancels. If the host role passes to
  someone else, so do the pending requests.
- Auto-start on all-ready is unchanged. An admitted latecomer counts toward "everyone ready" for
  the next round.

### Visuals

- Keep the current dark palette and the triangle-hexagon logo as the base. Raise the polish:
  consistent spacing and type scale, screen-to-screen transitions, players popping in as they
  join, a satisfying snap and a ready pulse, and a celebratory finish (confetti or a burst of
  triangles) on round results and the final standings.
- Respect `prefers-reduced-motion`.

### First-round coach

- Shown once per device: short, dismissable hints anchored to the tray and the board ("Drag a
  piece onto the gap", "Rotate / Flip", "Tap a placed piece to take it back"). They never pause
  the clock or block input. A flag in `localStorage` marks it seen.

## Left to the builder

- The exact preset values for Easy, Medium and Tricky, and the rate-limit and room-cap numbers.
- The visual details within the direction above. Screenshots of each phone screen go to Tanner
  for review before shipping.
- The admitted-latecomer screen between rounds, and how "Back to lobby" after the final standings
  treats them.
- Whether a localhost visitor gets a one-time import of an existing `data/sets.json` into the
  browser.
- The Railway config mechanism (`railway.json` vs dashboard settings) and how the Node version
  is pinned.
- Test coverage: rate limits and caps on the server, the production route gating, and the flow
  screens in the client.
