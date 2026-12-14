# Phase 2 lemmas: bounding k and shrinking the set space

Session 2, k-bound agent. Board H_4 (96 cells, 48 up and 48 down). One-sided polyiamonds (rotations only, mirrors distinct), sizes 2..8.

Every claim below carries one of these labels:

- **PROVED**: a full argument, or an exhaustive, independently checked certificate.
- **SEARCH-SUPPORTED**: sampling or capped search evidence, not a proof.
- **CONJECTURE** or **WILD**: an idea for someone to test.

The scripts are in `/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/`. That directory is scratch, so copy anything worth keeping. No existing repo file was edited.

## 0. Rule change mid-task (read this first)

My work started under reading A. In reading A, a pair or triple was forbidden if it had two tilings of any region in the plane. Tanner then settled **reading C**:

> A set is valid iff no two of its H_4 solutions S ≠ S′ differ by moving ≤ 3 pieces. Equivalently, for every pair of distinct raw solutions, either |S \ S′| ≥ 4 or S ∩ S′ = ∅.

Every plane-witness result below (sections 4 and 5) is therefore only a **sufficient** condition for validity. A plane-valid set is solution-valid, but not the other way round. The forbidden-pair graph is now a pruning heuristic plus a way to locate swaps, not a definition.

## 1. Catalog facts and an imbalance correction

- **PROVED** (enumerated): the one-sided counts by size 2..8 are 1, 1, 4, 6, 19, 43, 120. That gives 74 shapes at sizes ≤ 7 and 194 at sizes ≤ 8.
- **PROVED: the up/down imbalance has no fixed sign.** Rotation by 60° is (x,y) → (−y, x+y) in 3×centroid coordinates, and it swaps up and down cells. A piece with imbalance d therefore contributes +d or −d depending on the placement parity. The tiling condition is that **the multiset {|imb_i|} splits into two halves with equal sums**. It is not "the stored imbalances sum to 0", which is how the handoff states it. That statement is stale; see complaint 6df09e5a. The parity condition is still a cheap Phase-2 filter (a subset-sum check), but it is much weaker than the handoff suggests.

## 2. The savings identity and the structure of large k

**Lemma 2.1 (savings identity). PROVED.** Σ_i s_i = 96 gives Σ_i (6 − s_i) = 6k − 96, so

  k = 16 + (1/6) Σ_i (6 − s_i).

Call 6 − s the *savings* of a piece and s − 6 its *excess*. Each piece of size ≥ 7 costs its excess. To get k > 16 you need net savings 6(k − 16).

