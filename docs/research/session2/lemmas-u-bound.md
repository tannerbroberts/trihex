# Session 2, Phase 3: bounding u and designing for it

Author: ubound sub-agent, 2026-12-12. Scope: Phase 3 of `naive-search-brief.md`: count and bound u, and build sets
with large k × u by design rather than blind search.

All rules are as settled at the top of `naive-search-brief.md`: one-sided pieces, rotation-only play, reading C
(only swaps inside H_4 solutions count), u counted up to the symmetries that map the set to itself.

**Labels.** **[proved]** means there is a complete argument here. **[search]** means the claim is supported by computation
only. **[conjecture]** means it is open. **[wild]** marks an idea not yet tested.

**Headline**
- **Best construction: k = 13, u = 189, k × u = 2457.** Verified exactly by full raw enumeration and pairwise distances
  (piece list and verification numbers in section 6).
- That is 129× the best a u = 1 set can score (≤ 19).
- **k ≤ 5 can be discarded** given this construction (proved; for k = 5 there is one small caveat).
- No useful closed-form cap on k × u for k ≥ 6 is proved.

---

## 0. Restating validity so it can be computed

Write a solution as S = (p_1, …, p_k), where p_i is the placement of piece i. Each piece is used exactly once, so
d(S, S′) = #{i : p_i ≠ p′_i} is a Hamming distance on k coordinates.

**Validity [definition, settled].** For every pair of distinct raw solutions, d(S, S′) ≥ 4 or S ∩ S′ = ∅. (S ∩ S′ = ∅
means d = k, so for k ≥ 4 the condition is just d ≥ 4.)

**L-rigid (validity ⇔ every solution is 3-rigid) [proved].**
- Call a solution S *3-rigid* if, for every set I of at most 3 pieces with |I| < k, lifting the placements {p_i : i ∈ I}
  leaves a hole that the pieces in I fill in exactly one way.
- The set is valid ⇔ every raw solution is 3-rigid.
- Proof: a second filling of the hole gives S′ with 1 ≤ d(S, S′) ≤ |I| ≤ 3 and S ∩ S′ ⊇ the other k − |I| ≥ 1
  placements. Conversely, a violating pair S, S′ makes I = {i : p_i ≠ p′_i} a hole with two fillings.
- The property is invariant under the symmetries that map the set to itself (those that define u), so checking **one representative per orbit** suffices.
- Cost: C(k,1) + C(k,2) + C(k,3) tiny exact covers per representative, which is 377 for k = 13.

**Early abort [search].** Stop the solution count at the first representative that is not 3-rigid.
- On 40 random two-rotor designs (38 invalid), early abort cut solver nodes to **5.1 %** of a full count (205,229 vs
  4,003,404). It checked 518 solutions instead of 13,683.
- Only 6 of the 38 invalid sets were caught at their *first* solution. Most die a little later, but long before the
  count finishes.
- Script: `abort.ts`.

---

## 1. Distance lemmas (the code view)

The solutions form a code of length k with minimum distance 4. The alphabet at coordinate i is the set of H_4 placements
of piece i. The usual code bounds apply, and the board's geometry makes them sharp at small k.

**L-forced3 (Singleton projection) [proved].**
- Let k ≥ 4. Any placement of k − 3 of the pieces has **at most one** completion to a solution.
- Proof: two completions differ in ≤ 3 coordinates and agree on k − 3 ≥ 1 of them, which violates validity.
- Consequence: raw ≤ min over (k−3)-subsets T of ∏_{i∈T} |pl(P_i)|. This is a true bound but numerically weak.
- *Search use:* this is the real payoff. In a valid set, every search node with k − 3 pieces placed has at most one
  *completed* solution below it. So a counting solver can abort as soon as one such node yields a second complete
  solution; that proves invalidity. (A branch below depth k − 3 is not enough by itself, since branches can dead-end.)
  This is a local form of early abort.

**L-disjoint4 [proved].**
- Let k ≥ 4. Fix placements of any k − 4 pieces. Then the completions are pairwise placement-disjoint: two completions
  that shared a placement would differ in ≤ 3 coordinates.
- So the number of completions is at most min over hole cells c of N_rest(c), where N_rest(c) is the number of
  placements of the 4 remaining pieces that cover c.
