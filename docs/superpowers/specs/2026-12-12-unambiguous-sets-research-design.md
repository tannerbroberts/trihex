# Unambiguous piece sets — research design

## Intent

This is a research program, not a product feature. A piece set **scores** its piece count × its
number of unique hexagon solutions, where rotated or mirrored copies of a solution count once. One
rule decides which sets qualify: **no group of pieces may form a smaller structure that the piece set
can fill in more than one way.** Only the full hexagon may have more than one filling.

The trivial set scores 96 × 1 = 96 on the side-4 board: 96 single triangles. Every region then has
exactly one filling, so the set passes the rule. Tanner wants to find out:

1. Can any set beat the trivial score?
2. If one can, what do its pieces look like, and what does that say about tilings in general?
3. Can a search build up every rule-honouring set, from the fewest pieces upward, and *prove* where
   the score breaks down?

The why is curiosity and proof. Results should be true and checkable, so an honest "open" beats an
unverified claim. This is winnowing, not a moonshot. A partial proof is a good outcome: close what
can be closed, and name what stays open. At the same time, leave room for strange, hard-to-explain
combinations of ideas, because that is where beautiful breakthroughs tend to come from.

**What "proven" means.** The ideal is a rigorous mathematical proof. Search is a crutch: lean on it
as much as needed, and change it when needed. The aim is to turn what the computer finds into
general statements with written proofs. *(My call: rigorous written proofs. Machine-checked proofs
in a proof assistant are out of scope for now; revisit if a lemma deserves it.)*

## Definitions

- **Board** `H_N`: the hexagon with N triangles per edge (6N² cells, `makeBoard(N)`). Pieces may
  rotate and flip, which gives the 12 board symmetries (`SYMS`).
- **Piece**: an edge-connected polyiamond. A **piece set** M is a multiset of shapes, taken up to
  rotation, reflection and translation (`shapeKey`), with total area 6N².
- **Tiling of a region R by M**: a partition of R into placed copies of shapes from M, each shape
  used at most its multiplicity. Two tilings are the same iff they partition the cells the same way
  with the same shapes. Copies of the same shape are interchangeable. Tilings are compared in a fixed
  position, so a filling and its mirror image are two different tilings.
- **Raw solutions** `Sol(M)`: the tilings of `H_N` that use all of M. **Unique solutions** are the
  orbits of `Sol(M)` under the 12 symmetries (the existing `solutionKey` dedupe).
  **Score** = |M| × #unique solutions. A set with no solution is not a candidate.
- **Ambiguity witness**: a region R with two different tilings by sub-multisets of M. The two
  tilings may use different pieces. WLOG they share no placed piece (shared pieces can be removed
  from both). The witness **requires** the multiset `max(X, Y)`, taken per shape, where X and Y are
  the multisets the two tilings use.

The three rules, from strictest to loosest:

- **Rule A (anywhere):** M has no ambiguity witness anywhere in the plane, except regions congruent
  to `H_N`.
- **Rule B (on the board):** M has no ambiguity witness with R contained in `H_N` (at any position
  on the board), except R = `H_N`.
- **Rule C (within solutions):** for every pair of distinct raw solutions S1 ≠ S2 (symmetric images
  of one solution count as distinct), no proper non-empty region is a union of pieces in both and
  filled differently in each. Equivalent test: link a piece of S1 to a piece of S2 when they overlap.
  The pair is fine iff that graph is connected.

## Facts already established (lemma seeds)

- **A ⇒ B ⇒ C.** Every C-violation is a B-witness inside the board, and every B-witness is an
  A-witness. So best(A) ≤ best(B) ≤ best(C), and the trivial set passes all three.
- **Monotonicity:** A and B violations survive adding pieces (a witness for M is a witness for any
  superset). C has no such property, because adding pieces changes the solutions.
- **No shared placements (all rules):** two distinct raw solutions never share a placed piece in the
  same spot, because the complement would be a proper region filled two ways. Hence, for every cell
  c, |Sol(M)| ≤ the number of placements from M's shapes that cover c. The tightest cell is usually a
  corner. That gives **score ≤ |M| × min_c P_M(c)**, an upper bound computed without solving.
- Beating 96 with k pieces needs more than 96/k unique solutions. Few-piece sets fail on the
  corner bound. Many-piece sets are mostly single triangles and hit small witnesses quickly (for
  example, a diamond plus two single triangles fills a diamond two ways). So any winner lies in the
  middle.

## Goals

1. **Exact census** on `H_1` and `H_2`, and on `H_3` if it proves tractable. For every piece set
   that tiles the board, record its solutions, its score, and which of A/B/C it passes. This gives
   the proven maximum per rule and board size, plus every set at or near the maximum.
2. **Lemma library.** Machine-found and hand-stated lemmas, each with:
   - a statement;
   - which rules it applies to;
   - its evidence: a witness (two tilings), a bound, or an exhaustion log;
   - an independent re-check.

   The main kind is a **minimal forbidden multiset** under A, and under B per board size: no valid
   set contains it.
