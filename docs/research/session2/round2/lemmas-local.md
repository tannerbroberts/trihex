# Round 2, local track: swaps of up to 4 pieces, symmetric unions, and an exact fast checker

Session 2, round 2. This track covers local structure and a per-solution validity checker under the current rules
(`naive-search-brief.md`, "Rule revision 2"):

- **Board:** H_4 (96 cells).
- **Pieces:** one-sided polyiamonds of size at least 2, rotation only. Mirror images count as distinct shapes, and
  no shape is used twice.
- **R-dist:** no two solutions differ by moving 1 to 4 pieces. Two solutions that share no placement are exempt.
- **R-sym:** no solution contains an edge-connected union of at least 2 pieces, other than the whole board, with a
  non-trivial rotational symmetry (180°, 120° or 60°).

Labels:
- **PROVED** means a hand proof is given here.
- **SEARCH** means a finite computation, cross-checked where noted. This replaces round 1's VERIFIED.
- **CONJECTURE** means the claim is supported only by search.

Terms are round 1's: placement, witness, hole H_Q (`lemmas-witness.md` §0). The scripts are in
`round2/scripts/local/` (§7). Run them from the repo root with `npx tsx`.

**Headline results**
1. **Exact R-dist checker (L4, C4).** It lifts only connected sets of 2 to 4 pieces, plus 2-component sets that pass
   a trade-area filter. Its speed on H_4 is about 0.9 ms per solution on valid sets and 0.2 ms on invalid ones. That
   is 6 to 13 times faster than lifting every set of 2 to 4 pieces, with 0 mismatches against two references.
   Trades cannot be dropped: 600 of 60,912 sampled H_3 solutions have only trade swaps. In the 60 sets containing
   such solutions, a connected-only checker still gave the right set verdict every time.
2. **Symmetry ⇒ distance (SD).** For hole-free pieces, a symmetric union of m pieces gives a second solution at
   distance m or m − 1. So R-dist already implies R-sym for every union of up to 4 pieces. Pair-, triple- and
   quad-level "forbidden adjacency" tables for R-sym are contained in the R-dist witness tables. R-sym only adds
   constraints for unions of 5 or more pieces.
3. **Exact R-sym checker (SY).** It sweeps candidate centres and takes closures. It costs about 0.04 ms per solution
   on H_4, which is 570 to 5,900 times faster than the BFS over connected subsets, with 0 mismatches.
4. **Saved sets.** Both checkers reproduce the expected verdicts. 2457-B fails both rules, 126 fails R-sym only (a
   2-fold union of 7 pieces), and 30 passes.

---

## 1. R-dist as a per-solution property

### Lemma L0: the per-solution form. PROVED

Let k ≥ 5. A set fails R-dist iff some solution S has a set Q of its placements, with 2 ≤ |Q| ≤ 4, whose hole H_Q
has a second tiling by the pieces of Q in which every piece of Q moves.

Both R-dist and R-sym are invariant under the 6 rotations of H_4 about its centre. So it is enough to check one
solution from each orbit of that rotation group.

*Proof.*
- (⇐) Refilling H_Q gives a solution S′ at distance |Q| ≤ 4. S′ keeps k − |Q| ≥ 1 placements of S, so the exemption
  does not apply.
- (⇒) Let S′ be at distance d ≤ 4. Then k − d ≥ 1, so S and S′ share a placement and are not exempt. Let Q be the
  moved pieces. Then S′|Q tiles H_Q and every piece in Q moves. d = 1 is impossible (W1(a)).
- *Invariance.* A rotation g of H_4 maps a one-sided piece to the same one-sided shape. So g maps solutions to
  solutions of the same set, distances to equal distances, and symmetric unions to symmetric unions. ∎

**Search.** Raw solution counts are always 6u on the three saved sets (1134 = 6·189, 54 = 6·9, 12 = 6·2). Running
both checkers on one representative per orbit, which is what `solve`'s symmetry breaking produces, is a 6× saving.