- For k = 4, the solutions themselves are pairwise disjoint: raw ≤ min over cells c of N(c).

**L-cover (session-1 lemma) is FALSE under reading C [proved by counterexample].**
- The handoff (`handoff-bounded-witness.md`) still lists "raw ≤ min_c N(c)" as holding in general. It does not.
- The verified 2236 set (section 6) has min_c N(c) = 47 but raw = 1032.
- Its solutions share placements freely: 5,472 solution pairs are at distance exactly 4.
- The bound survives only at depth k − 4, which is L-disjoint4. Script: `lcover.ts`.

**L-corner [proved, and checked by search].**
- H_4 has a two-cell corner rhombus at each of its 6 corners. Each corner cell lies in the extreme lattice strip of
  both boundary lines that meet there.
- Claim: for any orientation of any piece, **at most one translate** lies in H_4 and covers a given corner cell.
- Proof:
  - Translations of the triangular lattice are fixed by their effect on two independent strip coordinates.
  - A placement inside H_4 has strip coordinate ≥ that of the boundary line along each of the two boundary
    directions.
  - If it covers the corner cell, its minimum in both directions equals the corner's strip, which is the extreme value.
  - That fixes both coordinates of the translation.
- Hence N(corner cell) ≤ Σ_i o(P_i) ≤ 6k, where o(P) ∈ {1, 2, 3, 6} is the number of distinct orientations.
- *[search] check:* over all 194 one-sided shapes of size ≤ 8 and all 12 corner cells, the maximum is 1 per orientation
  and ≤ 6 per shape. Script: `corner.ts`.

**Symmetry lemma (Burnside, distinct pieces) [proved].**
- Suppose a board rotation g fixes a raw solution S. All pieces are distinct shapes, so g must map each placement p_i
  to itself. That requires P_i to have g as a rotational symmetry.
- So if **some piece has 6 distinct orientations**, no nontrivial rotation fixes any solution.
- For a set that is not mirror-closed (counted under 6 rotations), this gives **raw = 6u exactly**.
- For a mirror-closed set: u = (raw + Σ over reflections r of Fix(r)) / 12. Reflection-fixed solutions exist only when
  every piece is mirror-symmetric about that axis, or pieces pair up as mirror images across it.
- Mirror-closure roughly halves u for the same raw count. *Design rule: avoid mirror-closed sets.* Being closed under
  mirroring costs a factor of about 2.

**Small-k bounds [proved].** Write Σo = Σ_i o(P_i).
- **k ≤ 3:**
  - All solutions are pairwise disjoint. Each one covers a fixed corner cell with a distinct placement.
  - So raw ≤ Σo ≤ 18, and k·u ≤ 3·18 = **54**.
- **k = 4:**
  - By L-disjoint4 plus L-corner, raw ≤ Σo ≤ 24.
  - If some piece has o = 6, then u = raw/6 ≤ 4 and k·u ≤ 16.
  - Otherwise every o ≤ 3, so raw ≤ 12, u ≤ 12, and k·u ≤ **48**.
- **k = 5:**
  - Branch on the placement of whichever piece covers corner cell c_1: at most Σo ≤ 30 choices.
  - That fixes k − 4 = 1 piece. By L-disjoint4, the completions are pairwise disjoint, so their number is ≤ N_rest(c_2)
    ≤ 24 for any corner cell c_2 the first placement leaves uncovered. So raw ≤ 720.
  - If some piece has o = 6: u ≤ 120 and k·u ≤ 600.
  - Otherwise: raw ≤ 15·12 = 180 and k·u ≤ **900**.
  - *Caveat:* this needs one corner cell to stay uncovered. That fails only if a single placement covers all 12 corner
    cells, i.e. a ring piece of size ≥ 30 or so. Such cases can be handled by direct enumeration (unchecked).
- **k ≥ 6:** the same corner branching gives raw ≤ 24·∏_{r=5}^{k} 6r. That is valid but useless: for k = 6 it is
  about 25,920 raw, which is no cap at all.

**Consequence:** with B = 2457 in hand, **every k ≤ 5 set is dominated** (max 900 < 2457, with the ring caveat at k = 5).
The Phase-3 search can start at k = 6.