3. **Proof-driven ratchet search** over piece sets, in order of piece count k = 1, 2, …. For each k,
   either find the best valid set under each rule, or prove that none beats the incumbent. Branches
   are cut only by verified lemmas or bounds, and every cut is logged so that "no set with k pieces
   beats S" is a checkable claim. The claim covers every multiset that tiles the board; how
   candidates are generated (from partitions of the board or from abstract multisets) is the
   builder's choice. The breaking point, if found, is where every k beyond it is closed.
   - **Proof scope:** proofs are wanted under A and B. Any lemma that bears on C is recorded with
     it. C does not need a proof of optimality: under C the target is the best set found, backed by
     the census on small boards and the hunt on `H_4`.
   - **Expected outcome on `H_4`:** partial. Close the few-piece and many-piece ends, mostly with
     arguments that cover whole families (piece sizes, the corner bound) rather than listing sets.
     Report the middle range (roughly 15–40 pieces) as *open*, and narrow it as tools improve.
   - **Compute:** a laptop. No cluster runs and no early port to another language.
4. **Heuristic hunt on `H_4`**: local search over partitions of the side-4 board, aimed at beating
   96 (under C first, since it is cheapest), to find candidates early.
5. **Wild ideas track.** A deliberately exploratory scout for unusual sets. Examples:
   - very lopsided size mixes;
   - sets built to be symmetric;
   - sets combined from known unambiguous families;
   - genetic recombination of near-winners;
   - pieces chosen for odd local geometry.

   It runs alongside the hunt, keeps a log of what it tried and why, and promotes anything
   interesting to the census or the proof search. Nothing here needs to be explainable up front.
6. **Findings write-up**: a living document with results per board and rule, the lemma list,
   pictures of notable sets, and what transfers between rules and board sizes. Tanner asked
   specifically whether lemmas transfer across A, B and C.

## Non-goals

- No changes to the game, Creative UI or server.
- No general polyiamond enumeration beyond what the search needs.

## Anti-goals

- **Unsound proofs.** A cut that rests on a timed-out or budget-capped computation, or a "no witness
  found" that was really "gave up", must never count as proof. Every result is labelled *proven*,
  *found (not proven optimal)* or *open*. The existing `partitionable` treats budget exhaustion as
  feasible, which is safe for pruning but not for claiming infeasibility.
- **Counting errors.** The default `solve` (with `symmetryBreak`) returns neither every raw solution
  nor exactly one per orbit. Rule C and the bound need the full raw set: run with
  `symmetryBreak: false`, or expand through `symPerms` and dedupe.
- **Results that can't be reproduced.** Every number in the findings must come from a committed
  script with a fixed seed.

## Approaches considered

1. **Exact census on small boards** — *chosen.* Enumerate every partition of the board into pieces,
   group partitions by multiset, then solve and classify each set. Exact and rich in examples, but
   the count explodes beyond side 2 or 3.
2. **Proof-driven search with a lemma library** — *chosen.* Forbidden multisets and counting bounds
   prune a fewest-pieces-first search. It is the only route to proofs on `H_4`.
3. **Heuristic local search on `H_4`** — *chosen, as a side scout.* It can find a winner fast but
   proves nothing.

The census and the proof-driven search run together: the census's exact answers on small boards
validate the lemma machinery and its cuts before they are trusted on `H_4`. Tanner picked this
combination.

## Components (the how, as decided)

- **TypeScript on the existing `src/core`** (geometry, pieces, solver, `solutionKey`). New research
  code lives apart from the app (a `research/` directory or `scripts/research/`), with vitest tests
  for the rule checkers. If the search is too slow, port the hot loops to something faster.
- **Rule checkers**:
  - C, from the raw solution set via the overlap-graph test.
  - A and B via an **ambiguity finder**: a two-sided search that grows tilings X and Y. X starts
    with one canonical placement. The search then repeatedly takes the first cell covered by
    exactly one side and covers it on the other side without overlap, within multiplicities,
    until the two covers are equal and the tilings differ. For B, all placements stay inside `H_N`.
    A finished search with no witness is proof. A capped one is *open*.
- **Trust in exhaustive searches**: an exhaustive search ("no witness exists", "no k-piece set beats
  S") is trusted once the same code reproduces the exact census answers on `H_1` and `H_2`. No
  second solver engine is required. Hand-stated lemmas get a written proof plus a brute-force check
  on the small boards. Where a search result suggests a general statement, try to prove it on
  paper.
- **Witness verifier**: an independent check that the two tilings of a witness really are valid,
  different, and cover the same region. Every lemma passes through it.
- **Census enumerator** for `H_1` and `H_2`: canonical (symmetry-reduced) enumeration of
  partitions into connected pieces, grouped by multiset.
- **Ratchet search**: enumerates multisets with area 6N² by piece count. Cuts use the score bound,
  known forbidden multisets (A/B), and the requirement that the set tile the board. It logs the cut
  reason for every pruned branch.
- **Local search for `H_4`**: moves change pieces while keeping them connected (shift a boundary
  cell, merge, split). It evaluates with a time-capped solver plus the rule checks, and labels all
  output *found*.

## Left to the builder

- Data formats, the directory layout, and how the findings document is generated.
- Whether the census reaches `H_3`. Measure and report.
- Search ordering heuristics, caps and the parallelism strategy.
- Which faster language to use, if any, and when.
