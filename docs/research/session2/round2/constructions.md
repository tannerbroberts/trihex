# Round 2: constructions that beat 30

Rules: Rule revision 2 from `naive-search-brief.md`. In short:
- Board H_4 (96 cells), with one-sided pieces of size ≥ 2, all distinct.
- **R-dist:** two solutions that share a placement differ in ≥ 5 placements.
- **R-sym:** no edge-connected union of 2..k−1 pieces in any solution is rotationally symmetric.
- **Score** is k·u.

The record before this round was **30** (k = 15, u = 2).

Labels: **PROVED** (complete argument), **SEARCH** (computation, scope stated), **CONJECTURE**.

A set that has been checked by full enumeration with the reference checker is labelled **PROVED (certificate)**. The certificate is an exhaustive computation, quoted in full.

Scripts are in `round2/scripts/construct/`. Run every one from the repo root with `npx tsx`.

## Headline

| Score | k | u | raw | min distance | Status | File |
|---|---|---|---|---|---|---|
| **375** | 15 | 25 | 150 | 7 | **PROVED (certificate)** valid | `sets/k15-u25-375.json` |
| 350 | 14 | 25 | 150 | 5 | PROVED (certificate) valid | `sets/k14-u25-350.json` |
| 322 | 14 | 23 | 138 | 5 | PROVED (certificate) valid | `sets/k14-u23-322.json` |
| 98 | 14 | 7 | 42 | 11 | PROVED (certificate) valid (round-1 set, re-checked) | `sets/k14-u7-98.json` |
| 30 | 15 | 2 | 12 | 14 | PROVED (certificate) valid (old record, regression) | `sets/k15-u2-30.json` |

**The best certified score is 375, which is 12.5× the old record.**
- The best set was found by hill-climbing under the new rules, starting from the 30 set.
- Every row was re-verified by full enumeration with `certify.mts`. Its outputs are quoted below.
- The 375 set is k = 15, so it is in the window the bounds agent allows (6 ≤ k ≤ 19, `lemmas-bounds.md`).

What the puzzle feels like:
- In the 375 set, any two solutions that share a placement differ in **at least 7 pieces**.
- 7,797 of the 11,175 solution pairs share no placement at all.
- So the 25 essentially different solutions are genuinely different puzzles, not small local swaps. That matches the design goal.

---

## The certifier

`certify.mts <set.json>` is `recheck.mts` changed to read one piece file. It uses the reference semantics, independent of the fast evaluator used in search:

1. It enumerates **every** raw solution with the repo solver (`src/core/solver.ts`), with no cap and no symmetry breaking.
2. It counts all pairs at distance ≤ 4. Pairs with d = k are placement-disjoint and are exempt automatically for k ≥ 5.
3. It computes u by canonicalising each solution under the board symmetries that preserve the set: the 6 rotations, plus 6 reflections if the set is mirror-closed.
4. For every solution, it searches every edge-connected union of 2..k−1 pieces for rotational symmetry (60°/120°/180°), using `orientations()` from `src/core/pieces.ts`.
5. It prints `VERDICT: VALID` only if both counts are 0.

Regression: the old 30 set gives VALID. The invalid 126 set gives INVALID, with 12/54 solutions containing a symmetric 7-piece union, which matches the brief.

## Certified sets

Each set is stored as one solution, in 3×centroid coordinates: an up cell has x ≡ y ≡ 1 and a down cell has x ≡ y ≡ 2 (mod 3).
- In the ASCII grid, one character is one triangle cell.
- The row is ⌊y/3⌋ (top row = largest y) and the column is (2x+y)/3.

### Score 375 (k = 15, u = 25) — PROVED (certificate)

```
...OOOOLLLBB...
..OOFFLLLNNBB..
.EOFFFFLLNNNNA.
EEEEEFGGJJJNJAA
HHHHHGGGIIJJJJA
.HHHKDDGIIIICC.
..KKKDDMICCCC..
...KKDDMMMMM...
```

