# Phase 1 lemmas: the structure of ≤3-piece witnesses

Session 2, witness track. Rules are the settled ones in `naive-search-brief.md`: one-sided pieces, rotation only,
each shape at most once, and **reading C**. Under reading C a set is valid iff no two of its H_4 solutions differ by
moving 1 to 3 pieces (a disconnected moved region with pieces trading between its parts still counts).

Status labels used below:
- **PROVED**: a hand proof is given.
- **VERIFIED**: a finite statement checked exhaustively by computer, with an independent cross-check.
- **CONJECTURE**: supported by search only.
- **WILD**: an idea, not yet tested.

Scripts live in the session scratchpad (`agent-witness/`). None of them are in the repo, and no repo file was edited.

## 0. The rule change, and what survives from the plane analysis

This work started under reading A (witnesses anywhere in the plane). Tanner then settled on **reading C**. Three
things carry over:

- A plane witness that fits inside a solution is exactly a swap. So the plane tables are a **sufficient** condition:
  plane-valid ⇒ valid. They are no longer the definition.
- The structure lemmas (W1, W2, P, T, I) are statements about *any* region tiled twice, holes included. So they apply
  unchanged to the hole left by lifting pieces out of a solution. That is where they now matter most.
- The tables also act as a **filter** (Lemma C2): only plane-forbidden clusters can ever swap.

Terms used below. A **witness** is (R, T1, T2): two different tilings of a region R by the same set Q of distinct
pieces, each used once. A **placement** is a piece together with the cells it covers. Pieces are distinct one-sided
shapes, so a cell set determines its piece, and a tiling is just a partition of R.

## 1. Minimal witnesses

### Lemma W1: minimal witnesses share nothing. PROVED

Let (R, T1, T2) be a witness on m pieces with m minimal among the witnesses on subsets of Q. Then:
- (a) m ≥ 2;
- (b) T1 and T2 share no placement;
- (c) every piece occupies different cells in T1 and T2.

*Proof.* (a) One piece can tile only its own cell set, which gives a single partition. (b) Suppose a placement p is
in both tilings. Remove it. What remains is R∖p, tiled by T1∖{p} and T2∖{p}, using the same m−1 pieces. These two
tilings differ because T1 ≠ T2. That is a witness on fewer pieces, a contradiction. (c) follows from (b): each piece
appears once in each tiling, and a piece is identified by its cells. ∎

*Saves:* every table needs only minimal witnesses (triples are skipped when they contain a forbidden pair), and the search never branches on keeping a placement.

**Under reading C.** Suppose S′ ≠ S differ in at most 3 placements and share at least one. Let Q be the pieces that
moved. Then (H_Q, S|Q, S′|Q) is a witness with |Q| ≤ 3, where H_Q is the hole those pieces leave. Conversely, a hole
H_Q with a second tiling gives a solution S′ at distance |Q| from S. So:

> **Corollary C0.** For k ≥ 4, a set is valid iff no raw solution S has a set Q of 2 or 3 of its placements whose
> hole H_Q has a second tiling by Q. Distance-1 swaps are impossible by (a). It is enough to look for refills that
> move every lifted piece.

The k ≤ 3 exemption (S and S′ sharing nothing) only matters for sets of 3 or fewer pieces. It is irrelevant to H_4
unless every piece is huge.

### Lemma W2: block decomposition. PROVED

Take a minimal witness. Form the **overlap graph**: one vertex per placement in T1 ∪ T2, and an edge between a
T1-placement and a T2-placement when they share a cell. Each connected component (**block**) covers a region K_j that
is tiled both by its T1-placements and by its T2-placements. For m ≤ 3 distinct pieces, exactly one of these holds:

1. **Interlocked**: there is one block. R is then connected, because pieces are connected and overlapping pieces
   share cells.
2. **Trading**: there are two blocks. One is a single placement of a piece C. The other holds the two remaining
   pieces A and B. One tiling has C on K_1 and A, B on K_2; the other tiling has the reverse. So **C ≅ A ⊔ B**: C's
   shape is tileable by A and B with rotation only.

