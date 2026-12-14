# Trihex

A hexagon puzzle tiled with triangle pieces, plus a visual solver. Play it on your phones at the link below, or run your own copy (see "Run your own copy").

- **Creative mode (desktop):** draw or randomly carve a set of pieces, then watch an exhaustive solver search for every way to tile the hexagon, one step at a time.
- **Competitive mode (phones):** open a room, share it by QR code, and race your friends to fill the gaps in the board.

![Creative mode, solver mid-search](docs/screenshots/creative-solving.png)

## Play it

Open **https://trihex-production.up.railway.app** on your phone, tap **Start a table**, and have everyone scan the QR code.

<p>
  <img src="docs/screenshots/game-night/02-home.png" width="240" alt="Home screen with Start a table">
  <img src="docs/screenshots/game-night/05-share.png" width="240" alt="Share screen with the table's QR code">
  <img src="docs/screenshots/game-night/11-results.png" width="240" alt="Round results and scores">
</p>

More screenshots are in [`docs/screenshots/game-night/`](docs/screenshots/game-night/).

## Creative mode

The board is a hexagon with 1–4 triangles per edge, which is 6N² triangles. You can build a piece set two ways:

- **Draw:** click and drag to paint each piece.
- **Random carve:** pick a minimum and maximum piece size. The carver random-walks a piece of that size, cuts it out, and repeats until the board is used up.

The solver searches for complete tilings, not every placement that happens to fit. Identical pieces count as one shape with a number of copies, so swapping them never counts as a new solution. At each step it fills the empty triangle with the fewest ways to be covered, trying every rotation and flip (up to 12 orientations) of the unused pieces that fit there. A branch stops as soon as the board can no longer be filled:

- some empty triangle can't be covered by any remaining piece;
- a walled-off pocket is smaller than the smallest remaining piece;
- the small pockets (each too small for two pieces) can't each get their own matching piece;
- the remaining pockets, taken together, can't be filled exactly by the remaining piece sizes.

`npx tsx scripts/bench-solver.ts` times it on a dozen random sets.

You can step through the search one placement at a time, play it at an adjustable speed, or run it at full speed.

Found patterns are deduplicated across the board's 12 symmetries. A rotated or mirrored copy of a known solution counts as the same pattern, and its tag shows how many copies were found (×N). Piece sets and their solutions are saved to `data/sets.json`, so they are still there after a restart.

![Creative mode, search complete with the pattern gallery](docs/screenshots/creative-solutions.png)

## Competitive mode

<p>
  <img src="docs/screenshots/phone-lobby.png" width="260" alt="Lobby with QR code, seats and settings">
  <img src="docs/screenshots/phone-game.png" width="260" alt="A round in progress: board, opponents' progress and the piece tray">
  <img src="docs/screenshots/phone-results.png" width="260" alt="Round results and scores">
</p>

1. Someone creates a room. Everyone else joins by scanning the QR code or opening the link.
2. The host chooses:
   - hexagon size and smallest/largest piece size;
   - how many pieces are missing;
   - whether the gap must be one connected region;
   - whether pieces may rotate or flip;
   - the number of rounds.
3. A round starts when every player taps **I'm ready**. Each player gets the same board, already filled except for the missing pieces, and the missing pieces go into their tray.
4. Drag pieces onto the board, using **Rotate** and **Flip** as needed. Tap a placed piece to put it back in the tray. Any arrangement that fills the board counts, not only the original one.
5. When the first player finishes, everyone else has 60 seconds left. A round scores `players − rank + 1`, and anyone who doesn't finish scores 0.

If a phone reloads or loses its connection, it gets its seat and its placed pieces back. If the host is offline for 20 seconds, another connected player becomes host.

## A special set: 16 pieces, 16 solutions

A piece set with several solutions usually gets them cheaply: a few pieces swap places, or a symmetric block turns in place. This set has no such shortcuts. Its 16 distinct pieces tile the side-4 hexagon (96 triangles) in exactly **16 essentially different ways**. That count uses rotation only, with no flips. Every one of the 16 is a genuinely different puzzle answer.

![All 16 solutions of the 16-piece set](docs/research/img/k16-u16-solutions.svg)

### The restrictions

The set was found under these rules. Each one removes a kind of cheap multiplicity:

