# Unambiguous Piece Sets Research Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A research toolkit that scores piece sets, checks them against Rules A, B and C, builds a lemma library, runs an exact census on small boards, runs a proof-logged ratchet search, and hunts heuristically for sets that beat 96 on the side-4 board. Findings are written up as it goes.

**Architecture:** New code lives in `research/`, separate from the app, and imports `src/core` for geometry, pieces, solver and `solutionKey`.

- `research/core/` holds pure, tested modules: the set model, evaluation, rule checkers, the witness verifier, the ambiguity finder, the shape catalog, bounds, lemmas, the census, the ratchet search and the hunt.
- `research/scripts/` holds runnable entry points. They write JSON to `research/out/`, which is committed so results can be reproduced.
- `docs/research/findings.md` is the living write-up.

**Tech Stack:** TypeScript 7, tsx, vitest 5, Node 24. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-12-unambiguous-sets-research-design.md`

## Global Constraints

- Moves are always rotate + flip: `const ALL = { rotate: true, flip: true }`. A shape and its mirror image are the same piece.
- Pieces are edge-connected polyiamonds. A set's total area must be 6N² to be a candidate.
- Tilings are compared in a fixed position. A filling and its mirror image are two tilings. Symmetric images of one solution are distinct raw solutions for Rule C.
- Score = |M| × #unique solutions, where unique means distinct `solutionKey` over raw solutions. A set with no solution is not a candidate.
- Every result is labelled `'proven' | 'found' | 'open'`. A capped or budget-limited computation never yields `'proven'`, nor a rule `'pass'`.
- Every number in the findings comes from a committed script with a fixed seed (`mulberry32`).
- No changes to `src/`, the game, Creative UI or server.
- Raw solutions come from `solve(board, pieces, { moves: ALL, symmetryBreak: false })`. The default symmetry break returns neither all raw solutions nor one per orbit.
- An exhaustive search is trusted once the same code reproduces the census on `H_1` and `H_2`. Hand lemmas get a written proof plus a brute-force check on small boards.
- Laptop compute only: scripts take `--cap-seconds` and report `'open'` past it.

## Review Focus

1. **Self-symmetric solutions:** a solution equal to its own rotation is one raw solution, never compared with itself. Pinned in Task 2 (single hexagon piece on `H_1`).
2. **The hexagon exception in Rule A:** a witness whose region is congruent to `H_N` is excluded. A non-hexagon region tiled two ways by the same pieces still counts. Pinned in Task 4 (three lozenges: none on `H_1`, found on `H_2`).
3. **Caps never prove:** a finder or solver that hits its cap reports `'open'`, never `'pass'`. Pinned in Tasks 4 and 2.
4. **Sets that don't tile, or have the wrong area:** evaluation returns `solutions: 0, candidate: false` rather than throwing. Pinned in Task 2.
5. **Chirality:** mirror pieces are one shape, everywhere (catalog counts, set keys, witness verifier). Pinned in Tasks 1, 3 and 5.

---

### Task 1: Set model and scoring

**Files:**
- Create: `research/core/sets.ts`
- Modify: `tsconfig.json` (add `"research"` to `include`)
- Test: `tests/research/sets.test.ts`

**Interfaces:**
- Consumes: `Cell`, `Board`, `makeBoard`, `cellKey` from `src/core/geometry.ts`; `Piece`, `shapeKey`, `orientations`, `normalize`, `solutionKey` from `src/core/pieces.ts`; `solve` from `src/core/solver.ts`.
- Produces:
  - `const ALL: MoveOpts`
  - `interface ShapeClass { key: string; cells: Cell[]; count: number }`. `cells` is the normalized orientation whose signature equals `key`.
  - `type ShapeSet = ShapeClass[]`, sorted by size descending, then by `key`.
  - `setFromShapes(shapes: Cell[][]): ShapeSet`
  - `setFromPieces(pieces: Piece[]): ShapeSet`
  - `setToPieces(set: ShapeSet): Piece[]`
  - `setKey(set: ShapeSet): string`
  - `pieceCount(set): number`
  - `area(set): number`
  - `contains(big: ShapeSet, small: ShapeSet): boolean` (per-key counts ≥)
  - `rawSolutions(board: Board, set: ShapeSet, nodeCap?: number): { solutions: Int16Array[]; capped: boolean }`
  - `scoreOf(board, solutions: Int16Array[], set): { raw: number; unique: number; score: number }`

- [ ] **Step 1: Write the failing tests.** Use `tri = [{x:1,y:1}]`, `lozenge = [{x:1,y:1},{x:2,y:2}]`, and the 6-cell hexagon (all of `makeBoard(1).cells`).
  - `scores 6 single triangles on H_1`: raw 1, unique 1, score 6.
  - `scores the single hexagon piece on H_1`: raw 1, unique 1, score 1.
  - `scores three lozenges on H_1`: raw 2, unique 1, score 3.
  - `scores 96 single triangles on H_4`: score 96.
  - `treats mirror shapes as one class`: `setFromShapes([L, mirror(L)])` has one class with count 2, using any chiral 4-cell piece L.
  - `contains`: `{tri×2, lozenge}` contains `{tri, lozenge}` but not `{tri×3}`.
  - `area mismatch`: `rawSolutions(makeBoard(1), {tri×5})` returns `solutions: []` and does not throw.

- [ ] **Step 2:** Run `npx vitest run tests/research/sets.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `research/core/sets.ts`.** `rawSolutions` drains `solve(..., { moves: ALL, symmetryBreak: false })`, stops after `nodeCap` `place` events with `capped: true`, and returns `[]` immediately when `area(set) !== board.cells.length`. `unique` = size of the `Set` of `solutionKey`s.