### Lemma L1: minimal-swap reduction. PROVED

Any all-move refill of H_Q contains a **minimal** swap Q′ ⊆ Q. Here minimal means two things:
- every piece of Q′ moves;
- every block of the overlap graph (round 1, W2) holds different piece sets on its two sides.

The only exception is Q′ consisting of a single block.

*Proof.* As in round 1's W2. Suppose a block holds the same piece set on both sides. Its two sides are then either
identical, which means a shared placement, or a smaller swap. Either way, restrict to a smaller Q′. Note that an
all-move refill can be two independent swaps side by side. That is a refill, but not a minimal one, which is why the
direct test in §6 checks for a smaller sub-swap. ∎

### Lemma L4: blocks of a minimal swap with m ≤ 4 pieces. PROVED

Let a minimal swap move m ≤ 4 pieces. Then:

**(a) It has at most 2 blocks.** Suppose block j has a_j pieces on S's side and b_j on S′'s side. A block with
a_j = b_j = 1 would put two distinct shapes on the same cells, which is impossible. So a_j + b_j ≥ 3. Also
Σa_j = Σb_j = m, so 3·#blocks ≤ 2m ≤ 8, which gives #blocks ≤ 2.

**(b) Each block's S-side is connected** in S's piece adjacency graph. Two S-pieces X and X′ in the same block are
joined by an alternating path in the overlap graph. Each S′-placement Y on that path is edge-connected and is covered
by the S-pieces it meets. So walking across Y moves between edge-adjacent S-pieces of the same block.

**(c) Consequence.** With one block, Q is connected. With two blocks and Q disconnected, the two blocks are exactly
the two components of Q. Each block's S-side is connected, so it lies in one component. Two blocks then cover two
components only if each block is one whole component.

**(d) The two-block types**, listed by the side sizes (a_1, b_1 | a_2, b_2):