**u = 1 domination and thresholds [proved].**
- A set with u = 1 scores k ≤ 19. Any construction with score B makes them all irrelevant.
- More generally, a set with k pieces is only of interest if u ≥ ⌈(B + 1)/k⌉. With B = 2457 that means:

  | k | 6 | 8 | 10 | 12 | 13 | 14 | 16 | 19 |
  |---|---|---|---|---|---|---|---|---|
  | u needed to beat B | 410 | 308 | 246 | 205 | 190 | 176 | 154 | 130 |

- Equivalently, raw ≥ 6 × that for non-mirror-closed sets with an asymmetric piece. A counting solver can stop
  *proving* a set uninteresting only by finishing the count. But it can stop *validating* early (L-rigid abort), and it
  can stop *enumerating* candidates whose raw count stays below the threshold.

**Superset monotonicity is gone [proved by the definition].** Under reading C, adding a piece changes the solution
set completely. Validity of a subset says nothing about a superset, and the other way round. Plane-valid sets (the
reading-A forbidden tables) are still valid, so the tables remain a **sufficient** filter but not a necessary one.

---

## 2. The rotor construction (design for u)

**L-rotor [proved].**
- Let R ⊂ H_4 be a region invariant under a rotation group G of order s, about R's own centre. H_4 itself does not
  need to be invariant under that rotation.
- Suppose a solution S contains a sub-tiling T of R by a set M of pieces, and at least 4 pieces in M have no
  rotational symmetry.
- Then the s sets (S \ T) ∪ gT, for g ∈ G, are s distinct raw solutions. Rotated pieces are legal moves, because play
  is rotation-only.
- Any two of them are at distance ≥ #(asymmetric pieces in M) ≥ 4.
- r rotors on disjoint regions give ∏ s_i raw solutions that are pairwise compatible (distance ≥ 4).
- Up to symmetry this gives u ≥ ∏ s_i / 6, or ∏ s_i / 12 for mirror-closed sets.
- **It does not imply validity.** The frame and the rotors also admit other solutions, and those must be checked
  (section 0).

**L-three-hexagons [proved].**
- At most **3** pairwise-disjoint copies of H_2 (the 24-cell hexagon, the natural 6-fold rotor) fit in H_4.
- Proof:
  - A copy of H_2 inside H_4 has its centre in the hex-norm ball of radius 2.
  - Two translates of a centrally symmetric convex body K have disjoint interiors iff their centres are ≥ 2 apart
    in ‖·‖_K, which is distance ≥ 4 here.
  - So the centres form a set of diameter ≤ 4 whose pairwise distances are ≥ 4, which is an equilateral set.
  - By Petty, an equilateral set in a normed plane has ≤ 4 points, with 4 only for parallelogram norms. So the
    hexagonal norm allows ≤ 3.
- Three is attained, with centres (6,0), (−6,6), (0,−6) in cell coordinates. The leftover cells are three congruent
  8-cell components (script `geo3.ts`).
- **Exhaustive check [proved by finite enumeration]** (`h2pack.ts`):
  - H_2 has 19 lattice translates inside H_4.
  - Exactly **2** of their triples are pairwise disjoint: {(6,0), (−6,6), (0,−6)} and its 60° image
    {(−6,0), (0,6), (6,−6)}.
  - No 4 are pairwise disjoint.
  - So the three-rotor layout is unique up to the 60° rotation, which the corollary below needs.
- **Corollary (three rotors need m ≥ 5 frame pieces) [proved].**
  - The 120° rotation about the board centre maps the three leftover 8-cell components onto each other. So if two of
    them were single pieces, those would be the same one-sided shape, which is not allowed.
  - So at most one component is a single piece, and each of the others needs ≥ 2 pieces: m ≥ 5.
  - This explains why the r = 3, m ∈ {3, 4} generator runs produced nothing. They were killed. r = 3 with m ≥ 5 is
    untested.
- So the designed rotor count is ≤ 6³ = 216 raw-variations from H_2 rotors alone. Smaller rotors (T_4, 16 cells,
  3-fold) can add factors of 3.