*Proof.* If a block uses the same piece set in both tilings, then either its two tilings agree, which means a shared
placement and contradicts W1(b), or they differ, which gives a witness on a proper subset and contradicts minimality.
The only exception is a block that holds all the pieces, which is case 1. So, in any multi-block case, every block
has different piece sets in T1 and T2 but the same area. Now count blocks with m ≤ 3:

- With 3 blocks, each block holds one piece per tiling. Then {X} vs {Y} on the same cells forces X ≅ Y, which
  contradicts the pieces being distinct.
- With 2 blocks, the per-block splits are {A} vs {B}, which is impossible as above, or {A,B} vs {A,C}. In that case
  the other block is {C} vs {B}, which forces B ≅ C, impossible. Or the split is {C} vs {A,B}, which is case 2. ∎

*Saves:* it removes disconnected regions from the search entirely (they reduce to a millisecond C = A ⊔ B tiling test) and makes the triple search a local growth from one fixed piece.

**Under reading C** (this is the locality lemma):

> **Corollary C1.** In a solution S, a 2-piece swap needs the two placements to be **edge-adjacent**. A 3-piece swap
> needs either (i) the three placements to induce a **connected** subgraph of S's adjacency graph, or (ii) a
> **trade**: the set contains C, A, B with C ≅ A ⊔ B, and in S the cells A1 ∪ B1 form a copy of C. Trades are a
> set-level property that is cheap to precompute.

The handoff's subtlety ("pieces trading between components") is now settled: for ≤3 distinct pieces, trading is
*only* the C = A ⊔ B pattern.

**Observation. VERIFIED to size 7.** All 164 trading triples up to size 7 already contain a plane-forbidden pair.
In 156 of them that pair is {A,C} or {B,C}. So trading never adds a *new* forbidden triple to the plane tables at
size ≤ 7. On the board (reading C) a trade is a separate check, because the pair witness may not fit in the solution.
Whether trading always implies a plane-forbidden pair is a CONJECTURE.

## 2. Pairs

### Lemma P: the pair swap characterization. PROVED

Let |A| ≤ |B|. The pair {A,B} has a witness iff there are:
- a placement B1, and a second placement B2 = g·B1 with g a rotation plus translation and B2 ≠ B1;
- a placement A1 of A that is disjoint from B1 and meets B2 in exactly X := B2 ∖ B1;
- such that, with Z := A1 ∖ X and Y := B1 ∖ B2, the set **Y ∪ Z is a copy of A**.

The witness is then R = A1 ⊔ B1 = A2 ⊔ B2, with A1 = X ∪ Z and A2 = Y ∪ Z.

*Proof.* (⇒) Set Z = R ∖ (B1 ∪ B2). Then A1 = R ∖ B1 = X ∪ Z and A2 = R ∖ B2 = Y ∪ Z. (⇐) Direct check. ∎

**Overlap identity.** |B1 ∩ B2| = |B| − |A| + |A1 ∩ A2|.

*Proof.* B1 ∩ A2 = A2 ∖ A1, because A2 lies in R = A1 ⊔ B1. So |B1 ∩ B2| = |B| − (|A| − |A1 ∩ A2|). ∎

So **the larger piece always overlaps itself**. If |A| = |B| and both pieces had disjoint placements, then
B1 ⊆ A2 and B2 ⊆ A1, so A ≅ B. This lets the test root on overlapping pairs (B1, gB1): fewer than 6·|B|² of
them. It also gives the **displacement bound**: {A,B} is compatible whenever
|A| < d(B) := min over g with g·B ≠ B and g·B ∩ B ≠ ∅ of |g·B ∖ B|.

**Cost.** The test is O(36·|A|²·|B|²) per pair, polynomial and with no region enumeration. That matters for the
few-big-pieces regime, where the naive method is unbounded.

