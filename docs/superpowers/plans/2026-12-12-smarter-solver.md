# Smarter Solver Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the piece-order solver with most-constrained-cell branching over piece classes plus a joint pocket feasibility check, keeping the solver's public API.

**Architecture:** A new pure module `src/core/pockets.ts` holds the joint pocket check (testable on its own). `src/core/solver.ts` is rewritten to group pieces into classes, precompute per-cell cover lists, branch on the empty cell with the fewest live candidates, and call the pocket check after each placement. Events, stats and `solve()` signature are unchanged, so no client/server code changes.

**Tech Stack:** TypeScript, vitest, tsx.

**Spec:** `docs/superpowers/specs/2026-12-12-smarter-solver-design.md`

## Global Constraints

- `solve(board, pieces, opts)` signature, `SolverEvent`, `SolverStats`, `SolveOpts` unchanged; `nodes` counts placements.
- `piece` in events and the values in `assign` are indexes into `pieces`; for a class, use the lowest unused piece index of that class.
- Symmetry breaking (default on, `symmetryBreak: false` disables) keeps today's meaning: the first singleton class in largest-first order (ties by `shapeKey`) only uses orbit-canonical placements.
- Pocket partition search has a node budget; exceeding it means "feasible" (never wrongly prune).
- Work on branch `feat/smarter-solver` off `master`. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push.

## Review Focus

1. Sets with many identical pieces (e.g. all diamonds/triangles on N=1–2): solution count must equal brute force, no duplicates from copy permutations.
2. `symmetryBreak: false`: same count as the old solver with it off (12× style orbit duplicates still present).
3. Size-1 pieces (single triangles): the "smaller than 2× min" shape rule must not misfire when minSize is 1.
4. Piece totals ≠ board size: still yields the existing "pieces cover X of Y triangles" dead + done.
5. Generator abandoned mid-search (`return()` from the worker): no thrown errors, no shared state leaking between `solve()` calls.

Tests for 1, 3 and 4 live in Task 2; 2 in Task 2's regression test; 5 is covered by state being local to each `solve()` call.

---

### Task 1: Joint pocket check

**Files:**
- Create: `src/core/pockets.ts`
- Test: `tests/pockets.test.ts`

**Interfaces:**
- Produces:
  - `export function partitionable(pocketSizes: number[], pieceSizes: number[], budget?: number): boolean` — true if the piece sizes can be split into groups whose sums are exactly the pocket sizes (multisets; default budget 20000 search nodes; budget exhausted → true).
  - `export interface ClassLeft { key: string; size: number; left: number }`
  - `export function checkPockets(board: Board, pockets: number[][], classes: ClassLeft[], moves: MoveOpts): { reason: string; cells: number[] } | null` — pockets are given (the solver computes them); classes with `left === 0` are ignored.