1. **Board:** the side-4 hexagon, 96 triangles.
2. **One-sided pieces, all different.** Each piece is an edge-connected polyiamond of at least 2 triangles. A rotated copy counts as the same shape, so no shape appears twice. A mirror image counts as a different shape, so a piece and its mirror may both be in the set.
3. **Pieces never flip.** They only rotate, both in play and when counting solutions.
4. **No small swaps (minimum distance 5).** Take any two solutions that share at least one placed piece. They must differ in 5 or more pieces. So no group of 4 or fewer pieces can be lifted out of a solution and put back a different way.
5. **No symmetric sub-regions.** No solution may contain an edge-connected union of 2 to 15 of its pieces whose outline has any rotational symmetry, 180° included. This rules out sub-hexagons, sub-triangles and "ninja star" regions, which could be turned in place to make a new solution.
6. **Counting.** Solutions are counted up to the board symmetries that map the set to itself. This set is not closed under mirroring, so that means the 6 rotations. It has 96 raw tilings in 16 orbits of 6.

It is the first, and so far the only, set with 16 pieces known to satisfy all six rules. Searches found no valid set with 17 pieces. The research scores a set as pieces × solutions, and on that measure it gets 256. That is below the record of 375, held by a 15-piece set with 25 solutions, but no other known set packs this many distinct pieces into a puzzle with this many genuinely different answers.

### The pieces

The sizes are 3, 4, 4, 4, 5, 5, 6, 6, 6, 7, 7, 7, 7, 7, 8 and 10 triangles. Here is one solution, one letter per piece:

```
...HHEEPPPPO...
..HHHEEFFFOOO..
.KHKHHEFFFLLLL.
KKKKDGGGGLLLNBB
KDDDDGGIJJNNNBB
.DMMIIIIJJNNNB.
..MMMCIIJJJAA..
...MMCCCJJJA...
```

### How it was verified and found

- **Verified** by two independent checkers that share no search code. Each enumerates every raw solution. They agree on 96 raw solutions, 16 orbits and a minimum distance of 6 (one better than the rule requires). They find zero symmetric sub-regions.
- **Found** by a local search. It started from the most rigid set known, which has 15 pieces, 2 solutions and a minimum distance of 14. It split one piece to reach 16 pieces, then reshaped piece boundaries until every violation was gone. The valid set appeared after 123 moves.

More:
- The full write-up: [`docs/research/session2/round3/k16-17.md`](docs/research/session2/round3/k16-17.md).
- The set as cell coordinates: [`k16-u16-256.json`](docs/research/session2/round3/scripts/k1617/sets/k16-u16-256.json).
- 3D-printable pieces, a tray and a printable sheet of the solutions: [`print/k16-u16/`](print/k16-u16/).

## Run your own copy

Requires Node 24+.

```bash
npm install
npm run dev        # dev server with hot reload
```

The server listens on `0.0.0.0:5173` and prints its addresses on the network. Open `http://<your-LAN-IP>:5173` on any device on the same network. Use `PORT=8080 npm run dev` to pick a different port.

For a production build:

```bash
npm run build
npm start          # serves dist/ from the same port
```

If phones can't connect, check that your firewall allows incoming connections to Node.

## Development

```bash
npm test               # vitest: geometry, pieces, carver, solver, game rules, rooms, websocket
npx tsc --noEmit -p .  # type-check
```

| Path | What it holds |
|---|---|
| `src/core/` | Pure logic with no dependencies, shared by client and server: triangle-lattice geometry, piece orientations, the carver, the solver, round/fill/score rules, and the wire protocol |
| `server/` | Express + `ws` in a single Node process. It handles rooms and rounds, stores piece sets in a JSON file, and runs Vite in middleware mode during development |
| `src/client/` | Vanilla TypeScript UI: home page, creative studio, phone play screens |
| `tests/` | Vitest suites |
| `docs/superpowers/` | The original design spec and implementation plan |
| `research/`, `docs/research/` | Research on unambiguous piece sets: exact census, proof-logged ratchet, heuristic hunt, and the write-up in [`docs/research/findings.md`](docs/research/findings.md) |

### Geometry

Each triangle is stored as three times its centroid, in a 60° lattice basis. Up-pointing triangles have coordinates x ≡ y ≡ 1 (mod 3), and down-pointing ones x ≡ y ≡ 2 (mod 3). Rotation is `(x, y) → (−y, x + y)` and reflection is `(x, y) → (y, x)`, so all 12 board symmetries are exact integer maps.