**Rotor tables [search].** Script: `partflips.ts`.
- H_2 split into 4 connected parts of sizes 2..10 with distinct one-sided shapes:
  - 172,589 partitions.
  - 21,819 multisets with ≥ 2 tilings, of which 18,652 have all tilings pairwise disjoint.
  - One multiset (sizes 3+6+9+6) has 12 tilings.
- With all four pieces asymmetric and sizes 4..8: 1,595 rotor multisets, none with more than 6 tilings.
- T_4 into 4 parts: 943 partitions; 29 disjoint multisets with 3 tilings and 2 with 6.

**Design trials [search].** Script: `designR.ts`.
- Method: random rotor multisets on the fixed centres, then a random frame of m pieces, then full count plus rigidity
  check.

  | rotors r | frame m | valid / tried | best score |
  |---|---|---|---|
  | 1 | 3 | 8 / 8 | 42 (u = 6)* |
  | 1 | 8 | 8 / 40 | 84 (k = 12, u = 7)* |
  | 1 | 12 | 0 / 40 | n/a |
  | 2 | 3 | 2 / 60 | 957* |
  | 2 | 5 | 1 / 60 | **2236** (k = 13, u = 172) |
  | 2 | 6 | 0 / 47 | n/a |
  | 2 | 7 | 0 / 45 | n/a |
  | 2 | 4 | 0 (early attempts) | n/a |
  | 3 | 3, 4 | impossible (corollary above) | n/a |

- \* These scores come only from the fast checker (`analyse`, L-rigid on orbit reps). They were **not** re-run
  through `verify.ts`. Only 2236 and the two 2457 sets are independently verified.
- Every failure was a 2- or 3-piece swap: either inside the frame, or *across* a rotor boundary where a frame piece
  trades with a rotor piece.
- The 2236 set has u = 172, far above the designed 36 = 6². Most of its solutions are unintended, yet all of them
  are ≥ 4 apart.

**Hill climbing [search].** Script: `hill.ts`.
- Starting from the 2236 set, each move shifts one boundary cell between neighbouring pieces, or splits a piece. A
  move is kept only if the set stays valid and the score does not drop.
- Each of four seeds ran for 10 minutes, about 370–660 candidates. Each logged only 1 to 3 strict score
  improvements; equal-score moves are accepted in between, as a random walk.
- The sample is small, but it suggests local search beats random design per CPU-minute.
- **All four seeds plateaued at exactly 2457**, on two *different* verified sets (seeds 1 and 3 give one, seeds 2 and 4 the other). Both have raw = 1134 and u = 189. That common ceiling hints at a local optimum for this two-rotor family, not a global one. **[search]**

---

## 3. What each lemma saves