**Measured.** All 2,701 pairs of size ≤ 7 take 1.2 s and agree exactly with two other methods: the
simultaneous-growth search (§4) and a naive region enumeration. **379 pairs are forbidden.** The simultaneous search
was cross-checked against naive enumeration on all pairs of size ≤ 6 (127 forbidden) and ≤ 7 (379), with zero
disagreements.

### Lemma T: translations displace at least 3 cells. PROVED

Let B be a polyiamond with |B| ≥ 3, and let v ≠ 0 be a lattice translation. Then |B ∖ (B+v)| ≥ 3, unless B is a
straight bar and v is one unit step along it. In that case the value is 2.

*Proof.*
1. Partition the cells into **v-chains** c + ℤv. All cells in one chain have the same type (up or down).
   |B ∖ (B+v)| counts the maximal runs of B along the chains, so it is at least the number of chains B meets.
2. Suppose the value is ≤ 2. B contains both types (|B| ≥ 2 and B is connected), so it meets exactly one up-chain
   and one down-chain, with one run each.
3. The three down-neighbours of an up cell are pairwise one unit step apart. So two of them can lie in one v-chain
   only if v is that unit step. That makes both chains the same unit strip, so B is a bar.
4. Otherwise every cell has at most one neighbour in the other chain. Then B's adjacency graph is a matching, and a
   connected B has at most 2 cells. ∎

*Saves:* with Lemma P, translations are dead for any partner of size ≤ 2 except bars. So lozenge clashes reduce to
rotations, and for odd pieces (Lemma I) to ±120° turns: a handful of motions per shape.

### Lemma I: imbalance with signs. PROVED

A 60° rotation swaps up and down cells. So a placed piece contributes ε·imb(P) to the up-minus-down count, where
ε = +1 for rotations by multiples of 120° and −1 otherwise. A witness covers the same region twice, so
Σ ε_i(T1)·imb_i = Σ ε_i(T2)·imb_i. For a pair this forces:

- if imb(A) ≠ imb(B), every piece with nonzero imbalance moves by a multiple of 120° (a translation or ±120°);
- if imb(A) = 0, then B moves by a multiple of 120° (provided imb(B) ≠ 0).

This halves the motions to test whenever the imbalances differ. It explains part of the size-parity pattern. For
example, the lozenge (imbalance 0) against any odd-size piece (imbalance ≠ 0) forbids the 180° turn, which is the
cheap near-symmetry that makes most hexiamonds clash with L. For pairs with equal imbalance (most 5–7 pairs are
1 vs 1) the lemma allows odd turns, provided both pieces flip parity together.

**Side note: stale doc.** The handoff says "the imbalances of the chosen pieces must sum to 0". It must be **signed**:
there must exist signs ε_i with Σ ε_i·imb_i = 0. The code (`research/core/ratchet.ts:39`) already does this
correctly; only the prose is loose.

*Saves:* half the orientation branches in pair and triple searches (leaf parity check), at no cost.

### Pair table, size ≤ 7 (plane level, sufficient only)

Forbidden / total, by the two sizes:

| sizes | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|
| 2 | – | 1/1 | 3/4 | 3/6 | 15/19 | 2/43 |
| 3 | | – | 4/4 | 6/6 | 9/19 | 33/43 |
| 4 | | | 0/6 | 14/24 | 31/76 | 1/172 |
| 5 | | | | 1/15 | 36/114 | 107/258 |
| 6 | | | | | 4/171 | 109/817 |
| 7 | | | | | | 0/903 |

Equal-size pairs are rarely forbidden: 0/6, 1/15, 4/171 and 0/903. **VERIFIED (exhaustive):** no two distinct
heptiamonds form a pair witness, and no two tetriamonds do. The general equal-size claim is false (one pentiamond
pair and four hexiamond pairs are forbidden). A hand proof for heptiamonds is open. A plausible route: Lemma P with
|A| = |B| makes both pieces displace by the same |X|, and Lemma I removes odd rotations when the imbalances differ.