| Piece | Size | Cells (x, y) as placed in the solution above |
|---|---|---|
| A | 4 | (7,4) (8,2) (10,1) (11,-1) |
| B | 4 | (-1,11) (1,10) (2,8) (4,7) |
| C | 6 | (11,-4) (10,-5) (8,-7) (11,-7) (7,-8) (10,-8) |
| D | 6 | (-1,-4) (1,-5) (2,-7) (1,-8) (2,-10) (4,-11) |
| E | 6 | (-11,4) (-10,2) (-7,2) (-11,1) (-8,1) (-5,1) |
| F | 7 | (-7,8) (-8,7) (-7,5) (-4,5) (-8,4) (-5,4) (-4,2) |
| G | 6 | (-1,2) (-2,1) (-1,-1) (-2,-2) (1,-2) (2,-4) |
| H | 8 | (-10,-1) (-7,-1) (-4,-1) (-8,-2) (-5,-2) (-7,-4) (-4,-4) (-5,-5) |
| I | 7 | (2,-1) (4,-2) (5,-4) (8,-4) (4,-5) (7,-5) (5,-7) |
| J | 8 | (2,2) (1,1) (4,1) (7,1) (5,-1) (8,-1) (7,-2) (10,-2) |
| K | 6 | (-2,-5) (-4,-7) (-1,-7) (-2,-8) (-1,-10) (1,-11) |
| L | 8 | (-4,11) (-5,10) (-2,10) (-4,8) (-5,7) (-2,7) (-1,5) (-2,4) |
| M | 6 | (4,-8) (5,-10) (8,-10) (11,-10) (7,-11) (10,-11) |
| N | 7 | (-1,8) (1,7) (2,5) (5,5) (1,4) (4,4) (5,2) |
| O | 7 | (-10,11) (-7,11) (-11,10) (-8,10) (-10,8) (-11,7) (-10,5) |

Verification output (`npx tsx docs/research/session2/round2/scripts/construct/certify.mts docs/research/session2/round2/scripts/construct/sets/k15-u25-375.json`):

```
file k15-u25-375.json
  k 15, sizes 4 4 6 6 6 6 6 6 7 7 7 7 8 8 8, mirror-closed false
  raw 150 (complete enumeration), u 25 (orbits under 6 symmetries), score k*u = 375
  min distance 7, pairs at distance <= 4: 0, histogram {"7":12,"8":6,"9":24,"10":96,"11":120,"12":174,"13":618,"14":2328,"15":7797}
  solutions with a rotationally symmetric connected union of 2..k-1 pieces: 0/150
  VERDICT: VALID  (79.7 s)
```

Structure (SEARCH, `analyze.mts`):
- The set is not mirror-closed, so u = raw/6 exactly (B3 in `lemmas-bounds.md`).
- Only 18 of 11,175 solution pairs are within distance 8. The closest pairs are two moved regions of 7 pieces each, with 44 and 41 cells; neither region is symmetric.
- **The solutions are not a product of flips.** They are 25 largely unrelated tilings of the same piece set.

### Score 350 (k = 14, u = 25) — PROVED (certificate)

```
...JJJJJJIII...
..LLLLNJJIDII..
.EELLLNNDDDDDH.
EEGLFNNNNKKKHHH
EEGGFFFCNNKKHHH
.GGGFFCCCNMKMM.
..GAFACBCMMMM..
...AAAABBBBM...
```