Rules in `checkPockets`, in order, with these exact reasons:
1. min = smallest size among classes with `left > 0`. Pocket with size < min → `pocket of ${s} smaller than smallest piece (${min})`.
2. Each pocket with size < 2×min must be exactly one piece: find the class whose `key === shapeKey(cells → board.cells, moves)`; decrement a local copy of its `left`. No class / no copies left (counted across all pockets) → `pocket of ${s} matches no remaining shape`.
3. Remaining pockets' sizes vs. the remaining copies' sizes (after step 2's claims): `!partitionable(...)` → `pockets can't be filled by the remaining pieces together`, `cells` = all those pockets' cells concatenated.

- [ ] **Step 1: Write the failing tests** in `tests/pockets.test.ts`:
  - `partitionable([2,2,5],[2,3,4])` → false; `partitionable([5,3],[2,3,3])` → true; `partitionable([], [])` → true; `partitionable([6],[1,1,1,1,1,1])` → true; `partitionable([7,7],[3,4,2,5], 1)` → true (budget exhausted).
  - `checkPockets` on `makeBoard(2)`: helper `pair(b, c)` returns `[c, b.neighbors[c][0]]`. Two diamond pockets `pair(b,0)` and a disjoint `pair(b, x)` + one 5-cell pocket (any 5 other cells), classes `{diamond key,2,left:1}, {k3,3,1}, {k4,4,1}` → reason `pocket of 2 matches no remaining shape` (the user's example; per-pocket checks alone pass it). Same with diamond `left: 2` → null when sizes otherwise fit (classes diamond×2 + size-5 class×1).
  - A 1-cell pocket with min 2 → `pocket of 1 smaller than smallest piece (2)`.
  - Pockets sizes `[6]` with classes `{k2,2,1},{k3,3,1}` (sum 5, can't make 6) → reason `pockets can't be filled by the remaining pieces together`.
  - Size-1 pieces: one 1-cell pocket, classes `{single-triangle key,1,left:1}` → null.
- [ ] **Step 2: Run** `npx vitest run tests/pockets.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `src/core/pockets.ts`. `partitionable`: sort pieces descending, place each into a pocket with enough remaining room (skip pockets with equal remaining room already tried at this level), count nodes against budget; first check sums equal.
- [ ] **Step 4: Run** `npx vitest run tests/pockets.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(solver): joint pocket feasibility check`.

### Task 2: Most-constrained-cell solver

**Files:**
- Modify: `src/core/solver.ts` (rewrite body of `solve`; keep exports)
- Modify: `tests/carve-solve.test.ts`
- Modify: `README.md` (solver paragraph, lines 17–23)
- Create: `scripts/bench-solver.ts`

**Interfaces:**
- Consumes: `checkPockets`, `ClassLeft` from Task 1.
- Produces: same `solve` API.

Algorithm (spec §Design 1–5): classes = pieces grouped by `shapeKey` (`pieces` indexes, size, placements from `placements()` once per class, symmetry filter on the first singleton class in largest-first order); `cover[cell]` = list of `{cls, placement}`; at each node compute, for every empty cell, live candidates (class has copies left and all placement cells empty); pick min (ties lowest cell index); zero → `dead` with reason `triangle can't be covered by any remaining piece`, `cells: [cell]`; else for each candidate: place (piece = lowest unused index of class), `stats.nodes++`, yield `place`, compute pockets (flood fill of empty cells), `checkPockets` → `dead` or recurse, undo, yield `remove`. All cells full → `solution`.

- [ ] **Step 1: Write the failing tests** (add to `describe('solve')`):
  - `matches old solution counts`: for N=3, carve `{min:4,max:7}`, seeds 1–6, raw solution count equals `[872, 17, 2795, 738, 608, 1639]`. (Passes on the old solver too — regression guard.)
  - `prunes far harder than piece-order search`: same sets, `done.stats.nodes` < old nodes / 3, old = `[157826, 44384, 803899, 52904, 775588, 1148508]`.
  - `reports an uncoverable triangle`: across N=2 seeds 1–6 carve `{min:3,max:6}`, some `dead` reason equals `triangle can't be covered by any remaining piece`.
  - `identical pieces are not permuted`: N=1 board, 6 single-triangle pieces → exactly 1 raw solution with `symmetryBreak: false`; N=1 board, 3 diamond pieces (`cells` of a 2-triangle shape) → distinct `solutionKey` set equals `bruteKeys`, and raw count equals the number of distinct cell partitions (no copy permutations).
  - `wrong total still reports coverage`: pieces summing to N−1 → first event `dead` with reason `pieces cover 23 of 24 triangles`, then `done`.
  - `symmetryBreak:false matches the old count`: N=2 seed 3 carve `{min:3,max:6}` — record the old solver's raw count first (run it before the rewrite, paste the number into the test).
- [ ] **Step 2: Run** `npx vitest run tests/carve-solve.test.ts` — Expected: FAIL on `prunes far harder…` and `reports an uncoverable triangle` (and any of the new ones the old solver doesn't satisfy); existing tests PASS.
- [ ] **Step 3: Implement** the rewrite in `src/core/solver.ts`; update the doc comment.
- [ ] **Step 4: Run** `npx vitest run` — Expected: all PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5: Bench** — create `scripts/bench-solver.ts` (the 12 sets: N=3 4–7 seeds 1–6, N=3 3–5 seeds 1–4, N=4 5–8 seeds 1–2; 20 s cap each; print pieces, stats, seconds). Run `npx tsx scripts/bench-solver.ts`. Expected: the six N=3 3–5 and N=4 5–8 sets finish under 20 s.
- [ ] **Step 6: README** — replace the solver paragraph and bullets with: fills the triangle with the fewest ways to be covered first; identical pieces treated as one shape; a branch stops when a triangle can't be covered, a pocket is smaller than the smallest piece, small pockets can't each get a matching piece, or the pockets together can't be filled by the remaining sizes.
- [ ] **Step 7: Commit** `feat(solver): most-constrained-cell search over piece classes`.