## 3. Small pieces and mirror pairs (plane level)

### Lozenge L (size 2)

**Lemma L. PROVED** (as a specialization of Lemma P). {L, B} is forbidden iff B has two placements B1 ≠ B2 of one
of these two kinds:
- **(pivot)** B2 = B1 − y + x, where x and y are two neighbours of a cell z outside B1 ∪ B2;
- **(slide)** B2 = B1 − Y + X, where X and Y are both lozenges.

When imb(B) ≠ 0, B2 = g·B1 with g a multiple of 120° (Lemma I).

**Heptiamonds. PROVED for translations, VERIFIED for ±120° rotations.**
- Translations: Lemma T says only the 7-bar (7.61) can displace by ≤ 2 cells, and its unit slide is a lozenge slide.
- ±120° rotations: the finite Lemma-P check leaves exactly one more, 7.31. This is the one heptiamond with
  imbalance 3: two down cells sharing an up neighbour.

So **L is compatible with 41 of the 43 heptiamonds**.

**Full row, VERIFIED.** L is compatible with:
- 4.2 (the 3-fold tetriamond);
- 5.6′, 5.7′ (a mirror pair) and 5.11;
- 6.16, 6.28′, 6.29′ and 6.30 (the hexagon);
- all heptiamonds except 7.31 and 7.61.

It clashes with the triamond, 3 of 4 tetriamonds, 3 of 6 pentiamonds and 15 of 19 hexiamonds.

### Triamond T (size 3)

**VERIFIED.** T clashes with every piece of size 2, 4 and 5. It is compatible with exactly:
- 10 hexiamonds: 6.16–6.22, 6.28, 6.29 and 6.30, all with imbalance 0;
- 10 heptiamonds: 7.37, 7.38, 7.41, 7.42, 7.47, 7.48, 7.55, 7.56, 7.59 and 7.60.

Lemma P applies with |X| ≤ 3. The hand proof of the full row is open; the finite check is exhaustive.

**Consequence for the many-pieces end (plane level).**
- L and T cannot both be in a plane-valid set.
- A plane-valid set containing T has no pieces of size 4 or 5.
- A plane-valid set containing L has at most 1 tetriamond (4.2) and at most 2 pentiamonds: from 5.6, 5.7 and 5.11, but {5.6, 5.7} is itself forbidden.

Under reading C this is only the safe side. The board may still allow clashing pairs if they never touch in any
solution.

### Mirror pairs {P, P′}. REFUTED (handoff suspicion)

Of the 29 chiral pairs of size ≤ 7, **only {5.6, 5.7} is forbidden**. Many chiral pieces with straight edges are
compatible with their mirror, for example 6.21 and 7.62.

Why the obvious construction fails: put P and σP (its mirror across an edge line ℓ) side by side. Reflecting across ℓ
maps that tiling to itself, so it gives no second tiling. A second tiling needs R = P ∪ σP to have a further symmetry.

**The general symmetric-region lemma. PROVED.** If a region tiled by Q has a nontrivial rotational symmetry ρ that
does not fix every placement, then ρ(T) is a second tiling. Rotations are legal moves, so this is a witness. A
reflection gives a witness only when Q is closed under mirroring.

## 4. Triples: simultaneous two-tiling growth

**Algorithm.** The search is complete for interlocked witnesses by W2.
1. Fix the largest piece's T1 placement at the origin in orientation 0. A global rotation and translation can
   always bring it there.
2. Repeat: take the cells covered by exactly one tiling. Each such cell must be covered by an unused piece in the
   *other* tiling. Branch on the cell with the fewest options (DLX-style).
3. Forbid re-using the same piece's placement from the other tiling, by W1.
4. Prune when the remaining area is smaller than the uncovered cells. If a tiling has one piece left, that piece must
   cover all of its missing cells.
5. If the two tilings agree before all pieces are placed, prune. By W2 this is not an interlocked witness, and trades
   are tested separately.

The search never enumerates regions.