- [ ] **Step 4:** Run the same command. Expected: PASS. Also run `npx tsc --noEmit -p .`. Expected: no errors.

- [ ] **Step 5: Commit** `feat(research): piece-set model and scoring`.

### Task 2: Rule C checker and the evaluation record

**Files:**
- Create: `research/core/ruleC.ts`, `research/core/evaluate.ts`
- Test: `tests/research/ruleC.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `type Verdict = 'pass' | 'fail' | 'open'`
  - `ruleC(solutions: Int16Array[]): { verdict: 'pass' } | { verdict: 'fail'; a: number; b: number; region: number[] }`. `a` and `b` index into `solutions`; `region` is the cell indices of one proper common union filled differently.
  - `interface Evaluation { n: number; setKey: string; pieces: number; raw: number; unique: number; score: number; candidate: boolean; capped: boolean; rules: { A?: Verdict; B?: Verdict; C: Verdict } }`
  - `evaluate(board: Board, set: ShapeSet, opts?: { nodeCap?: number }): Evaluation`. Rules A and B are filled in by Task 4. `candidate` = `raw > 0 && !capped`. A capped evaluation gives `C: 'open'`.

- [ ] **Step 1: Write the failing tests.**
  - `three lozenges on H_1 pass C`: two raw tilings with a connected overlap graph.
  - `single hexagon piece passes C with score 1`: one solution, never compared with itself.
  - `fails C when a sub-hexagon can be flipped`: on `H_2`, the set is three lozenges plus 18 single triangles. Expect `verdict: 'fail'`, and `region` is a proper subset of the board.
  - `capped solve reports open`: `evaluate(makeBoard(2), {lozenge×12}, { nodeCap: 5 })` has `capped: true` and `rules.C === 'open'`.
  - `non-tiling set is not a candidate`: `{tri×5}` on `H_1` gives `candidate: false`, `score: 0`.

- [ ] **Step 2:** Run `npx vitest run tests/research/ruleC.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** For each pair a < b, map each cell to its piece label in a and in b. Union-find over the nodes `(a,label)` and `(b,label)`, with an edge per cell. More than one component means fail. Report the smallest component's cells as `region`. Pre-pass: hash every placement (sorted cell list) per solution; a placement shared by two solutions is an immediate fail.

- [ ] **Step 4:** Run the tests. Expected: PASS.

- [ ] **Step 5: Commit** `feat(research): rule C overlap-graph check and evaluation record`.

### Task 3: Witness model and independent verifier

**Files:**
- Create: `research/core/witness.ts`
- Test: `tests/research/witness.test.ts`

