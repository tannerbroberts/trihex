# Trihex — design

## Intent
A LAN-hosted hexagon tiling puzzle. Creative mode (PC) lets the owner build piece sets and watch an
exhaustive solver discover every distinct solution. Competitive mode (phones) lets friends race to fill
a partly-solved board.

## Goals
- Hex board of edge 1–4 triangles (6N² unit triangles).
- Pieces: edge-connected triangle sets. Made by manual painting, by bounded random-walk carving, or both
  (paint some, carve the rest).
- Solver: fixed piece order, all allowed orientations (≤12) × translations, visual step-by-step at a
  variable rate (1/s → max), pause/stop. Contradiction pruning after every placement: each empty
  region must be fillable by the sizes of the remaining pieces (subset sum, min size), and a region
  whose size equals a piece size must match the shape of a remaining piece.
- Solutions are deduped under the board's 12 symmetries (D6), using a partition key so identical
  pieces swapped don't count as new.
- Piece sets and solutions persist to `data/sets.json` (atomic write).
- Rooms: create, QR code to the LAN URL, ± seats, host settings (size, piece size bounds,
  missing piece count K, connected gap on/off, rotate allowed, flip allowed, rounds), all-ready start.
- Round: the server carves a board (so it is solvable) and removes K pieces (as an edge-adjacent
  cluster when connected gap is on). Players drag pieces from the tray onto the board and they snap
  into place. The server accepts any valid fill. Points go by finishing order, with a 60 s cutoff
  after the first finisher. Players can rejoin via a token in localStorage.

## Non-goals
Accounts, internet hosting, persistence of rooms, creative mode on phones.

## Approach
A single Node process (Express + ws), with Vite in middleware mode for dev and static dist for prod.
Vanilla TS + SVG on the client, and a shared TS core for geometry, generation, solving and keys.

Approaches considered:
- Vanilla TS + SVG (chosen): light, and the board is SVG anyway.
- React/Preact UI: rejected, because it adds weight without helping much.
- Separate Vite dev server proxying to an API server: rejected, because one process is simpler to host.

## Builder's calls
- Geometry uses triangle centroid ×3 integer coordinates on a 60° lattice.
- Carving: a random walk that restarts from any piece cell with free neighbours. A remnant smaller than
  the minimum is merged into an adjacent piece.
- Exhaustive solving runs in a Web Worker for "max" speed. The visual stepping runs on the main thread.