| Lemma | Saves | Feeds the search as |
|---|---|---|
| L-rigid + orbit reps | Pairwise check of raw² pairs becomes ~377 tiny covers per orbit rep | The validity checker |
| Early abort | ~95 % of solver nodes on invalid sets (measured) | Stop the count at the first non-rigid rep |
| L-forced3 | Last 3 search levels must be forced; a branch there proves invalidity | A local abort inside the DFS |
| L-disjoint4 / L-corner | All k ≤ 5 sets (all of them) | Start Phase 3 at k = 6 |
| Burnside / asymmetric piece | u = raw/6; no canonicalisation if the symmetry-broken piece has 6 orientations | Run the solver with symmetryBreak on and count once |
| Mirror-closure note | Halves u; avoid in the generator | Generator prior |
| u = 1 domination + threshold table | All u = 1 sets (all of Phase 2's baseline) and low-u sets per k | Prune on a running raw count |
| L-rotor + L-three-hexagons | Replaces blind set enumeration with a design space of ≤ 3 H_2 rotors + frame | The construction generator |

---

## 4. Wild ideas (labelled, untested or barely tested)

- **[wild] Nested rotors.** A concentric H_3 (54 cells) fits in H_4 and could serve as a 6-fold outer rotor
  containing an inner H_2 or T_4 rotor. The outer and inner rotations then multiply. The 8-cell leftover
  components of the three-H_2 layout are too small for a T_4 (16 cells), so nesting needs a different layout.
- **[wild] 12-tiling H_2 rotors.** The 3+6+9+6 multiset tiles H_2 in 12 ways. Its tilings are not related by rotation
  alone, and it contains symmetric parts. If the 12 are pairwise ≥ 4 apart and the pieces stay distinct, one rotor
  could give 12 instead of 6.
- **[wild] Seam factorisation.** If a set's solutions always split H_4 along a fixed seam into independent halves,
  then u ≈ u_left × u_right / symmetry, and validity factors too (a ≤3-swap is local to one half or crosses the seam).
  This would make divide-and-conquer counting exact. The obstacle is that seams are not fixed: the 2236 set's
  unintended solutions cross every candidate seam we looked at.
- **[wild] Partial-rigidity witness prune.** During candidate *generation* (before any solution is known), a partial
  tiling of a region with ≥ 2 fillings by ≤ 3 pieces is a liability only if it can occur inside a full solution. A
  cheap "is this sub-swap extendable?" test could reject frames early.
- **[flag for Tanner] Does the score reward the intended thing?** The best constructions get u from cheap,
  independent rotations of 4-piece hexagons. Every such pair of solutions differs by exactly 4 pieces doing "the same
  thing rotated". If the spirit of "non-trivial differences" excludes this, the objective needs a different u, for
  example counting rotor variants once. Under the rules as written, it is legal.

---

## 5. Revised Phase-3 plan

1. **Drop k ≤ 5** (proved dominated). Drop every u = 1 set (dominated by B).
2. **Generate by design, not by subset enumeration.** Use 1–3 rotor regions (H_2, or T_4) filled from the rotor
   tables, plus a frame. Avoid mirror-closed sets, and include at least one asymmetric piece so that u = raw/6.
3. **Count with symmetry breaking on.** The solver keeps one placement per *rotation* orbit for the first
   single-copy class, the largest piece; it uses `allowedSyms(ROT)`, rotations only. If that piece has 6 orientations
   and the set is not mirror-closed, u = (symmetry-broken count) exactly. Otherwise canonicalise, as `valid.ts`
   already does.
4. **Validate by L-rigid on each solution as it is found.** Abort at the first non-rigid solution, and also as soon
   as a node with k − 3 pieces placed yields a second complete solution (L-forced3).
5. **Prune by threshold:** after validation passes, drop the set if u < ⌈(B+1)/k⌉.
6. **Improve by local search.** Hill-climb on cell-boundary moves and piece splits from the best valid designs. This is
   the best measured return per CPU-minute.
7. **Verify finalists independently:** full raw enumeration without symmetry breaking, then pairwise distance over
   all raw solutions (`verify.ts`).

Cost per candidate: about 5–10 s for a full count at k = 13. An early-aborted invalid candidate costs about 0.5 s.
A 10-minute hill climb measured about 370–660 candidates.

---

## 6. Results

### Best provable bound on k × u

| k | Bound | Status |
|---|---|---|
| ≤ 3 | 54 | proved |
| 4 | 48 (16 if some piece has 6 orientations) | proved |
| 5 | 900 (600 if some piece has 6 orientations) | proved, ring-piece caveat |
| ≥ 6 | none useful (corner branching only) | open |

No proved global upper bound beats the trivial one for k ≥ 6. The open problem is whether k × u is bounded by
something like C·k·6^r with r ≤ 3 rotors, or whether unintended solutions can grow without limit. **[conjecture]**
Valid sets in this rotor-plus-frame family do not get much past u ≈ 200. The evidence is weak:
- All 108 designs that hit the 10⁶-node solver cap were invalid, each with an explicit ≤3-swap found.
- Hill climbing plateaued at u = 189.

Large solution sets seem to bring ≤3-swaps with them, but this is not proved.

### Best construction: k = 13, u = 189, k × u = 2457 [verified]

Pieces, as cell lists in the repo's 3×centroid coordinates (`x,y;x,y;…`, one-sided, translation-normalised). Sizes in
brackets:

```
[5]  1,1;-1,2;-2,4;-4,5;-5,7
[6]  1,1;-1,2;-2,4;1,4;-1,5;-2,7
[6]  1,1;-1,2;-2,4;1,4;-1,5;2,5
[7]  1,1;-1,2;2,2;1,4;-1,5;2,5;-2,7
[6]  1,1;-1,2;-2,4;-4,5;-1,5;-5,7
[5]  1,1;-1,2;-2,4;1,4;-1,5
[6]  1,1;-1,2;2,2;-2,4;1,4;2,5
[7]  1,1;-1,2;-2,4;-1,5;-2,7;1,7;-1,8
[9]  1,1;-1,2;-2,4;-1,5;2,5;-2,7;1,7;-4,8;-1,8
[15] 1,1;-1,2;-2,4;-4,5;-5,7;-7,8;-4,8;-8,10;-5,10;-10,11;-7,11;-11,13;-8,13;-10,14;-11,16
[9]  1,1;-1,2;2,2;-2,4;1,4;-4,5;-1,5;2,5;-5,7
[8]  1,1;4,1;-1,2;2,2;-2,4;1,4;-4,5;-1,5
[7]  1,1;2,2;-2,4;1,4;-4,5;-1,5;2,5
```

- **Verification** (`verify.ts`):
  - Exact enumeration with no symmetry breaking: area 96, **raw = 1134**.
  - Not mirror-closed; no solution is fixed by a rotation; u = 1134/6 = **189**.
  - All C(1134, 2) pairs of raw solutions compared: **minimum distance 4, zero violations**.
  - Distance histogram starts {4: 5496, …} and ends {12: 40896, 13: 493521}.
  - The fast path (`valid.ts`, L-rigid on orbit reps) agrees.
- **Origin:** hill climbing (seeds 1 and 3) from the parent below.
- **A second, different set with the same score is also verified** (seeds 2 and 4; raw 1134, u 189, zero violations).
  It differs from the first in 6 of its 13 pieces. Its pieces:
  ```
  [5]   1,1;-1,2;-2,4;-4,5;-5,7
  [6]   1,1;-1,2;-2,4;1,4;-1,5;-2,7
  [6]   1,1;-1,2;-2,4;1,4;-1,5;2,5
  [7]   1,1;-1,2;2,2;1,4;-1,5;2,5;-2,7
  [6]   1,1;-1,2;-2,4;-4,5;-1,5;-5,7
  [5]   1,1;-1,2;-2,4;1,4;-1,5
  [5]   1,1;-1,2;2,2;1,4;2,5
  [8]   1,1;-1,2;2,2;1,4;2,5;1,7;-1,8;-2,10
  [8]   1,1;-1,2;-2,4;-4,5;-1,5;-2,7;-4,8;-1,8
  [14]  1,1;-1,2;-2,4;-4,5;-5,7;-7,8;-8,10;-5,10;-10,11;-7,11;-11,13;-8,13;-10,14;-11,16
  [8]   1,1;-1,2;2,2;-2,4;1,4;-4,5;-1,5;2,5
  [8]   1,1;4,1;-1,2;2,2;-2,4;1,4;-4,5;-1,5
  [10]  1,1;2,2;-2,4;1,4;-4,5;-1,5;2,5;-5,7;-7,8;-4,8
  ```
- **Parent, also verified: k = 13, u = 172, k × u = 2236.**
  - Two off-centre H_2 rotors plus a 5-piece frame (`best.json`).
  - raw = 1032. Distance histogram {4: 5472, 5: 360, 6: 8922, 7: 948, 8: 49284, 9: 18084, 10: 1704, 11: 16734,
    12: 14364, 13: 416124}. Zero violations.

### Script index (scratchpad, not in the repo)

The scripts live in `/private/tmp/claude-502/s/470044367580/scratchpad/agent-ubound/`. Run them from the repo root with
`npx tsx <path>`.

| Script | Purpose |
|---|---|
| `valid.ts` | L-rigid checker (`analyse`) |
| `verify.ts` | Independent full verification |
| `count.ts` | Exact raw count and u |
| `designR.ts` | Rotor + frame generator |
| `hill.ts` | Local search |
| `partflips.ts` | Rotor tables |
| `corner.ts` | L-corner check |
| `lcover.ts` | L-cover refutation |
| `abort.ts` | Early-abort measurement |
| `geo3.ts` | Three-H_2 layout |
| `h2pack.ts` | Exhaustive H_2 packing check |
| `docsets.ts` | Re-parses the printed piece lists and checks connectivity and distinctness |

The scratchpad is ephemeral. If these tools matter, port `valid.ts` + `verify.ts` + `hill.ts` into `research/`.