**Interfaces:**
- Consumes: Task 1; `vertices`, `cellKey`, `SYMS` from geometry.
- Produces:
  - `interface Witness { x: Cell[][]; y: Cell[][] }`, with placed pieces in absolute lattice coordinates.
  - `verifyWitness(w: Witness, set: ShapeSet, opts: { rule: 'A' | 'B'; n: number; board?: Board }): { ok: true } | { ok: false; reason: string }`
  - `requiredMultiset(w: Witness): ShapeSet`, the per-key max of the x and y counts.
  - `isHexagonRegion(cells: Cell[], n: number): boolean`, true iff the cells are a translate of `makeBoard(n).cells`. The hexagon is fully symmetric, so translation alone suffices.

- [ ] **Step 1: Write the failing tests.**
  - `accepts diamond vs two triangles`: x = [lozenge], y = [up, down] at the same cells.
  - It rejects each of the following with a distinct `reason`:
    - identical x and y;
    - covers that differ;
    - overlapping pieces within one side;
    - a side using more copies than `set` holds;
    - a piece that isn't a placed copy of any class;
    - for rule A with n = 1, a region equal to a translate of `H_1`;
    - for rule B, a region with a cell outside `board`.
  - `accepts a mirrored copy`: a piece placed as the mirror of a chiral class passes.

- [ ] **Step 2:** Run `npx vitest run tests/research/witness.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** Write the verifier from scratch. Don't import the finder (Task 4) or its helpers: its independence is the point. Match each piece by `shapeKey(cells, ALL)` against class keys.

- [ ] **Step 4:** Run the tests. Expected: PASS.

- [ ] **Step 5: Commit** `feat(research): ambiguity witness verifier`.

### Task 4: Ambiguity finder (Rules A and B)

**Files:**
- Create: `research/core/ambiguity.ts`
- Modify: `research/core/evaluate.ts` (fill `rules.A` and `rules.B` when `opts.rules` asks for them)
- Test: `tests/research/ambiguity.test.ts`

**Interfaces:**
- Consumes: Tasks 1 and 3.
- Produces:
  - `findWitness(set: ShapeSet, opts: { rule: 'A' | 'B'; n: number; board?: Board; nodeCap?: number }): { status: 'found'; witness: Witness; nodes: number } | { status: 'none'; nodes: number } | { status: 'capped'; nodes: number }`
  - `evaluate` gains `opts.rules?: ('A' | 'B')[]` and `opts.finderCap?: number`. The mapping is found → `'fail'`, none → `'pass'`, capped → `'open'`.

- [ ] **Step 1: Write the failing tests.**
  - `finds diamond ambiguity`: for `{lozenge, tri×2}` under rule A, `'found'`, and the witness passes `verifyWitness`.
  - `single triangles alone are unambiguous`: `{tri×96}` under A gives `'none'`.
  - `three lozenges: hexagon exception`: under A, `n: 1` gives `'none'` and `n: 2` gives `'found'`.
  - `rule B respects the board`: `{lozenge×3}` with `board: makeBoard(1)`, rule B, gives `'none'`.
  - `cap reports capped`: `nodeCap: 1` on `{lozenge×3}`, n 2, gives `'capped'`, and `evaluate` maps it to `'open'`.
  - `every found witness verifies`: for 30 seeded `carve(makeBoard(2), {min:2,max:4})` sets under rule A with `nodeCap: 200000`, every `'found'` witness passes `verifyWitness`.
  - `A ⇒ B ⇒ C on H_2`: for the same 30 sets, A pass ⇒ B pass, and B pass ⇒ C pass, skipping any `'open'`.

- [ ] **Step 2:** Run `npx vitest run tests/research/ambiguity.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the two-sided search.** The algorithm the signature doesn't determine:

```
Order cells by (y, x). The minimal witness region R has a lowest cell r.
Root: for every class c and orientation o, put o in X so its lowest cell sits on
  r = (1,1) for an up-cell r, or (2,2) for a down-cell r (try both parities).
  For rule B, instead anchor r on every board cell (the region must stay in
  the board).
Forbidden: any cell lower than r; for rule B, any cell off the board.
Loop: if X.cover == Y.cover (both non-empty): success unless the region is a
  hexagon (rule A: isHexagonRegion; rule B: equals the board); on rejection,
  continue the search.
  Else let f = the lowest cell covered by exactly one side; the other side S must
  cover f. For each class with copies left on S, each orientation, and each cell
  of that orientation landing on f: the placement must be disjoint from S, avoid
  forbidden cells, and not be identical to a placement on the other side
  (minimality). Recurse. Count nodes; at nodeCap return 'capped'.
```

  Each side's copies are bounded by `count` independently. `'none'` is returned only when the tree is exhausted.