**Validation.** v1 agrees with a naive 3-piece region enumeration plus the trade test on all 220 triples of size ≤ 5. The optimized v2, which produced the size-7 table, agrees with v1 on all 1,933 size-≤ 6 candidates (453 forbidden, 0 mismatches). The size-7 table has no independent check beyond that.

**Cost, measured:**

| sizes | candidate triples (no forbidden pair) | minimal forbidden | wall time |
|---|---|---|---|
| ≤ 5 | 37 | 16 | 2 s |
| ≤ 6 | 1,933 | 453 | 150 s (unoptimized v1) |
| ≤ 7 | 43,194 | 6,696 (15.5%; all interlocked, 0 trade-only) | 5.6 min on 6 cores (33 core-min; 3.5·10^8 nodes, v2) |

That is about 8,000 nodes per triple. The naive method needs about 2·10^5 to 10^6 region exact-covers per triple.

**Refuted shortcut.** "Some piece overlaps itself in every minimal triple witness" is false: 135 of the 453 size-≤ 6
witnesses found have no self-overlapping piece. So Lemma P's rooting does not extend to triples. The overlap identity
only gives |C1 ∩ C2| ≥ |C| − |A| − |B|.

## 5. Reading C: the per-solution checker

### Lemma C2: the local checker is complete. PROVED (from C0, C1)

For k ≥ 4, a set is invalid iff some raw solution S contains one of:
- an edge-adjacent pair,
- a connected triple, or
- a trade triple from the set-level list,

whose hole has ≥ 2 tilings by its own pieces. Moreover, only clusters that are **plane-forbidden** need testing,
because a hole with two tilings is itself a plane witness.

*Proof.* Combine C0 with C1. The filter holds because a hole witness is a plane witness for those pieces. ∎

The checker also catches distance-≤ 3 pairs between symmetric images (S′ = ρS), because S′ is just another refill of
a hole in S.

**VERIFIED against ground truth.** Ground truth here is every raw solution, compared pairwise for distance 1 to 3
with at least one shared placement. On random distinct-piece sets (sizes 2–7):

| board | sets with solutions | raw solutions | ground-truth invalid | local checker agrees | with plane-pair filter |
|---|---|---|---|---|---|
| H_2 | 43 | 780 | 21 | 43/43 | 43/43 |
| H_3 (run 1, pair filter only) | 229 | 46,134 | 171 | 229/229 | 229/229 |
| H_3 (run 2, pair + triple filter) | 239 | 48,822 | 178 | 239/239 | 239/239 |

With both plane tables as the filter, run 2 tested 24,248 holes instead of 49,940, about half.

**Cost per solution on H_4 (k ≤ 19).** The adjacency graph of S is planar.
- There are ≤ 3k − 6 = 51 adjacent pairs.
- There are ≤ Σ C(deg, 2), about 200, connected triples.
- Plus the few trades.
- Each hole test is about 13 µs, measured on 18-cell triple holes.

That gives **≤ 3 ms a solution (estimate; not yet run on H_4)**, against 1,140 lifts (C(19,2) + C(19,3)) for "lift every ≤ 3 pieces". With early
abort, an invalid set stops at its first swappable solution. (The H_3 hole totals above are summed over sets, and are not a per-solution rate.)

**The board relaxes the plane tables a lot.** Every one of these random sets had a plane-forbidden pair. On the
board, 22 of 43 (H_2), 58 of 229 (H_3, run 1) and 61 of 239 (H_3, run 2) of those sets were nevertheless valid. Plane-forbidden pairs that never
touch in any solution are harmless. **So do not prune Phase 2 by the plane graph: that would discard valid sets.** (Evidence: random sets on H_2 and H_3. The H_4 rate is unmeasured, but one counterexample is enough to make the pruning unsound.)
Use the plane tables only (a) to certify validity without solving, when a set is plane-valid, and (b) as the filter
inside the checker.

### Can the board rule a swap out a priori? Mostly no. ARGUMENT, not a proof