| Piece | Size | Cells (x, y) as placed in the solution above |
|---|---|---|
| A | 6 | (-2,-8) (1,-8) (-1,-10) (2,-10) (1,-11) (4,-11) |
| B | 5 | (4,-8) (5,-10) (8,-10) (7,-11) (10,-11) |
| C | 6 | (1,-2) (2,-4) (1,-5) (4,-5) (2,-7) (5,-7) |
| D | 6 | (1,7) (-1,5) (2,5) (5,5) (1,4) (4,4) |
| E | 6 | (-10,5) (-11,4) (-10,2) (-11,1) (-10,-1) (-8,-2) |
| F | 7 | (-5,1) (-4,-1) (-1,-1) (-2,-2) (-1,-4) (-2,-5) (-1,-7) |
| G | 7 | (-8,1) (-7,-1) (-5,-2) (-7,-4) (-4,-4) (-5,-5) (-4,-7) |
| H | 7 | (7,4) (8,2) (7,1) (10,1) (8,-1) (11,-1) (10,-2) |
| I | 6 | (-1,11) (-2,10) (1,10) (-1,8) (2,8) (4,7) |
| J | 8 | (-10,11) (-7,11) (-4,11) (-11,10) (-8,10) (-5,10) (-4,8) (-2,7) |
| K | 6 | (2,2) (5,2) (4,1) (5,-1) (7,-2) (8,-4) |
| L | 8 | (-10,8) (-7,8) (-11,7) (-8,7) (-7,5) (-8,4) (-5,4) (-7,2) |
| M | 8 | (11,-4) (7,-5) (10,-5) (8,-7) (11,-7) (7,-8) (10,-8) (11,-10) |
| N | 10 | (-5,7) (-4,5) (-2,4) (-4,2) (-1,2) (-2,1) (1,1) (2,-1) (4,-2) (5,-4) |

Verification output (`certify.mts .../sets/k14-u25-350.json`):

```
file k14-u25-350.json
  k 14, sizes 5 6 6 6 6 6 6 7 7 7 8 8 8 10, mirror-closed false
  raw 150 (complete enumeration), u 25 (orbits under 6 symmetries), score k*u = 350
  min distance 5, pairs at distance <= 4: 0, histogram {"5":6,"6":6,"7":6,"8":36,"9":6,"10":90,"11":162,"12":726,"13":2130,"14":8007}
  solutions with a rotationally symmetric connected union of 2..k-1 pieces: 0/150
  VERDICT: VALID  (48.6 s)
```

### Score 322 (k = 14, u = 23) — PROVED (certificate)

```
...GGGGDDDDD...
..GGLGAAADBBM..
.ILLLAAABBBEMM.
IILLLLFEEEEEMMM
IIIJFFFFKKKNMNN
.JJJHHHFFKKNNN.
..JJHHHCCKKNN..
...JJHCCCCNN...
```

| Piece | Size | Cells (x, y) as placed in the solution above |
|---|---|---|
| A | 6 | (-4,8) (-5,7) (-2,7) (-4,5) (-5,4) (-2,4) |
| B | 5 | (2,8) (1,7) (-1,5) (2,5) (1,4) |
| C | 6 | (5,-7) (4,-8) (5,-10) (8,-10) (4,-11) (7,-11) |
| D | 6 | (-4,11) (-1,11) (-5,10) (-2,10) (1,10) (-1,8) |
| E | 6 | (4,4) (-1,2) (2,2) (5,2) (1,1) (4,1) |
| F | 7 | (-2,1) (-4,-1) (-1,-1) (-2,-2) (1,-2) (2,-4) (4,-5) |
| G | 7 | (-10,11) (-7,11) (-11,10) (-8,10) (-10,8) (-7,8) (-11,7) |
| H | 7 | (-1,-4) (-2,-5) (1,-5) (-1,-7) (2,-7) (1,-8) (2,-10) |
| I | 6 | (-11,4) (-10,2) (-11,1) (-10,-1) (-7,-1) (-8,-2) |
| J | 8 | (-5,-2) (-7,-4) (-4,-4) (-5,-5) (-4,-7) (-2,-8) (-1,-10) (1,-11) |
| K | 7 | (2,-1) (5,-1) (4,-2) (5,-4) (7,-5) (8,-7) (7,-8) |
| L | 8 | (-8,7) (-10,5) (-7,5) (-8,4) (-7,2) (-4,2) (-8,1) (-5,1) |
| M | 7 | (4,7) (5,5) (7,4) (8,2) (7,1) (10,1) (8,-1) |
| N | 10 | (11,-1) (7,-2) (10,-2) (8,-4) (11,-4) (10,-5) (11,-7) (10,-8) (11,-10) (10,-11) |