- [ ] **Step 4:** Run the tests. Expected: PASS.

- [ ] **Step 5: Commit** `feat(research): two-sided ambiguity finder for rules A and B`.

### Task 5: Polyiamond catalog

**Files:**
- Create: `research/core/catalog.ts`
- Test: `tests/research/catalog.test.ts`

**Interfaces:**
- Produces: `polyiamonds(maxSize: number): Cell[][][]`. Entry `s` lists the free polyiamonds of size `s` (canonical cells, deduped by `shapeKey(…, ALL)`). Entry 0 is empty.

- [ ] **Step 1: Write the failing test.** `counts free polyiamonds`: sizes 1–9 give `[1, 1, 1, 3, 4, 12, 24, 66, 160]` (OEIS A000577).

- [ ] **Step 2:** Run `npx vitest run tests/research/catalog.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** Grow size s from size s−1 by adding each edge-neighbour cell (`neighborCells`), then dedupe by `shapeKey`.

- [ ] **Step 4:** Run the test. Expected: PASS.

- [ ] **Step 5: Commit** `feat(research): free polyiamond catalog`.

### Task 6: Exact census on small boards

**Files:**
- Create: `research/core/census.ts`, `research/scripts/census.ts`, `research/out/census-N1.json`, `research/out/census-N2.json`
- Test: `tests/research/census.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - `connectedPartitions(board: Board): Generator<Int16Array>` yields every partition of the board into edge-connected parts, each exactly once. A part's label is its lowest cell index.
  - `census(n: number, opts: { finderCap: number; nodeCap: number }): CensusResult`, where `CensusResult` is `{ n: number; partitions: number; sets: Evaluation[]; best: Record<'A'|'B'|'C', { score: number; setKeys: string[]; status: 'proven' | 'open' }> }`.
  - Script: `npx tsx research/scripts/census.ts --n 2 --cap-seconds 3600` writes `research/out/census-N<n>.json`.

- [ ] **Step 1: Write the failing tests.**
  - `partitions of H_1 match brute force`: count the connected set partitions of the 6 cells independently, by enumerating all 203 set partitions and filtering for connectivity. `connectedPartitions` must yield that count with no duplicates.
  - `census H_1`: the best score under every rule is 6, from the six-triangle set. Each `best.*.status` is `'proven'`. (6 is the expected value, from a hand check. If the census disagrees, stop and report: either the census is wrong or the expectation is, and that is a finding either way.)
  - `distinct multisets`: no two entries in `sets` share a `setKey`.

- [ ] **Step 2:** Run `npx vitest run tests/research/census.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Partitions: take the lowest unassigned cell as root, grow connected parts that contain it (cells above the root only) using a Redelmeier-style extension set, and recurse.
  - Group the partitions by `setKey(setFromPieces(...))`.
  - Run `evaluate` with `rules: ['A','B']` once per distinct set.
  - `status` is `'proven'` iff no set was capped or open for that rule.

- [ ] **Step 4:** Run the tests. Expected: PASS. Then run the script for n = 1 and n = 2. Record the partition count and runtime in the JSON. If `H_2` exceeds the cap, the JSON says `'open'`, and this is reported in the findings rather than treated as an error.

- [ ] **Step 5: Commit** `feat(research): exact census on small boards` (include the out files).

### Task 7: Bounds and the lemma library

**Files:**
- Create: `research/core/bounds.ts`, `research/core/lemmas.ts`, `research/scripts/mine-lemmas.ts`, `research/out/lemmas.json`
- Test: `tests/research/lemmas.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 3, 4, 5 and 6.
- Produces:
  - `cellCoverBound(board: Board, set: ShapeSet): { bound: number; cell: number }`: the minimum over cells of the placements of the set's classes covering that cell. It caps raw solutions only for C-valid sets.
  - `scoreUpperBound(board, set): number` = `pieceCount(set) * cellCoverBound(...).bound`.
  - `interface Lemma { id: string; statement: string; rules: ('A'|'B'|'C')[]; kind: 'forbidden' | 'bound' | 'hand'; n?: number; requires?: ShapeSet; witness?: Witness; proof?: string; checks: string[] }`
  - `loadLemmas(path?: string): Lemma[]`
  - `forbiddenBy(set: ShapeSet, lemmas: Lemma[], rule: 'A' | 'B', n: number): Lemma | null`. A rule-A lemma applies to both rules. A rule-B lemma applies only at its own `n`.
  - Script: `npx tsx research/scripts/mine-lemmas.ts --max-area 12 --max-pieces 4`. For every multiset from the catalog within those limits, smallest first, it runs `findWitness` (A, then B for n = 2, 3, 4). It keeps only minimal forbidden multisets, skipping any that contain an already-kept lemma's `requires`. Every kept witness must pass `verifyWitness`, or the script aborts.