**Corollary 2.2 (area bound). PROVED.** The distinct pieces of sizes 2..5 number 1 + 1 + 4 + 6 = 12, with total savings 4 + 3 + 4·2 + 6·1 = 21. So net savings ≤ 21 and k ≤ 16 + 3 = **19**. (No monomino is allowed; at size ≤ 8 this matches the handoff's area bound.)

**Lemma 2.3 (anatomy of a 19-set). PROVED.** A 19-set needs net savings exactly 18. The small pieces give at most 21, so the slack is 3. Write E for the total excess of the large pieces. Every 19-set therefore:

- contains the lozenge 2.0 (savings 4 > 3);
- contains at least 3 of the 4 tetriamonds;
- contains at least 3 of the 6 pentiamonds.

The only profiles are:

| small pieces dropped | E (total excess of size-7/8 pieces) | rest of the set |
|---|---|---|
| none | 3 | 7 pieces of size ≥ 6 |
| 1 pentiamond | 2 | 8 pieces of size ≥ 6 |
| 2 pentiamonds | 1 | 9 pieces of size ≥ 6 |
| 3 pentiamonds | 0 | 10 hexiamonds |
| 1 tetriamond | 1 | 8 pieces of size ≥ 6 |
| 1 tetriamond + 1 pentiamond | 0 | 9 hexiamonds |
| T3 (3.0) | 0 | 8 hexiamonds |

The same bookkeeping shrinks every k ≥ 17. At k = 18 the slack is 9, and at k = 17 it is 15. **Compute saved:** Phase 2 enumerates (small subset, excess budget) profiles first, which is a knapsack, and only then fills the hexiamond and heptiamond slots. At k = 19 the small part is one of at most 1 + 6 + 15 + 20 + 4 + 24 + 1 = 71 subsets, and the rest is a handful of hexiamonds and heptiamonds. Compare C(194,19) unconstrained. **Feeds the search:** enumerate profiles, then fill slots.

**Corollary 2.5 (no small pieces caps k at 17). PROVED.** With no piece of size ≤ 4, the savings are at most 6 (the pentiamonds), so k ≤ 17. Equality needs all 6 pentiamonds plus 11 hexiamonds, which is C(19,11) = 75,582 sets, about 37,800 up to mirroring. More generally, k ≥ 18 forces at least savings 12, so the set must contain at least one of 2.0, 3.0 or the tetriamonds. Any lemma that makes those pieces toxic therefore caps valid k at 17 directly.

**Theorem 2.4 (k = 19 is solvable). PROVED by construction.** H_4 has a tiling by 19 distinct one-sided pieces. find19.ts found one in 225 DLX nodes. The repo solver (`src/core/solver.ts`, rotation-only) reproduces it, and the full placements are in Appendix A.

```
2.0 3.0 4.0 4.1a 4.1b 4.2 5.0a 5.0b 5.1 5.2a 5.2b 5.3 6.0a 6.0b 6.4b 6.8 7.0 7.1b 7.20b
```

A second tiling is also *rigid*: no 2- or 3-subset of its pieces can be re-tiled inside its own cells. hunt19b.ts found it in 32 nodes:

```
2.0 3.0 4.0 4.1a 4.1b 4.2 5.0a 5.0b 5.1 5.2a 5.2b 5.3 6.1a 6.1b 6.8 6.0b 7.0 7.5b 7.7a
```

That set is still **INVALID**. Of the first 2000 solutions of that piece set, 1883 contain a swap, usually 2.0 + 3.0 + X re-tiled. **So the best proved upper bound on solvable k is 19, and it is attained.** The open question is *valid* k.

## 3. Validity-testing lemmas (reading C)

**Lemma 3.1 (pair witnesses are connected). PROVED.** If a 2-piece region is disconnected, each component is a single piece, so the re-tiling is the identity. Any 2-swap therefore lives in a connected 2-piece region. *Saved / feeds:* pair mining only needs touching placements (18,721 pairs at sizes ≤ 8 in 2.8 s), not all relative positions.

**Lemma 3.2 (disconnected triples). PROVED.** Suppose a 3-piece trade has a disconnected union. Then either one component is a 2-piece trade (Lemma 3.1 applies), or some piece A is re-tiled by the other two, B and C (A = B ⊔ C, a *dissection*). There are 610 dissection triples {A, B, C} at sizes ≤ 8 (dissect-8.json). *Saved / feeds:* disconnected 3-trades never need a geometric search. One table lookup, "is A = B ⊔ C?", covers them.

**Lemma 3.3 (swap search is local). PROVED.** A solution has a ≤3-swap iff some 2- or 3-subset of its placements has a union with a second tiling by the same pieces. A plane-forbidden pair or triple, or a dissection triple, is necessary for that. So a rigidity check only needs to examine subsets whose shapes appear in the mined pair, triple and dissection tables. The other subsets cannot swap. *Saved / feeds:* on a 15-piece solution, about 1165/18721 ≈ 6% of pairs, and the forbidden fraction of triples, need a re-fill attempt instead of all 105 + 455. **Caveat:** the triple table is mined only for one 29-piece pool (tri-pool16.json, 1180 of 3654 forbidden). Until the general size ≤ 8 triple table exists, the shortcut is usable only for pairs and dissections. rigid.ts currently re-fills every 3-subset.

**Lemma 3.4 (swaps persist). PROVED.** If the pieces already placed in a partial tiling admit a swap, every completion has that swap. A DFS can therefore cut a branch as soon as a swap appears (rigidsearch.ts). This prunes the search for a *rigid* solution only; validity of the set still requires every solution to be rigid. *Saved / feeds:* it found a rigid 19-solution in 32 nodes. Its main use is invalidity: an invalid set usually shows a swap in its first partial tilings, so the validity test exits early.

**Lemma 3.5 (distance form). PROVED.** For k ≥ 4, "no two solutions differ by ≤ 3 moves" is the same as "every solution is rigid" in the sense of Lemma 3.3. If S and S′ share k − d placements with d ≤ 3, the d differing placements tile the same cells both ways, which is a d-swap inside S. The converse is immediate. *Saved / feeds:* validity can be tested one solution at a time, with no pairwise comparison of solutions. This is what lets hunt2.ts stop at the first swap.

**Lemma 3.6 (adjacent copy). PROVED.** Every piece A has a disjoint, edge-adjacent copy of itself: rotate A by 180° about the midpoint of the right or top edge of its rightmost top-strip cell. *Feeds:* it is a building block for the plane-clash certificates in section 4. It does not bear on distinct-piece sets directly.

## 4. Plane-clash (reading A) results, now heuristic only

These bound the k of *plane-valid* sets. Plane-valid implies solution-valid, so they are lower-bound tools: any plane-valid set is a valid set. They do **not** cap valid k.

- Mined forbidden pairs: 379 of 2701 at sizes ≤ 7 and 1165 of 18721 at sizes ≤ 8. Mining takes 2.8 s. All witnesses were independently re-verified (verify.ts, 2345 pair and triple witnesses, all OK).
- Toxic small pieces: T3 (3.0) clashes with 53 of 73 other shapes at sizes ≤ 7, and the lozenge (2.0) with 24. Only 1 of 29 mirror pairs clashes (5.0a–5.0b). The hexiamond–hexiamond clashes are 6.4a–6.5, 6.4b–6.5, 6.7a–6.9b and 6.7b–6.9a.
- **Theorem 4.1. PROVED** (certificate: verified pair witnesses + smallcase.ts table): plane-valid sets have k ≤ 16. Every clash-free small subset with savings ≥ 6 leaves at most 4 compatible hexiamonds. That forces the excess E ≥ 54/7 > 7 while the savings are ≤ 8, a contradiction. *Feeds:* a set from the 60-set list (or smaller) built only from plane-compatible shapes is valid with no solution enumeration at all. It is a cheap way to *certify* validity, not to refute it.
- There are exactly 60 plane 16-sets: 4 pure-hexiamond sets, and 56 of the form {4.0, 5.3} + 11 core hexiamonds + 3 of 8 heptiamonds.
- **SEARCH-SUPPORTED:** all 60 are killed by mined connected triples (tri-pool16.json, 1180 of 3654 forbidden). So plane-valid k ≤ 15, assuming the triple miner is complete on that pool. Its witnesses are verified, but the "not forbidden" side was not independently checked.

How this feeds the search: the plane-toxic shapes (2.0, 3.0, the tetriamonds) also show up in the swaps found inside real solutions. But see section 5. Sets with no small pieces at k = 16–17 are invalid too, so toxicity of small pieces is not the whole story.

## 5. Search evidence under reading C

hunt2.ts draws random distinct-piece sets of area 96 at sizes ≤ 8. It solves each set with DLX and scans solutions until the first swap. A VALID result means complete enumeration with no swap.

| k | VALID | INVALID | UNSOLVABLE | UNKNOWN (cap) |
|---|---|---|---|---|
| 19 | 0 | 30 | 0 | 0 |
| 18 | 0 | 40 | 0 | 0 |
| 17 | 0 | 40 | 0 | 0 |
| 16 | 0 | 40 | 0 | 0 |
| 15 | 1 | 35 | 0 | 4 |
| 14 | 9 | 6 | 24 | 1 |
| 13 | 0 | 0 | 40 | 0 |
| 12 | 0 | 0 | 40 | 0 |

**Sampler bias.** The uniform area-96 sampler draws pieces of size ≤ 4 in every k ≥ 17 sample (0 of 110 without them). Of the k = 16 samples, 24 of 40 had no piece of size ≤ 4, and all 24 were INVALID. So the k ≥ 17 rows mostly test "sets with small pieces". Two targeted runs cover the gap:

- **k = 17, the extremal profile of Corollary 2.5** (all 6 pentiamonds + 11 random hexiamonds): **40/40 INVALID**. 38 of 40 swaps involve a pentiamond. The commonest is 6.11 + 5.0a + 6.2 (10 of 40). The swap appeared within the first 1–21 solutions.
- **k = 16, pure hexiamonds** (16 of the 19; 969 sets): I stopped after 237 sets. 75 were INVALID, and the other 162 were UNKNOWN (0 solutions within the 3·10^6-node cap). **Every one of the 75 that tiled within the cap was invalid.** The commonest swaps were 6.11 + 6.4a + 6.5 (7), 6.11 + 6.1a + 6.1b (6) and 6.11 + 6.4a + 6.9b (6), so 6.11 is the main offender.

**SEARCH-SUPPORTED:** for k ≥ 16, every set tried that tiles is invalid. That includes sets with no piece of size ≤ 4, and the first swap usually appears within the first few solutions.

### Valid sets found

| k | u | score k·u | raw sols | set |
|---|---|---|---|---|
| **15** | 2 | 30 | 12 | 5.0b 5.2a 5.2b 6.10a 6.1b 6.2 6.4b 7.10a 7.15a 7.21a 7.5a 7.5b 7.6a 7.9a 8.5a |
| **14** | **9** | **126** | 54 | 6.0b 6.10b 6.3 6.5 6.7a 7.11b 7.1b 7.2 7.22 7.7a 7.8b 8.16a 8.33a 8.51b |
| 14 | 7 | 98 | 42 | 5.2b 6.0a 6.11 6.4a 6.9a 6.9b 7.10a 7.13b 7.7a 8.2a 8.32a 8.52b 8.58a 8.8a |
| 14 | 4 | 56 | 24 | 5.0b 6.0b 6.3 6.4a 6.9a 7.22 7.23a 7.3a 7.6a 7.8b 8.0a 8.27b 8.30b 8.34b |
| 14 | 3 | 42 | 18 | 6.0a 6.10a 6.11 6.3 6.9a 6.9b 7.13b 7.19a 7.20b 7.7b 8.13a 8.42 8.52b 8.63 |

Here u is the number of solution orbits under the 6 rotations, which is raw/6 since none of these sets is mirror-closed.

Three independent checks were run:

1. hunt2.ts: full enumeration plus a per-solution swap test.
2. pairdist.ts: full enumeration with my DLX, then the minimum of |S \ S′| over overlapping pairs. This was run on **all five** sets: min distance 14 / 6 / 11 / 12 / 9, with 0 violations each.
3. xcheck.ts: full enumeration with the **repo solver** (`src/core/solver.ts`, rotate-only, no symmetry breaking), sharing no search code with 1–2. It was run on the k = 15 and the score-126 sets and reproduces raw = 12 and 54, minD = 14 and 6, 0 violations.

The k = 15 and 126 rows are therefore **PROVED** (two independent solvers). The 98 / 56 / 42 rows are **PROVED modulo the scratch DLX solver**. Appendix A lists one solution of each of the two headline sets.

**Theorem 5.1. PROVED** (exhaustive certificate, two solvers): the maximum valid k is at least 15, and the best score is at least 126.

**Answer to refocus question (2), on u near the top k:** no valid set was found at k = 16–19. At k = 15 the only valid set found has u = 2. At k = 14, u ranges over 1, 2, 3, 4, 7 and 9.

To beat 126 you need u ≥ ⌈127/k⌉, which is 7 at k = 19, 8 at k = 16–18, 9 at k = 15 and 10 at k = 14.

## 6. The k×u trade-off (heuristic)

**SEARCH-SUPPORTED:** u grows with the number of solutions, and swaps grow with them too. The two forces meet at k = 14–15, sizes 6–8, few or no pieces of size ≤ 5. In the data, no valid set contains a piece of size ≤ 4 (pentiamonds do occur, up to three of them, in the k = 15 set).

**CONJECTURE 6.1 (set level):** every distinct-piece set containing 2.0 or 3.0 that has at least 2 solution orbits is invalid on H_4. That is, **some** solution has a swap.

- It is not true per solution: Theorem 2.4's rigid 19-solution contains both 2.0 and 3.0.
- The condition is stated in orbits because raw counts are multiples of 6, and valid u = 1 sets exist.
- If it holds for 2.0 alone, Lemma 2.3 gives valid k ≤ 18: every 19-set contains 2.0, and without it the savings are at most 17. Adding 3.0 still gives only k ≤ 18 (savings ≤ 14). Extending it to the four tetriamonds gives **valid k ≤ 17** by Corollary 2.5. k = 17 then reduces to the 75,582-set family, where 40 of 40 samples are invalid.
- A proof needs a "re-routing" argument. Given one solution containing the lozenge, build a second solution, not necessarily a different set of placements, in which the lozenge and a neighbour form a forbidden pair. The 1883 of 2000 non-rigid solutions of the rigid-19 set suggest this is typical, but I have no proof.

**WILD 6.2:** solution counts are multiples of 6, and swaps come in rotation orbits. Checking validity only needs one solution per orbit, plus pairs taken up to rotation. That is about a 6× saving in pairdist-style checks.

## 7. Revised Phase-2 plan

1. **Knapsack first.** Enumerate size profiles (n2..n8) with Σ n_s·s = 96 and n_s ≤ catalog count. Fix the small pieces by Lemma 2.3. Cost: negligible.
2. **Symmetry breaking.** A set and its mirror image have the same validity and score. Keep the lexicographically smaller of each mirror pair, which roughly halves the work.
3. **Toxic-piece rule (heuristic until Conjecture 6.1 is proved).** Search valid sets at k ≥ 16 last. Spend the compute on k = 14–15 with sizes 6–8. That is where all known valid sets live.
4. **Validity test.** Order is solve, then a rigidity check using Lemma 3.3 (only subsets that appear in the tables), then early exit on the first swap. Each solution costs about 10^5–10^6 DLX nodes, which is about 0.1–1 s per set. Invalid sets usually die on their first solution.
5. **Scoring.** Only for sets that pass. Use full enumeration, with Wild 6.2 to save ×6.

Cost estimate:

- k = 14–15 random sampling runs about 40 sets per 4–5 minutes on one core.
- A targeted sweep of about 10^4 sets in the (no pieces of size ≤ 4, hexiamond-heavy) profile is about 20 core-hours.
- Settling k = 17 exactly means checking the 75,582-set family of Corollary 2.5, or 37,800 up to mirroring. At about 6 s per set (the observed rate), that is about 60 core-hours. Most sets die on their first solution, so it is probably less.
- A full enumeration at k = 14 is not feasible: C(182,14) ≈ 3·10^20 before filters.

So the plan relies on lemmas (Conjecture 6.1, Corollary 2.5) and sampling.

## 8. Bottom line

- **Best proved upper bound on k: 19** (area, Corollary 2.2). It is attained by a solvable set (Theorem 2.4).
- **Best proved lower bound on valid k: 15** (Theorem 5.1).
- **Valid k in 16..19: open.** Every sample that tiled was invalid, including sets with no small pieces and the extremal k = 17 profile (SEARCH-SUPPORTED). Conjecture 6.1 for the small pieces plus Corollary 2.5 would cap valid k at 17. An exhaustive run over the 75,582-set family (about 60 core-hours) would then settle 17.
- **Best score found: 126** (k = 14, u = 9). The k = 15 set scores only 30.

## Appendix A. Certificates (placements)

Cells are repo `Cell` coordinates (3× centroid; see `src/core/geometry.ts`), on `makeBoard(4)`. Piece names follow the scratch catalog (lib.ts): one-sided shapes in `polyiamonds()` order, with a/b for mirror pairs. Each line is a piece followed by its cells. Re-check a certificate by matching each cell list against the named shape's rotations with `shapeKey(cells, {rotate:true, flip:false})`.

### A.1 A 19-piece tiling of H_4 (Theorem 2.4)

```
2.0: (-1,11) (1,10)
3.0: (8,-7) (11,-7) (10,-8)
4.0: (1,-2) (2,-4) (1,-5) (4,-5)
4.1a: (8,-10) (11,-10) (7,-11) (10,-11)
4.1b: (2,-7) (5,-7) (4,-8) (7,-8)
4.2: (7,-2) (5,-4) (8,-4) (7,-5)
5.0a: (5,5) (7,4) (8,2) (7,1) (10,1)
5.0b: (8,-1) (11,-1) (10,-2) (11,-4) (10,-5)
5.1: (-1,-10) (2,-10) (5,-10) (1,-11) (4,-11)
5.2a: (-7,11) (-8,10) (-5,10) (-4,8) (-2,7)
5.2b: (5,2) (4,1) (2,-1) (5,-1) (4,-2)
5.3: (-7,8) (-8,7) (-5,7) (-7,5) (-4,5)
6.0a: (-5,4) (-2,4) (-4,2) (-1,2) (-5,1) (-2,1)
6.0b: (-5,-5) (-2,-5) (-4,-7) (-1,-7) (-2,-8) (1,-8)
6.4b: (-1,5) (2,5) (1,4) (4,4) (2,2) (1,1)
6.8: (-4,11) (-2,10) (-1,8) (2,8) (1,7) (4,7)
7.0: (-7,-1) (-4,-1) (-1,-1) (-5,-2) (-2,-2) (-4,-4) (-1,-4)
7.1b: (-11,4) (-10,2) (-11,1) (-8,1) (-10,-1) (-8,-2) (-7,-4)
7.20b: (-10,11) (-11,10) (-10,8) (-11,7) (-10,5) (-8,4) (-7,2)
```

### A.2 Valid k = 15 set, one of its 12 raw solutions

```
5.0b: (8,-7) (11,-7) (10,-8) (11,-10) (10,-11)
5.2a: (8,2) (10,1) (11,-1) (10,-2) (11,-4)
5.2b: (1,-8) (2,-10) (5,-10) (4,-11) (7,-11)
6.10a: (-5,1) (-7,-1) (-4,-1) (-8,-2) (-5,-2) (-7,-4)
6.1b: (-10,11) (-7,11) (-8,10) (-7,8) (-5,7) (-4,5)
6.2: (-4,8) (-1,8) (-2,7) (-1,5) (-2,4) (1,4)
6.4b: (-4,2) (-1,2) (-2,1) (1,1) (-1,-1) (-2,-2)
7.10a: (-11,10) (-10,8) (-11,7) (-8,7) (-10,5) (-7,5) (-5,4)
7.15a: (1,-2) (-1,-4) (2,-4) (-2,-5) (1,-5) (2,-7) (4,-8)
7.21a: (2,-1) (4,-2) (5,-4) (4,-5) (5,-7) (7,-8) (8,-10)
7.5a: (-11,4) (-8,4) (-10,2) (-7,2) (-11,1) (-8,1) (-10,-1)
7.5b: (2,5) (5,5) (4,4) (7,4) (2,2) (5,2) (4,1)
7.6a: (-4,-4) (-5,-5) (-4,-7) (-1,-7) (-2,-8) (-1,-10) (1,-11)
7.9a: (7,1) (5,-1) (8,-1) (7,-2) (8,-4) (7,-5) (10,-5)
8.5a: (-4,11) (-1,11) (-5,10) (-2,10) (1,10) (2,8) (1,7) (4,7)
```

### A.3 Valid k = 14 set (score 126), one of its 54 raw solutions

```
6.0b: (-10,5) (-11,4) (-8,4) (-10,2) (-11,1) (-8,1)
6.10b: (2,5) (1,4) (4,4) (-1,2) (2,2) (1,1)
6.3: (2,-1) (5,-1) (1,-2) (4,-2) (5,-4) (4,-5)
6.5: (5,2) (8,2) (4,1) (7,1) (10,1) (8,-1)
6.7a: (-10,8) (-11,7) (-8,7) (-7,5) (-5,4) (-4,2)
7.11b: (1,10) (-1,8) (2,8) (1,7) (4,7) (5,5) (7,4)
7.1b: (-10,-1) (-7,-1) (-8,-2) (-7,-4) (-4,-4) (-5,-5) (-2,-5)
7.2: (-4,-7) (-1,-7) (-2,-8) (1,-8) (-1,-10) (2,-10) (1,-11)
7.22: (-4,11) (-1,11) (-5,10) (-2,10) (-4,8) (-2,7) (-1,5)
7.7a: (7,-2) (8,-4) (7,-5) (5,-7) (8,-7) (7,-8) (8,-10)
7.8b: (2,-4) (1,-5) (2,-7) (4,-8) (5,-10) (4,-11) (7,-11)
8.16a: (-7,2) (-5,1) (-2,1) (-4,-1) (-1,-1) (-5,-2) (-2,-2) (-1,-4)
8.33a: (-10,11) (-7,11) (-11,10) (-8,10) (-7,8) (-5,7) (-4,5) (-2,4)
8.51b: (11,-1) (10,-2) (11,-4) (10,-5) (11,-7) (10,-8) (11,-10) (10,-11)
```