| type | m | block 1 | block 2 | condition |
|---|---|---|---|---|
| T3 | 3 | {X} → {Y,Z} | {Y,Z} → {X} | X ≅ Y ⊔ Z (round 1's trade) |
| D13 | 4 | {X} → {Y,Z,W} | {Y,Z,W} → {X} | X ≅ Y ⊔ Z ⊔ W, so \|X\| ≥ 9 |
| D12a | 4 | {X} → {Y,Z} | {Y,Z,W} → {X,W} | areas match blockwise |
| D12b | 4 | {X,Y} → {Z} | {Z,W} → {X,Y,W} | D12a seen from the other block |
| E22 | 4 | {X,Y} → {Z,W} | {Z,W} → {X,Y} | \|X\|+\|Y\| = \|Z\|+\|W\| |
| X22 | 4 | {X,Y} → {X,Z} | {Z,W} → {Y,W} | \|Y\| = \|Z\| |

The size bound for D13 holds because there is only one one-sided shape of size 2 and one of size 3. So three
distinct shapes have total size at least 2 + 3 + 4 = 9. **If every piece has size ≤ 8, D13 cannot occur.**

*Proof of (d).* List the (a_j, b_j) with a_j + b_j ≥ 3, Σa = Σb = m ≤ 4 and two blocks, then apply minimality. In
the (2,2 | 2,2) case, block 1's S′-side either shares no piece with its S-side (E22) or shares exactly one (X22).
Sharing both pieces is excluded by minimality. ∎

**Search evidence.** `trades.ts 3 120 11` (H_3, random distinct sets, 120 s, output in `trades-h3-seed11.txt`):
- 60,912 solutions in 253 sets with solutions; 4,956 solutions have a minimal 2-block swap.
- **600 solutions (60 sets) have only 2-block swaps.**
- Counts by type, per lifted set: T3 2112, D12a 762, D12b 642, X22 960, E22 1176, D13 0 (the pieces had size ≤ 7).

Examples from H_3:
- T3: Q_1 = {5.0a, 2.0}, Q_2 = {7.2} in the set 5.2a 5.2b 5.0a 6.5 7.3b 6.6a 2.0 7.2 7.17b 4.1b.
- X22: Q_1 = {5.2a, 2.0}, Q_2 = {5.2b, 7.2}. The refill puts {5.2b, 2.0} into Q_1's hole.
- E22, in the set 4.0 7.17b 5.3 6.10b 2.0 7.19a 6.11 4.1a 6.9a 3.0 4.2: Q_1 = {5.3, 3.0}, Q_2 = {2.0, 6.11}.

On H_2 (654,954 solutions), 24 solutions have an E22 swap and none has only trade swaps.

*Saves:* the checker only lifts Q that are connected, or that have 2 components passing a constant-time area
filter (C4). A Q with 3 or 4 components is never lifted.

**Observation. SEARCH, not a lemma.** In the same H_3 run, 155 of 253 sets are R-dist-invalid. Only the 60 sets with a
trade-only solution test the question, and in every one of them some other solution also has a connected swap, so a connected-only checker would have given the right set verdict
every time. That is not an argument for dropping trades: they are exact and nearly free, since each costs one area
test before any lift.

### Lemma P4: what survives of Lemma P for up to 4 pieces. PROVED

In any all-move swap on Q, each piece X with new placement X′ satisfies

> |X ∩ X′| ≥ |X| − Σ_{Y ∈ Q, Y ≠ X} |Y|,

because X′ ⊆ H_Q and X′ ∖ X lies in the cells of the other pieces of Q. So **a piece larger than all the other moved
pieces combined must overlap itself**, and a refill search can root it on overlapping placement pairs (X, g·X), as
Lemma P does for pairs.

That is the only part of Lemma P's rooting that extends. Round 1 refuted "some piece overlaps itself in every minimal
witness" already for triples: 135 of 453 size-≤ 6 triple witnesses have no self-overlapping piece
(`lemmas-witness.md` §4). Lemma P's exact pair characterization does not extend either. For m ≥ 3, the overlap
identity becomes the inequality above.

*Saves:* little in the per-solution checker, where the hole is fixed and the exact cover is already tiny. It helps
plane-level quad tables, if anyone builds them.

---

## 2. The exact fast R-dist checker

### Theorem C4: the checker. PROVED (from L0, L1, L4)

For k ≥ 5, solution S has a swap of at most 4 pieces iff the following procedure finds one. Over every Q ⊆ S with
2 ≤ |Q| ≤ 4:
- skip Q if it has 3 or more components in S's adjacency graph;
- if Q has 2 components Q_1 and Q_2, skip it unless **tradeAreaOk** holds: there is a split P_1 ⊔ P_2 = Q with
  P_1 ≠ Q_1, P_1 ≠ Q, area(P_1) = area(Q_1), and neither side matches a single piece against a single piece;
- test whether H_Q has an all-move refill.

The refill is an exact cover of H_Q by placements that avoid each piece's original placement. The search branches on
the lowest uncovered cell, and a candidate placement's lowest cell must equal that cell. A placement fits inside H_Q
iff its **meet mask** (the set of S-pieces it overlaps), computed once per solution, is a subset of Q.

*Proof.* By L1, any swap contains a minimal one. By L4(c), a minimal swap is either connected or exactly
2-component, with block regions equal to the components. In the 2-component case, its S′-sides give a split that
tradeAreaOk accepts: blockwise areas match, P_1 ≠ Q_1 by minimality, and no side is 1 vs 1 by L4(a). Any refill the
procedure finds is a genuine swap by L0. ∎

### Benchmark on the saved sets. SEARCH (`bench.mts`, 65 s total, mostly the solver)

| set | k | raw | fast R-dist: hits, ms/sol, lifts/sol | lift-all reference, ms/sol | fast R-sym: hits, ms/sol | brute R-sym, ms/sol |
|---|---|---|---|---|---|---|
| 2457-B | 13 | 1134 | 1008, **0.23**, 46 | 1.41 | 984, **0.026** | 14.9 |
| 126 | 14 | 54 | 0, **0.93**, 335 | 9.85 | 12, **0.039** | 163.6 |
| 30 | 15 | 12 | 0, **0.91**, 324 | 12.14 | 0, **0.045** | 266.7 |

- **Per-solution mismatches: 0.** Fast R-dist agrees with both lift-all and pairwise distance, and fast R-sym agrees
  with brute force, on all three sets.
- Every figure matches `recheck.mts` (55 s): minimum distances 4, 6 and 14; 5,508 solution pairs at distance 4 in
  2457-B; and solutions with a symmetric union 984/1134, 12/54 and 0/12.
- On 2457-B, 126 of the 1134 solutions have no swap of ≤ 4 pieces. The set still fails at once, at its first
  swappable solution.
- On the 30 set (k = 15), all sets of 2 to 4 pieces number C(15,2) + C(15,3) + C(15,4) = 1925 per solution. The
  checker lifts 324 of them, and the area filter removes about 670 two-component sets before any lift.
- Solving dominates the cost: 8 to 13 s per set against under 50 ms for both checks together. Further checker
  speed-ups are not worth pursuing until the solver changes.

---

## 3. Symmetric unions and pieces with holes

### Lemma E: the enclosure lemma. PROVED

Let A be an edge-connected polyiamond and ρ a rotation by 2π/n (n ≥ 2) about a point c, with ρA = A. Then either c
lies in the interior A°, or c lies in a hole of A.

Here a **hole** is a bounded component of ℝ² ∖ A°. Equivalently, it is a finite set of non-A cells that is cut off
from infinity, where non-A cells connect through shared vertices as well as edges.

*Proof.*
1. A° is open and path-connected, because A is edge-connected.
2. Suppose c ∉ A°. Pick x ∈ A° and a path γ in A° from x to ρx.
3. The loop L = γ · ργ · … · ρ^{n−1}γ is closed and lies in A°.
4. Each segment ρ^iγ changes the argument about c by the same amount, 2π/n + 2πj. So L winds 1 + nj ≠ 0 times
   around c.
5. A loop in A° with non-zero winding number about c puts c in a bounded component of ℝ² ∖ A°.

The cell-level form follows from two facts:
- every point of ∂A lies in the closure of a non-A cell;
- two non-A cells sharing a vertex v are joined through v, because v ∉ A°. ∎

**Search (`holes.ts`, 0.6 s).** No free polyiamond of size ≤ 11 has a hole. At size 12, 1 of 3334 does: the ring of 12
cells around a single triangle.

**Corollary E1. PROVED.** Take a family of hole-free pieces with disjoint interiors. For any centre c, at most one of
them is invariant under a rotation about c, because it must contain c in its interior.

### Lemma SD: symmetry implies distance. PROVED

Let T be a tiling of a union U of m pieces of a solution S, and let ρ ≠ id be a rotation with ρU = U.
- Then ρT is another tiling of U by the same one-sided shapes. Replacing T by ρT in S gives a solution S′ at
  distance m − f, where f is the number of pieces with ρP = P.
- If every piece is hole-free (always true when every piece has size ≤ 11), then f ≤ 1. Also f ≠ m − 1: if all but
  one piece is fixed, the last piece is the ρ-invariant remainder, so it is fixed too.
- So for m = 2, f = 0 and the distance is exactly 2. For m ≥ 3 the distance is m or m − 1.

**Consequences. PROVED** (for hole-free pieces and k ≥ 5):
- (i) **R-dist ⇒ no symmetric union of 2 to 4 pieces, nor of 5 pieces with a fixed piece.**
  So R-sym adds constraints only for unions of 6 or more pieces, or 5 pieces with none fixed.
- (ii) **Plane level.** If a union of m ≤ 4 touching pieces is symmetric, that m-set is a plane witness. So R-sym
  forbidden-adjacency tables for pairs, triples and quads are contained in the R-dist witness tables (round 1's Lemma
  P table and triple table). R-sym adds no new forbidden pair or triple.
- (iii) **R-sym does not imply R-dist.** Per solution, on 2457-B, 1008 solutions have a swap of ≤ 4 pieces and 984
  have a symmetric union, so at least 24 have a swap and no symmetric union. Per set, the H_3 run in §6 has 22
  R-dist-invalid sets and 19 R-sym-invalid sets, so at least 3 sets fail R-dist but pass R-sym (H_2: 2,736 against
  1,368). At the plane level, of the 379 forbidden pairs of size ≤ 7, 178 have no
  touching placement with a symmetric union.
- (iv) **Board-centred complement.** If U is invariant under a rotation ρ of H_4 about the board centre, then so is
  V = H_4 ∖ U. If V has at least 2 pieces, rotating them gives distance |V| − f_V (f_V ≤ 1, and V need not be
  connected). So a set passing R-dist has no centred symmetric union with 2 ≤ k − m ≤ 4, nor with k − m = 5 where V
  has a fixed piece. The case k − m = 1 is different: V is then a single piece fixed by ρ, so rotating gives nothing.
  Instead, a symmetric piece centred on the board makes the other k − 1 pieces a symmetric union, which fails R-sym
  whenever that union is edge-connected.

*Proof.*
- ρ maps one-sided shapes to themselves and U to U, so ρT tiles U and leaves the rest of S alone. The placements that
  change are exactly those with ρP ≠ P.
- Hole-free pieces satisfy f ≤ 1 by Corollary E1. For f ≠ m − 1: if m − 1 pieces are fixed, their union W is
  ρ-invariant, so U ∖ W is ρ-invariant as well.
- (i) and (ii) follow because the distance is at most 4, and ρT shares the rest of S whenever k > m.
- (iv) is the same argument applied to V. ∎

**Search, pair level (`pairs.ts`).** The script runs every edge-touching, non-overlapping relative placement of every
pair of distinct one-sided shapes.

| shapes | pairs | forbidden (pair witness) | with a symmetric union | symmetric but not a witness |
|---|---|---|---|---|
| size ≤ 7 (74 shapes) | 2,701 | 379 (matches round 1) | 201 | **0** |
| size ≤ 8 (194 shapes) | 18,721 | 1,165 (matches round 1) | 656 | **0** |

Folds of the symmetric pairs at size ≤ 8 (the number of pairs with each set of folds):
- 2-fold only: 587
- 3-fold only: 61
- 6-fold only: 1
- 2-fold and 6-fold: 1
- 2-fold and 3-fold: 6

The per-size breakdown is in `pairs8.txt`. Two examples:
- Size 6 with size 8: 297 of the 299 forbidden pairs have a symmetric union.
- Size 5 with size 6: none of the 36 forbidden pairs does.

**Mirror pairs. SEARCH.** No mirror pair {P, P′} of size ≤ 8 has a symmetric touching union. At size ≤ 7 this also
follows from (ii) plus round 1's table: {5.6, 5.7} is the only forbidden mirror pair, and it has no symmetric union.

**Search, the saved sets (`symstats.ts`).** The script lists every symmetric connected union in every solution.

| set | solutions with a symmetric union | unions by (m, fold, f) | distance m − f |
|---|---|---|---|
| 2457-B | 984 / 1134 | (4, 6-fold, 0): 1836; (4, 2-fold, 0): 96; (5, 2-fold, 0): 12; (8, 2-fold, 0): 864 | 4, 4, 5, 8 |
| 126 | 12 / 54 | (7, 2-fold, 0): 12 | 7 |
| 30 | 0 / 12 | none | |

2457-B's 6-fold unions have 4 pieces; the one inspected is a sub-hexagon H_2 (24 cells). By SD, rotating such a union
by 60° gives a swap of exactly 4 pieces, so these unions explain some of 2457-B's distance-4 failures. They do not
explain all of them: at least 24 solutions have a 4-swap and no symmetric union. The share of distance-4 pairs that
come from rotation was not measured. The 126 set's smallest symmetric
union has 7 pieces, consistent with its passing R-dist at minimum distance 6.

*Saves:*
- Run R-sym first. At 0.04 ms per solution it is about 20 times cheaper than R-dist, and every symmetric union of up
  to 4 pieces it finds is also an R-dist failure.
- Pair and triple tables need no R-sym column.
- A search that already enforces R-dist only has to look for symmetric unions of 5 or more pieces.

---

## 4. The exact fast R-sym checker

### Theorem SY: the centre sweep with closures. PROVED

Fix a solution S and a rotation ρ: either 180° about a vertex or edge midpoint, or 120° about a vertex or cell
centroid, among those that map some piece of S into H_4. On H_4 there are 338 such maps in total.

**Definitions.**
- A piece P is **live** if ρ(P) ⊆ H_4.
- succ(P) is the set of S-pieces that ρ(P) meets.
- Repeatedly delete every live piece whose succ contains a non-live piece.

**Claims.**
1. A union U of pieces satisfies ρU = U iff every P ∈ U is live and succ(P) ⊆ U.
2. The ρ-closed sets are exactly the unions of the closures cl(P), where cl(P) is the least closed set containing P.
3. S violates R-sym iff, for some ρ, some union of closures with 2 ≤ |U| ≤ k − 1 is edge-connected.

**Proof.**
1. (⇒) ρU = U ⊆ H_4, so each P ∈ U is live. Also ρ(P) ⊆ U, so the pieces it meets are in U. (⇐) Suppose every
   P ∈ U is live and succ(P) ⊆ U. Then ρ(P) is covered by pieces of U, so ρU ⊆ U. ρ is a bijection on cells and
   |ρU| = |U|, so ρU = U. The pruning is sound, because a piece that reaches a dead piece is in no closed set.
2. Closed sets are closed under union, and every closed set is the union of the closures of its members.
3. Checking 180° and 120° suffices. A 60°-invariant set is invariant under its square (120°) and its cube (180°).
   Every rotation of the triangular lattice is centred at a vertex (60°, 120° or 180°), a cell centroid (120°) or an
   edge midpoint (180°). ∎

**Cost.** About 2 of the 338 maps survive the live-piece pruning per solution, so the family of closed sets is tiny.
The benchmark is in §2: 0.03 to 0.05 ms per solution, 0 mismatches against brute-force BFS over connected subsets.

**Necessary conditions not yet used in code. PROVED.**
- A 2-fold or 6-fold invariant union has equal numbers of up and down cells, because 180° swaps the two types.
- A 3-fold union about a vertex has up and down counts both ≡ 0 (mod 3).
- A 3-fold union about a cell centroid has counts ≡ (1, 0) or (0, 1) (mod 3) if it contains the centre cell, and
  ≡ (0, 0) if it does not (for example a ring of pieces around a 3-fold piece on the centre cell). Only the centre cell is fixed.
- An off-centre union satisfies U ⊆ H_4 ∩ ρ^{−1}(H_4).

These could prune centres during a search. They are unnecessary for the per-solution check.

---

## 5. How the two rules relate

| claim | status |
|---|---|
| R-dist ⇒ no symmetric union of 2 to 4 pieces (hole-free pieces) | PROVED (SD i) |
| R-dist ⇒ no symmetric union of 5 pieces with one fixed piece | PROVED (SD i) |
| R-dist ⇒ no board-centred symmetric union whose complement has 2 to 4 pieces | PROVED (SD iv) |
| R-sym ⇒ R-dist | false: at least 3 H_3 sets fail R-dist and pass R-sym; at least 24 2457-B solutions have a 4-swap and no symmetric union (SD iii) |
| R-dist ⇒ R-sym | false: the 126 set passes R-dist (minimum distance 6) but has a 2-fold union of 7 pieces |
| R-sym pair and triple tables ⊆ R-dist tables | PROVED (SD ii); SEARCH confirms at the pair level, size ≤ 8 |

---

## 6. Validation of the checkers on random sets. SEARCH (`validate.ts`)

The sets are random distinct-piece sets:
- piece sizes 2–6 on H_2 and 2–7 on H_3;
- total area 6n²;
- k ≥ 5;
- the raw solution enumeration is capped at 3000.

For each solution the script compares:
- fast R-dist against lift-all, and against pairwise distance when the enumeration is complete;
- the L4 block lemma directly: every Q with 3 or more components, or 2 components failing the area filter, that has
  an all-move refill must contain a smaller swap that passes the filter;
- fast R-sym against brute force;
- SD: every symmetric union of up to 4 pieces must come with an R-dist hit.

| board | seed, time | sets / with solutions | solutions | R-dist hits (2-component) | mismatches: lift-all, pairwise | L4 tests (violations) | R-sym hits | R-sym mismatches | SD violations |
|---|---|---|---|---|---|---|---|---|---|
| H_2 | 1, 100 s | 10,947 / 3,651 | 194,352 | 188,862 (66) | 0, 0 | 3,057,780 (0) | 106,854 | 0 | 0 |
| H_3 | 7, 158 s | 49 / 30 | 9,048 | 7,952 (1,459) | 0, 0 | 2,592,855 (0; 294 were two independent swaps, each containing a smaller swap) | 4,571 | 0 | 0 |

In the H_3 run, 29 of the 30 sets with solutions had complete enumerations, so the pairwise reference applies to
them.

---

## 7. Scripts (`round2/scripts/local/`, run from the repo root)

| script | purpose |
|---|---|
| `lib.ts` | board context, raw solutions, meet masks, `allMoveRefill`, `rdistLocal` (C4), `tradeAreaOk`, `rsymLocal` (SY) |
| `ref.ts` | definition-level references: lift-all, pairwise distance, brute R-sym, all symmetric unions |
| `bench.mts [--fast-only]` | the §2 benchmark on the saved Session 2 sets; uses `sets.json`, or fetches from the dev server if it is missing |
| `validate.ts n seconds seed` | the §6 random-set validation |
| `trades.ts n seconds seed` | classifies the L4 two-block types and counts trade-only solutions and wrong set-level verdicts |
| `pairs.ts MAX [--list]` | the §3 pair table: symmetric touching unions against pair witnesses, plus mirror pairs (`pairs8.txt`) |
| `symstats.ts` | the §3 table of symmetric unions in the saved sets |
| `holes.ts N` | the smallest polyiamond with a hole (Lemma E) |

## 8. Open items

- **CONJECTURE.** In any set, a solution with only trade swaps has a sibling solution with a connected swap, so
  trades never decide a set's verdict. The only evidence is 0 counterexamples among the 60 H_3 sets that have a trade-only solution. It does not
  matter in practice, because the checker handles trades exactly.
- **R-sym pruning inside the solver.** SD and the parity conditions in §4 limit symmetric unions in a set that
  passes R-dist to at least 5 pieces, with prescribed up/down counts. No partial-tiling prune has been built from
  this yet.
- **Pieces of size ≥ 12 with holes.** SD's bound f ≤ 1 needs hole-free pieces. The only holed shape at size 12 is the
  ring, which is 3-fold symmetric about its enclosed triangle. A set containing it would need f counted directly. The
  checker itself does not depend on f.
- **D13 with large pieces.** This type needs a piece of size ≥ 9 and has not been observed. The checker covers it
  anyway, because the area filter admits it.