- [ ] **Step 1: Write the failing tests.**
  - `bound holds on C-valid sets`: for 40 seeded carves on `H_2` and `H_3` (`{min:3,max:6}`) that pass C uncapped, `raw ≤ cellCoverBound.bound`.
  - `forbiddenBy detects containment`: a mined-style lemma requiring `{lozenge, tri×2}` flags `{lozenge, tri×5, …}` under both A and B, and doesn't flag `{tri×96}`.
  - `hand lemmas present`: `loadLemmas()` contains these ids, each with a non-empty `proof` and at least one entry in `checks`:
    - `L-chain` (A ⇒ B ⇒ C);
    - `L-mono` (A and B are monotone under supersets);
    - `L-noshare` (distinct raw solutions share no placement in C-valid sets);
    - `L-cover` (the cell-cover bound).

- [ ] **Step 2:** Run `npx vitest run tests/research/lemmas.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** the modules. Write the four hand lemmas into `research/out/lemmas.json` with full written proofs, then run the mining script to append the mined lemmas.

- [ ] **Step 4:** Run the tests. Expected: PASS. Then check `research/out/lemmas.json` against the `H_1` and `H_2` census: no census set passing A contains a rule-A lemma's `requires`. Add this check as test `lemmas agree with census`.

- [ ] **Step 5: Commit** `feat(research): cell-cover bound and lemma library`.

### Task 8: Proof-logged ratchet search

**Files:**
- Create: `research/core/ratchet.ts`, `research/scripts/ratchet.ts`, `research/out/ratchet-N<n>-<rule>.json`
- Test: `tests/research/ratchet.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 4, 5 and 7.
- Produces:
  - `ratchet(n: number, rule: 'A' | 'B' | 'C', opts: { k: number; maxPieceSize: number; nodeCap: number; finderCap: number; deadline?: number }): RatchetResult`
  - `RatchetResult` = `{ n; rule; k; maxPieceSize; status: 'proven' | 'open'; best: Evaluation | null; cuts: { prefix: string; reason: string; lemma?: string }[]; openLeaves: string[] }`
  - `status: 'proven'` means every k-piece multiset with pieces ≤ `maxPieceSize` and area 6N² was either evaluated uncapped or cut by a logged lemma or bound. Under rule C, only bound and tiling cuts are allowed, never forbidden-multiset cuts.
  - Script: `npx tsx research/scripts/ratchet.ts --n 3 --rule A --k-from 1 --k-to 54 --max-piece 8 --cap-seconds 600`. It walks k upward and writes one JSON per board and rule.

- [ ] **Step 1: Write the failing tests.**
  - `ratchet reproduces census on H_1 and H_2`: for every rule and every k, with `maxPieceSize` 6 on `H_1` and 8 on `H_2`, the ratchet's best score per k equals the census's best among sets with k pieces whose largest piece is ≤ `maxPieceSize`. `status` is `'proven'` wherever the census is.
  - `cuts are justified`: every cut with a `lemma` names an id in `loadLemmas()` that applies to the rule, and no rule-C cut cites a forbidden lemma.