Verification output (`certify.mts .../sets/k14-u23-322.json`):

```
file k14-u23-322.json
  k 14, sizes 5 6 6 6 6 6 7 7 7 7 7 8 8 10, mirror-closed false
  raw 138 (complete enumeration), u 23 (orbits under 6 symmetries), score k*u = 322
  min distance 5, pairs at distance <= 4: 0, histogram {"5":6,"6":6,"9":24,"10":78,"11":120,"12":534,"13":1452,"14":7233}
  solutions with a rotationally symmetric connected union of 2..k-1 pieces: 0/138
  VERDICT: VALID  (44.6 s)
```

### Score 98 (k = 14, u = 7) — PROVED (certificate) (round-1 set, still valid)

This is the round-1 set `lemmas-k-bound.md` §5 ("98"). It is still valid under revision 2.

```
...GNNNNNBBB...
..GGNNNJJJBBB..
.GGGGJJJJMMMMM.
CCCAAAAJDDDDMMK
CCCEEEAFFFDDMKK
.IIIEEFFHFKKKK.
..IIELHHHHHHK..
...IILLLLLLL...
```

| Piece | Size | Cells (x, y) as placed in the solution above |
|---|---|---|
| A | 5 | (-7,2) (-4,2) (-5,1) (-2,1) (-1,-1) |
| B | 6 | (-1,11) (-2,10) (1,10) (2,8) (1,7) (4,7) |
| C | 6 | (-10,2) (-11,1) (-8,1) (-10,-1) (-7,-1) (-8,-2) |
| D | 6 | (2,2) (5,2) (1,1) (4,1) (5,-1) (7,-2) |
| E | 6 | (-4,-1) (-5,-2) (-2,-2) (-1,-4) (-2,-5) (-1,-7) |
| F | 6 | (2,-1) (1,-2) (4,-2) (2,-4) (5,-4) (1,-5) |
| G | 7 | (-11,10) (-10,8) (-11,7) (-10,5) (-7,5) (-11,4) (-8,4) |
| H | 7 | (4,-5) (2,-7) (5,-7) (8,-7) (4,-8) (7,-8) (10,-8) |
| I | 7 | (-7,-4) (-4,-4) (-5,-5) (-4,-7) (-2,-8) (-1,-10) (1,-11) |
| J | 8 | (-4,8) (-1,8) (-2,7) (-4,5) (-1,5) (-5,4) (-2,4) (-1,2) |
| K | 8 | (10,1) (11,-1) (10,-2) (8,-4) (11,-4) (7,-5) (10,-5) (11,-7) |
| L | 8 | (1,-8) (2,-10) (5,-10) (8,-10) (11,-10) (4,-11) (7,-11) (10,-11) |
| M | 8 | (2,5) (5,5) (1,4) (4,4) (7,4) (8,2) (7,1) (8,-1) |
| N | 8 | (-10,11) (-7,11) (-4,11) (-8,10) (-5,10) (-7,8) (-8,7) (-5,7) |

Verification output (`certify.mts .../sets/k14-u7-98.json`):

```
file k14-u7-98.json
  k 14, sizes 5 6 6 6 6 6 7 7 7 8 8 8 8 8, mirror-closed false
  raw 42 (complete enumeration), u 7 (orbits under 6 symmetries), score k*u = 98
  min distance 11, pairs at distance <= 4: 0, histogram {"11":12,"12":72,"13":168,"14":609}
  solutions with a rotationally symmetric connected union of 2..k-1 pieces: 0/42
  VERDICT: VALID  (15.5 s)
```

### Score 30 (old record) — regression

Verification output (`certify.mts .../sets/k15-u2-30.json`):