A swap is internal to its hole. Once the hole H_Q occurs in a solution, the boundary plays no further part. So the
board can only stop a plane witness by making its region **unembeddable**: no placement of R in H_4 with a tileable
complement. Every pair or triple witness here has at most 21 cells and fits in H_4 in many positions. So harmlessness
is a **set-level** fact (does any solution contain the cluster?), not a shape-level one. Shape-level kills exist only
in corner cases, for example a witness region whose embedding always isolates a single triangle, which rule 1 cannot
fill. These are not worth tabulating. *Status:* this is a heuristic argument. Nothing here proves that a given witness region can occur in some H_4 tiling. Whether a cluster occurs is exactly what the per-set checker decides.

## 6. Wild ideas (labelled; untested unless stated)

1. **WILD: existence mode in the solver.** During Phase-3 enumeration, run the C2 test as each piece is placed. Once a
   partial tiling contains a swappable cluster, any completion makes the set invalid. So switch that subtree from
   counting to "find one completion", and abort the set on success. Invalid sets then cost one solution, not a full
   count.
2. **WILD: rigidity as a design target.** A valid set with u ≥ 2 needs every solution rigid at radius 3, with
   solutions differing by ≥ 4-piece moves. W2 is proved only for m ≤ 3. Extending it to m = 4 (where more trade patterns exist, e.g. {A,B} ↔ {C,D}) is open. Cataloguing 4-piece witnesses whose 2- and 3-sub-clusters are all rigid would turn u
   into design (agenda item 4). Lemma P's style of rooting (fix the self-overlapping largest piece) is the natural
   start for that catalogue.
3. **WILD: rotation-symmetric holes.** By the symmetric-region lemma, any 2- or 3-cluster in a solution whose union is
   2- or 3-fold symmetric, with the cluster not fixed by the symmetry, is a swap. This is a 0-cost pre-test, since
   it needs only the union's symmetry.

## 7. Revised Phase-1 plan and cost

The naive plan was plane pair and triple tables by region enumeration: about 10^10–10^11 region exact-covers at
size ≤ 7, 10^12+ at size 8, and unbounded beyond. Under reading C those tables are not even the definition of
validity.

**Revised plan:**

| step | what | cost |
|---|---|---|
| 1 | Pair table by **Lemma P**: polynomial, any size | 1.2 s at size ≤ 7. Size 8 measured: 11 s for 18,721 pairs, 1,165 forbidden. Size 9+ is still polynomial. |
| 2 | *(Optional)* triple table by simultaneous growth, used only as a validity certificate and as the C2 filter | 33 core-minutes at size ≤ 7 (done: 6,696 minimal forbidden triples).  Size 8 (~1.2 M raw triples) would be roughly 15–30 core-hours, so skip it unless needed. Not needed for correctness, and only worth extending past size 7 if the certificate saves solves. |
| 3 | Trade list: (A, B, C) with C ≅ A ⊔ B, by tiling the shape C with A and B | Milliseconds |
| 4 | **Per-set validity = C2 local checker** on the solutions Phase 3 enumerates anyway, with early abort | ≤ 3 ms a solution (estimate), with early abort on invalid sets |
| 5 | Plane-valid sets (independent in the pair graph and triple hypergraph) are certified valid with no checker run | 0 |

**Total.** Phase 1 as a separate stage shrinks from 10^10–10^11 region checks to **under a minute of tables plus
at most a few ms per enumerated solution**. Validity checking is no longer a bottleneck. The remaining cost is
Phase-3 enumeration, which idea 1 attacks for invalid sets.

**What not to do:** do not prune Phase-2 subsets by the plane forbidden graph under reading C. On H_3, 25% of the
plane-invalid sets were valid.

**Open items:**
- A hand proof of the triamond row and of the ±120° part of the lozenge row.
- The conjecture that no two heptiamonds form a pair witness.
- The conjecture that trading always implies a plane-forbidden pair.
- Running C2 on real H_4 candidate sets once Phase 3 produces them.
