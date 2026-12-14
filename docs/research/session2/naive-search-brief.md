# Session 2: the naive search, and why we want lemmas instead

Read first: `docs/research/handoff-bounded-witness.md` (the rules, the proved facts, the agenda).

## The rules, as settled by Tanner (2026-12-12)

1. Pieces are **one-sided polyiamonds**. A mirror image is a different piece. A rotated copy is the same piece, so a
   set never holds the same shape twice in two orientations. Each shape is used at most once.
2. Pieces **never flip**, in play or anywhere else. That is why mirror images can both be in a set.
3. **The witness rule is about solutions only (reading C).** What happens in the open plane doesn't count. Restated:
   > **A set is valid when no two of its solutions on H_4 differ by moving 3 or fewer pieces.** Formally, for distinct
   > raw solutions S ≠ S′, either |S \ S′| ≥ 4, or S and S′ share no placement (the whole-board exemption, which only
   > matters when k ≤ 3).
   A ≤3-piece swap that never fits inside a solution is harmless. One that fits inside a solution S gives a second
   solution S′ that differs from S only in those pieces, so the restatement is the same rule. Raw solutions in the same
   symmetry orbit are compared too.
   *Open detail, default chosen:* the moved pieces may cover a disconnected set of cells, with pieces trading between
   the parts. That still counts as a swap.
4. u counts raw solutions up to the board symmetries that map the set to itself: 6 rotations, or all 12 symmetries when the
   set is closed under mirroring.
5. **Objective: maximise k × u.** Board H_4 (96 cells, imbalance 0).

### What this changes

- L-diff4 is now **the definition** of validity, not a lemma. Validity belongs to the set's solution set: its solutions
  must form a code with minimum distance 4 (counting moved pieces).
- The plane forbidden pair and triple tables (reading A) are only a **sufficient** condition: a set that is valid in the plane is valid here.
  Valid sets are no longer just the independent sets of a fixed graph and hypergraph, and the board decides which swaps matter.
- **Any set with exactly one solution up to symmetry is valid**, as long as the raw solutions in that orbit are pairwise 4 or more pieces apart. That gives
  score ≥ k for every such set, so the many-pieces end (k up to 19) yields the baseline. Beating it needs u ≥ 2, which means
  solutions that differ in 4 or more pieces and have no ≤3-piece swap anywhere.
- Checking a set is cheap once its solutions are known. For each solution, lift out every 2 or 3 pieces and count the
  re-fillings of the hole: C(19,3) = 969 tiny exact covers. Or compare the solutions pairwise.

## The naive pipeline and its cost

Let S be the one-sided shapes of size 2..7: |S| = 1+1+4+6+19+43 = **74** (194 if size 8 is included). Pieces
of size 9+ are legal too, which matters for the few-big-pieces regime (small k, possibly large u).

**Phase 1: the forbidden tables (under reading A; now only a sufficient condition for validity).** For every pair (2,701 pairs; 18,721 with size 8) and every triple
(64,824 triples; ~1.2 M with size 8), decide whether the pieces tile some region two different ways
rotation-only. Naive method: enumerate every placement of B and C relative to A (about 10^5–10^6 connected
configurations a triple), and exact-cover-count each union region. That is about 10^10–10^11 region checks for
sizes ≤ 7 and 10^12+ with size 8: hours to days in TypeScript, and it is unbounded once larger pieces are allowed.
It also misses witnesses whose region is disconnected (pieces trading between components; see the handoff).

**Phase 2: the valid sets.** Enumerate subsets of S that are independent in the forbidden-pair graph and the
forbidden-triple hypergraph, with total area 96 and imbalance 0. The area bound gives k ≤ 19. Unpruned that is
Σ_k C(74,k) for k ≈ 14–19, about 10^16–10^17 subsets. How many survive the graph is unknown: anything from
thousands to billions.

**Phase 3: scoring.** For each surviving set, count every solution on H_4: an exact cover of 96 cells with k ≤ 19
pieces, each with up to 6 rotations × ~100 positions. That takes milliseconds to minutes per set, and we need the full count, not just the first solution.
Millions of sets × seconds each is out of reach, and phase 3 is where the real cost sits.

**Also unbounded:** the few-big-pieces regime (k = 4..8, pieces of size 12–24). The triple tables there are
huge, but a large u might come cheaply.

## What would cut it down

Every lemma that does one of these is worth more than a faster solver:
- shrinks a table without computing it: a family of pairs or triples proved forbidden (or proved compatible) by hand;
- makes phase 1 local, e.g. "a minimal witness is one of these shapes or sizes", so we search witnesses, not regions;
- caps k below 19, or u for a given k, so whole slices of phase 2 or 3 drop out;
- turns u into design rather than search: independent ≥4-piece flips, and how many of them can coexist on H_4;
- proves that some regime cannot beat a score we can already build.

## Rule revision 2 (Tanner, 2026-12-12, after the rotor sets)

- **Witness bound raised from 3 to 4.** A set is valid only if no two of its solutions differ by moving 4 or fewer pieces:
  minimum distance 5. When k ≤ 4, two solutions that share no placement are still exempt as whole-board re-tilings.
- **No symmetric sub-regions.** No solution may contain a region made of 2 or more pieces, other than the whole board, that has
  rotational symmetry. That rules out sub-hexagons, sub-triangles and "ninja star" regions. It kills the rotor construction behind 2457.
  - **Settled:** any non-trivial rotation counts, including 180°. One solution containing such a region invalidates the whole set,
    the same as the witness rule. *Default, not yet confirmed:* only edge-connected unions of pieces are checked.
  - **Consequence:** the 2457 and 126 sets are invalid. The best known valid score is **30** (k = 15, u = 2).
- **Re-check of the saved sets** (`scratchpad/recheck.mts`; every raw solution enumerated):

  | Set | Raw solutions | Min distance | Solutions with a 2-fold region | Solutions with a 3- or 6-fold region |
  |---|---|---|---|---|
  | 2457 rotor B | 1134 | **4: fails** | 984 of 1134 have a symmetric region (e.g. a 4-piece H_2); not split by fold | |
  | 126 (k = 14) | 54 | 6 | 12 of 54 (e.g. 7 pieces, 48 cells) | 0 |
  | 30 (k = 15) | 12 | 14 | 0 | 0 |