```
file k15-u2-30.json
  k 15, sizes 5 5 5 6 6 6 6 7 7 7 7 7 7 7 8, mirror-closed false
  raw 12 (complete enumeration), u 2 (orbits under 6 symmetries), score k*u = 30
  min distance 14, pairs at distance <= 4: 0, histogram {"14":12,"15":54}
  solutions with a rotationally symmetric connected union of 2..k-1 pieces: 0/12
  VERDICT: VALID  (9.8 s)
```

---

## Lemmas

### C1. For k ≥ 5, R-dist is the same as 4-rigidity (PROVED)

**Statement.** A set with k ≥ 5 satisfies R-dist iff, for every solution S and every subset P ⊆ S with 2 ≤ |P| ≤ 4, the hole H(P) (the cells of P) has exactly one tiling by the shapes of P.

**Proof.**
- Every solution uses all k shapes once.
- Suppose S, S′ share a placement and differ in d placements, with 2 ≤ d ≤ 4. Let P be the d moved pieces of S. The fixed pieces cover the same cells in both solutions, so S′ restricted to those d shapes is a second tiling of H(P).
- Conversely, a second tiling of H(P) gives a solution S′ that differs from S in at least 1 and at most |P| ≤ 4 placements.
  - The distance is not 1: one shape re-tiling its own cells is the same placement.
  - S′ shares the k − |P| ≥ 1 fixed placements with S, so the exemption does not apply.
- For k ≥ 5, placement-disjoint pairs have d = k ≥ 5 anyway.

**Use.**
- It is enough to check each orbit representative, because the property is invariant under board symmetries.
- If a piece of P has exactly one placement inside H(P), the case reduces to P minus that piece, which has already been checked.

`lib.ts:rigid4` implements this. Its verdict matches the certifier's full pairwise check on every certified set here.

### C2. R-sym adds new constraints only for unions of ≥ 5 pieces (PROVED)

**Statement.** Let k ≥ 5, and let U be an edge-connected union of 2 ≤ m ≤ 4 pieces of a solution S, invariant under a rotation ρ. Then either S violates R-dist, or every piece of U is individually ρ-invariant.

**Proof.**
- ρ maps the tiling of U to a tiling of U by the same one-sided shapes, since rotations preserve one-sided shapes.
- If the two tilings differ, the image gives a solution S′ that shares the outside placements with S and differs from S in between 2 and m ≤ 4 pieces. That violates R-dist.
- Otherwise ρ permutes the placements of U. Since the shapes are distinct, ρ fixes each placement.

**Consequence.**
- A checker that already enforces R-dist needs R-sym only for unions of ≥ 5 pieces, or for "nested" unions where every piece is symmetric about one common centre.
- Nested unions of ≤ 4 pieces need a ring piece around a centre piece. Observation (SEARCH, not part of the proof): the certifier found none in any certified set.
- This is why the fast evaluator first runs the cheap 4-rigidity test and then the connected-union BFS.

### C3. Flip products (PROVED)

**Definition.** A **flip** in a solution S is a set F of pieces of S whose cells H(F) have a second tiling T by the same shapes that differs from S|F in every piece (|F| ≥ 5).

**Statement.** Take pairwise cell-disjoint flips F_1..F_r in S, where flip F_i has t_i ≥ 2 tilings that are pairwise at distance |F_i| ≥ 5. Then:
1. The ∏t_i choices give ∏t_i solutions, pairwise at distance ≥ 5.
2. Suppose the set is **not mirror-closed**, and some piece q outside all the F_i has a placement that no non-trivial rotation of the board fixes. Then these solutions lie in ∏t_i distinct orbits, so u ≥ ∏t_i.
3. r ≤ ⌊(k−1)/5⌋ in case 2, so r ≤ 3 for k ≤ 19.

**Proof.**
1. Two different choices differ on some F_i. There, all |F_i| ≥ 5 pieces move.
2. The set is not mirror-closed, so only rotations preserve it. Suppose a rotation g maps choice A to choice B.
   - g preserves one-sided shapes, so it maps q's placement in A to the unique placement of q's shape in B.
   - That is q's placement again, since q is outside every flip.
   - So g fixes q's placement, hence g = id and A = B.
   - Mirror-closed sets are not covered: there a reflection can send q to the placement of mirror(q), which the hypothesis does not constrain.