- [ ] **Step 2:** Run `npx vitest run tests/research/ratchet.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Enumerate multisets as non-increasing sequences of catalog indices (size, then index). Prune partial multisets by area and, for rules A and B, by `forbiddenBy` (monotone, so it's safe on prefixes).
  - At a leaf:
    - cut if `scoreUpperBound` is at most the incumbent;
    - otherwise evaluate;
    - log capped leaves into `openLeaves`, which makes the status `'open'`.

- [ ] **Step 4:** Run the tests. Expected: PASS. Then run the script for n = 3 (A, B, C) and for n = 4, rule A, from k = 1 upward with `--max-piece 10`, as far as the cap allows. Commit the out files.

- [ ] **Step 5: Commit** `feat(research): proof-logged ratchet search`.

### Task 9: Heuristic hunt and wild-ideas track on H_4

**Files:**
- Create: `research/core/hunt.ts`, `research/core/wild.ts`, `research/scripts/hunt.ts`, `research/out/hunt-<seed>.json`, `research/out/wild-log.jsonl`
- Test: `tests/research/hunt.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2 and 4; `carve` and `mulberry32`.
- Produces:
  - `neighbours(board: Board, owner: Int16Array, rng: Rng): Int16Array`: one random move that keeps every part connected. The moves are: shift a boundary cell to an adjacent part; merge two adjacent parts; split a part into two connected parts.
  - `hunt(n: number, opts: { seed: number; steps: number; nodeCap: number; rule: 'C' }): { best: Evaluation; elites: Evaluation[] }`, simulated annealing on `score` among C-passing, uncapped evaluations. A capped evaluation is never accepted as an improvement.
  - `wildStrategies: { name: string; why: string; generate(board: Board, rng: Rng): Int16Array }[]`, with at least these entries:
    - `symmetric-d3` (partitions invariant under 120° rotation);
    - `symmetric-mirror`;
    - `lopsided` (one large piece plus many small ones);
    - `recombine` (crossover of two hunt elites along a random line);
    - `odd-geometry` (pieces with holes or spirals: polyiamonds whose convex hull area is at least twice their own area).
  - Every wild candidate is evaluated and appended to `wild-log.jsonl` as `{ strategy, why, seed, evaluation }`. Any result with score > 96 gets `rules: ['A','B']` checked too, and is flagged `promote: true`.
  - Script: `npx tsx research/scripts/hunt.ts --n 4 --seed 1 --steps 20000 --cap-seconds 1800 [--wild]`.

- [ ] **Step 1: Write the failing tests.**
  - `moves keep parts connected and cover the board`: 500 seeded moves on `H_3` leave every part connected and every cell owned.
  - `hunt never accepts capped`: for a hunt on `H_2` with `nodeCap: 1`, `best.capped` is false (it falls back to the starting set).
  - `wild strategies produce full partitions`: each strategy's output owns every cell of `H_4`, with connected parts.

- [ ] **Step 2:** Run `npx vitest run tests/research/hunt.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** both modules.

- [ ] **Step 4:** Run the tests. Expected: PASS. Then run the hunt for seeds 1–4 (with and without `--wild`) and commit the out files.

- [ ] **Step 5: Commit** `feat(research): heuristic hunt and wild-ideas track`.

### Task 10: Findings write-up

**Files:**
- Create: `research/scripts/render.ts`, `docs/research/findings.md`, `docs/research/img/*.svg`
- Modify: `README.md` (one line under Development pointing at `docs/research/findings.md`)

**Interfaces:**
- Consumes: every `research/out/*.json` file, plus `trianglePoints` and `pieceColor` (`pieceColor` is pure; import it from `src/client/svg.ts`).
- Produces: `npx tsx research/scripts/render.ts` writes an SVG per notable set (the best per board and rule, the top 5 hunt elites, every `promote: true` wild candidate) and regenerates the tables between `<!-- generated:start -->` and `<!-- generated:end -->` in `findings.md`.

- [ ] **Step 1:** Write `findings.md` with these sections:
  - **Question:** the three questions from the spec.
  - **Definitions:** copied from the spec.
  - **Lemmas:** each hand lemma's statement and written proof, then a table of mined lemmas.
  - **Results:** generated; per board and rule, the best score, its status, and pictures.
  - **What the pieces look like:** observations on winners and elites, covering size mix, chirality, symmetry and how often each shape appears.
  - **Transfer:** which lemmas carried across A, B and C and across board sizes.
  - **Open:** the k ranges still open and the next ideas.

- [ ] **Step 2:** Run `npx tsx research/scripts/render.ts`. Expected: SVGs exist for every referenced set, and the generated block is filled.

- [ ] **Step 3:** Run `npm test` and `npx tsc --noEmit -p .`. Expected: all pass, with no type errors.

- [ ] **Step 4: Commit** `docs(research): findings write-up`.