**Consequence.**
- **PROVED.** Suppose a not-mirror-closed set's solutions are exactly the orbits of one product of **two-state** flips (t_i = 2). Then u = 2^r ≤ 8, so the score is ≤ 19 · 8 = 152, using k ≤ 19 from round 1.
- **No such cap with multi-state flips.** Flips with t_i ≥ 3 exist but are rare (94 of 4,405 in the catalogue, and none among big pieces). The pure-flip route then gives u = ∏t_i. That is unbounded by this argument alone, but small in practice: one flip with 4 tilings is the most found.
- The search did not use flips at all. The 375 set's 25 orbits are mostly unrelated tilings, with no small moved regions.

### C4. The smallest legal flip has area 17 (PROVED lower bound + certificate)

**Lower bound.**
- A flip has ≥ 5 distinct one-sided pieces of size ≥ 2.
- There is 1 one-sided diamond (size 2), 1 triamond (size 3) and 4 one-sided tetriamonds.
- So the area is ≥ 2 + 3 + 4 + 4 + 4 = 17.

**Certificate.** A legal flip of area 17 with sizes 2, 3, 4, 4, 4:
- The region is not symmetric.
- It has exactly two tilings, at distance 5.
- No sub-union is symmetric in either tiling.

Board coordinates:

```
tiling 1:  .AAAB..     tiling 2:  .CCCC..
           CCCCBBB                AAAEEEE
           ..EEEED                ..DDBBB
           ......D                ......B
tiling 1: (-10,5)(-7,5)(-8,4) | (-5,4)(-4,2)(-1,2)(-2,1) | (-10,2)(-7,2)(-8,1)(-5,1) | (1,-2)(2,-4) | (-4,-1)(-1,-1)(-5,-2)(-2,-2)
tiling 2: (-10,2)(-7,2)(-8,1) | (-1,-1)(-2,-2)(1,-2)(2,-4) | (-10,5)(-7,5)(-8,4)(-5,4) | (-4,-1)(-5,-2) | (-4,2)(-1,2)(-5,1)(-2,1)
```

The letters label pieces within each picture; they are not matched across the two pictures.

---

## Flip catalogue (SEARCH)

**Miner.** `flips.mts` works as follows:
1. Grow a random connected region R in H_4 and cut it into m = 5 random connected parts.
2. Enumerate up to 50 tilings of R by those 5 shapes.
3. Keep R as a **legal flip** if all of these hold:
   - R has ≥ 2 tilings;
   - every pair of tilings is at distance 5 (all pieces move);
   - no tiling contains a rotationally symmetric connected sub-union, R itself included.

The RNG is mulberry32.

| Run | Piece sizes | Area | Tries | Regions with ≥ 2 tilings | Legal flips |
|---|---|---|---|---|---|
| `flips-small` (300 s) | ≥ 2 | 17–22 | 4,335,125 | 254,198 | 4,424 records, 4,405 distinct |
| `flips-big` (400 s) | ≥ 5 | 25–40 | 4,901,515 | 12,159 | 112 distinct |

Small flips, by area: 17: 30, 18: 195, 19: 425, 20: 914, 21: 1143, 22: 1698.

Small flips, by number of tilings: 2: 4311, 3: 91, 4: 3.

Big flips, by area: 26: 3, 27: 4, 28: 4, 29: 7, 30: 2, 31: 6, 32: 10, 33: 10, 34: 18, 35: 5, 36: 12, 37: 8, 38: 9, 39: 7, 40: 7. All have exactly 2 tilings.

Observations (SEARCH):
- **Small flips are plentiful.** About 1.7% of re-tileable small regions are legal. The rest fail the distance test (a 2–4-piece sub-swap) or the symmetry test; the miner did not record which.
- **Big flips are rare.**
  - Only 0.9% of re-tileable regions with pieces of size ≥ 5 are legal.
  - The smallest found has area 26, with sizes 5, 5, 5, 5, 6.
  - Large pieces almost always admit a local 2–4-piece re-tiling.
- **Flips with 3 or more tilings are rare** (94 of 4,405), so a single flip contributes ×2 almost always.

Saved data:
- `round2/scripts/construct/flips/flips-area17-18.jsonl` holds every area-17/18 flip found: 226 records, 225 distinct up to rotation and translation.
- `flips/flips-small.jsonl` holds the full small run (4,424 records).
- `flips/flips-big.jsonl` holds all 112 big flips.
- Each record carries the region, the 5 shapes and every tiling as board cell indices.

How many fit in H_4 beside a frame (PROVED, simple):
- r disjoint flips use ≥ 17r cells and ≥ 5r pieces.
- With k ≤ 19 and at least one frame piece, r ≤ 3.
- With realistic piece sizes (mean 96/k ≈ 6.4 at k = 15), a 5-piece flip uses about 32 cells. So 2 flips plus a 5-piece frame is the practical maximum.

---

## What was tried

### 1. Flip design: place r catalogued flips, cut a random frame — FAILED (SEARCH)

**Method.** `design.mts`:
1. Place r = 2 catalogued flips with a random rotation and lattice translation, cell-disjoint.
2. Grow a random 5–9-piece Voronoi frame on the rest.
3. Evaluate with the fast evaluator.

**Results.** First version: 99 sets built, 0 valid. Second version: 1,201 sets built in 90 s, 0 valid.

Failure causes in the second version:

| Failure | Sets |
|---|---|
| distance ≤ 2 swap | 692 |
| distance ≤ 3 | 298 |
| distance ≤ 4 | 174 |
| symmetric 2-fold union | 33 |
| solver cap | 4 |

**Reason.** A random frame almost always creates its own small re-tilings, and a re-tiling across the frame/flip boundary is just as likely. The flips themselves are rigid; their surroundings are not.

**Lesson.** Rigidity is a global property. Gluing rigid parts does not give a rigid whole. With two-state flips, C3 also caps a pure flip product at 152.

### 2. Hill-climbing under the new rules — WORKED (SEARCH; the results PROVED by certificate)

**Method.** `hill.mts`.

*State:* a piece set, kept as one solution of H_4.

*Moves:*
- move 1–2 boundary cells from one piece to an adjacent piece;
- split a piece (p = 0.08);
- merge two adjacent pieces (p = 0.04).

A move is rejected if it breaks connectivity, repeats a shape, or creates a piece of size < 2.

*Objective:*
- k·u when valid (fast evaluator: exact cover with an orbit-representative anchor, then C1 4-rigidity, then the connected-union symmetry BFS);
- −(number of violating orbit reps) in repair mode;
- −10⁹ when the solve exceeds 3·10⁷ nodes.

*Acceptance:* f′ ≥ f, optionally with annealing.

The fast evaluator agreed with the reference checker on every set checked with both: 30, 126, 98, 322, 350 and 375.

**Improvement history** (best valid f, then the time in seconds when it was reached):

| Chain | Start | Trajectory |
|---|---|---|
| h-s126-3 | 126 set (invalid, repair) | 112@5, 224@7, 280@12, **322**@27 |
| h-s98-2 | 98 | 154@0, 182@29, 196@199, **266**@201 |
| h-s98-1 | 98 | 154@0, 182@13, **238**@14 |
| h-s56-4 | 56 | 70@12, 98@14, 112@33, 196@39, **210**@39 |
| g-a, g-b | 322 | **350**@88 / @95, then flat until stopped (about 9 min total) |
| g-c | 266 | flat until stopped (about 9 min) |
| **g-d** | **30** | 105@7, 225@22, **375**@73, then flat until stopped (about 9 min total) |

A first batch of runs used an LCG whose product overflowed double precision and cycled. Its chains stalled; they were rerun with mulberry32 from their best sets.

Observations (SEARCH):
- Every chain climbs fast in the first 1–3 minutes and then plateaus.
- The good-RNG g-chains were stopped by hand after about 9 minutes, giving about 7–8 minutes of plateau each across 4 chains. The h-chains stalled partly because of the RNG bug.
- **u ≈ 25 at k = 14–15 may be a local ceiling** for this move set. This is a CONJECTURE resting on about 30 chain-minutes of plateau, not a bound.

### 3. Soft-penalty walk through invalid sets — no gain (SEARCH)

**Method.** `hill.mts soft=λ` scores k·(reps − λ·violating reps). This lets the chain cross invalid sets, and it logs any valid set it passes through. Two chains ran from the 375 set for 12 minutes each, with λ = 0.5 and λ = 1, and T = 0.05.

**Result: no gain.**
- λ = 0.5 ran 276 iterations and accepted 53; it found no valid set above 375.
- λ = 1 ran 374 iterations and accepted 78. The 375 start set is not logged as a pass-through; the best valid set it passed through scored 126.

**Why.** Invalid sets cannot use the early abort, so each evaluation is a full enumeration. That gives about 0.4 iterations/s, against 3–9 iterations/s for the strict climber. About 300 iterations per chain means this idea is **essentially untested**. A cheaper invalid-set score (for example, sampling reps) would be needed.

### 4. Re-screening round-1 sets (SEARCH; the top ones PROVED by certificate)

The fast evaluator re-screened the round-1 sets.

Still valid under revision 2: 98 (u 7), 56 (u 4), 42 (u 3), 30, 28, and four sets scoring 14.

Invalid:
- 126 (the 7-piece symmetric union);
- the rotor set `rotorB` (170/189 reps have a swap of ≤ 4 pieces);
- 2457 (invalid per the brief; not re-screened here).

These were the hill-climb seeds.

---

## Open directions

- **Larger moves.** Swap two pieces' roles, or re-cut a 3-piece patch, to escape the u ≈ 25 plateau. The plateau is the main obstacle.
- **k = 16..19.** The bounds agent's samples there were all invalid. No hill-climb chain ended above k = 15, and the rate at which splits were rejected was not measured. A repair-mode chain started at k = 16 is untried.
- **Mirror-closed sets** (reflections then count in u, which halves it) were never competitive and were not pursued.
- **A set-level upper bound** is still missing (`lemmas-bounds.md`). The gap is 375 against the proved window.

## Reproducing

All commands run from the repo root. `D` = `docs/research/session2/round2/scripts/construct`.

```
npx tsx $D/certify.mts $D/sets/k15-u25-375.json                       # full certificate (~80 s)
npx tsx $D/hill.mts from=<set.json> seed=7 secs=1200 out=run.jsonl     # hill climb
npx tsx $D/best.mts run.jsonl                                         # writes run.jsonl.best.json
npx tsx $D/flips.mts m=5 lo=17 hi=22 secs=300 out=flips.jsonl          # flip miner, small run (seed not recorded)
npx tsx $D/flips.mts m=5 minP=5 lo=25 hi=40 secs=400 out=big.jsonl  # flip miner, big run (seed not recorded)
npx tsx $D/catalog.mts flips.jsonl                                    # flip tables
npx tsx $D/analyze.mts $D/sets/k15-u25-375.json 7                     # distance structure
npx tsx $D/design.mts flips=$D/flips/flips-small.jsonl r=2 frameLo=5 frameHi=9 secs=90 out=design.jsonl  # flip+frame design (failed route)
```

`lib.ts` is the fast evaluator that all the search scripts share.

## App upload

The 375, 350 and 322 sets were POSTed to the dev server (`/api/sets`) as "Round 2 · k=15 u=25 score 375", "Round 2 · k=14 u=25 score 350" and "Round 2 · k=14 u=23 score 322". All three returned HTTP 200. The script is `upload.mts "<name>=<set.json>" ...`.
