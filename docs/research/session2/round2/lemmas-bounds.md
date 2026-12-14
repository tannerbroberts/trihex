# Round 2: upper bounds under Rule revision 2

Rules (from `naive-search-brief.md`, "Rule revision 2"):
- Board H_4 (96 cells).
- k distinct one-sided pieces of size ≥ 2.
- (R-dist): two solutions that share a placement differ in ≥ 5 placements.
- (R-sym): no edge-connected union of ≥ 2 pieces, other than the board, is rotationally symmetric in any solution.
- Score k·u, where u counts raw solutions up to the board symmetries that preserve the set.

The record to beat is 30 (k = 15, u = 2).

Labels: **PROVED** (complete argument), **SEARCH** (computation, scope stated), **CONJECTURE**.

Notation:
- S is a solution, viewed as a set of k placements.
- d(S, S′) is the number of pieces whose placements differ.
- raw is the number of solutions.
- C6 is the board's rotation group.

Scripts live in `round2/scripts/bounds/`. Run every one from the repo root with `npx tsx`.

## Summary of proved caps

| Regime | Cap | Status |
|---|---|---|
| any k | k ≤ 19 (savings identity, round 1) | PROVED |
| k ≥ 3 | u ≤ raw/6, with equality if the set is not mirror-closed (B3) | PROVED |
| k ≤ 5 | score ≤ k² ≤ 25 < 30 (B6) | PROVED |
| u = 1 | score = k ≤ 19 < 30 (B8) | PROVED |
| beating 30 | needs 6 ≤ k ≤ 19 and u ≥ ⌈31/k⌉, so raw ≥ 6⌈31/k⌉ (B8) | PROVED |
| k = 6 | raw ≤ 1080, u ≤ 180 (B7); no useful cap | PROVED (weak) |
| k = 16..19 | every sampled set is invalid: 31/31, but k = 15 was 0/6 valid too | SEARCH, weak (see S1) |
| per-solution caps | none possible: a clean k = 19 tiling exists (B9) | PROVED (certificate) |

Main conclusion:
- **Proved:** the only regimes that can beat 30 are 6 ≤ k ≤ 19 with u ≥ ⌈31/k⌉.
- **Proved, B9:** inside that window, no argument that looks at one solution at a time can exclude anything. A cap on k = 16..19 must be a set-level argument that shows some re-routing exists.
- **Not done:** that set-level argument was not found.

---

## B0. Monotonicity (PROVED)

**Statement.**
- A set valid under revision 2 is valid under the round-1 rules.
- Equivalently, a set that is invalid in round 1 stays invalid.

**Proof.**
- Round 1 (brief, "What this changes"): solutions "must form a code with minimum distance 4 (counting moved pieces)".
- Revision 2 raises this to "no two of its solutions differ by moving 4 or fewer pieces: minimum distance 5", and adds R-sym.
- The rest of the rules are unchanged.
- So every round-2 constraint implies the matching round-1 constraint.

**Reading of the exemption.**
- The brief's exemption for placement-disjoint solutions is worded for k ≤ 4.
- For k ≥ 5, two placement-disjoint solutions differ in k ≥ 5 pieces anyway, so the wording makes no difference. Every lemma below uses "disjoint solutions never violate R-dist".

**Removes.**
- All round-1 invalidity evidence carries over:
  - every k ≥ 16 sample that tiled was invalid;
  - the k = 17 extremal profile was invalid in 40/40 samples;
  - all 75 hex16 sets that tiled were invalid.
- This is still sampling evidence, not proof.

## B1. Forced-4 (PROVED)

**Statement.** For k ≥ 5, fixing any k−4 placements of a valid set leaves at most one completion.

**Proof.**
- Two different completions are solutions that share the k−4 ≥ 1 fixed placements.
- They differ in at most 4 placements, which violates R-dist.

**Removes.**
- Every branch of a search below depth k−4 has at most one solution.
- Any set with two such solutions is invalid at once.

## B2. Disjoint-5 (PROVED)

**Statement.**
- For k ≥ 6: the completions of any k−5 fixed placements are pairwise disjoint on the 5 free pieces.
- For k ≤ 5: any two distinct solutions share no placement.

**Proof.**
- For k ≥ 6: two completions share at least the k−5 fixed placements and differ in at most 5. R-dist forces exactly 5, so the 5 free pieces all move.
- For k ≤ 5: two distinct solutions differ in at most k ≤ 5 placements.
  - If they shared a placement, they would differ in at most k−1 ≤ 4, which R-dist forbids.
  - So they share none.

## B3. Free rotation action (PROVED)

**Statement.**
- For k ≥ 3, no non-identity rotation g fixes a solution. So every C6-orbit of solutions has exactly 6 elements.
- Hence u ≤ raw/6, with equality when the set is not mirror-closed.

**Proof.**
1. Suppose gS = S. Rotation preserves one-sided shape, and the shapes are distinct, so g maps each placement to the placement of the same piece. Every placement is therefore g-invariant.
2. The board is connected, so some two pieces are adjacent.
3. Their union is g-invariant, edge-connected and has 2 pieces. Since k ≥ 3, it is not the board. This violates R-sym.
4. Rotations always preserve the set. The set-preserving group is C6, or D6 when the set is mirror-closed. Its orbits have size 6 or 12, so u ≤ raw/6.

**Removes.**
- Round 1's hypothesis "some piece has 6 orientations" is no longer needed.
- Every u bound below can be read as a bound on raw/6.

## B4. Symmetric-union reduction (PROVED)

**Setup.**
- Let U ≠ board be an edge-connected union of the pieces T_U ⊆ S, with ρU = U for a rotation ρ about a point p.
- Let M ⊆ T_U be the pieces whose placements ρ moves.

**Statement.**
- (a) |M| ≠ 1.
- (b) If 2 ≤ |M| ≤ 4, then S already violates R-dist.
- (c) If |M| = 0 and |T_U| ≥ 2, then some piece of T_U lies inside a hole of another piece, and that hole has ≥ 2 cells.

**Proof of (a) and (b).**
1. ρT_U is a tiling of U by the same pieces, so S′ = (S∖T_U) ∪ ρT_U is a solution with d(S, S′) = |M|.
2. (a): if |M| = 1, the single moved piece must cover U minus the fixed pieces, which is the cell set it already covers. So its placement is unchanged, a contradiction.
3. (b): if 2 ≤ |M| ≤ 4, then S and S′ share every placement outside T_U. There is at least one, because U ≠ board forces T_U ≠ S. They differ in |M| ≤ 4 placements, so R-dist fails.

**Proof of (c).** Every piece of T_U is ρ-invariant.

Definitions:
- The *open body* of a piece is its open cells together with the open edges between two of its cells.
- An edge path is a curve through open cells and open edges; it never passes through a vertex.

1. **A winding loop exists.** Let A be a piece whose open body does not contain p.
   - Join x to ρx by an edge path inside A, then concatenate its images under the powers of ρ. This gives a closed curve L_A in A's open body.
   - L_A is ρ-invariant, so its winding number about p is ≡ 1 (mod n) ≠ 0, where n is the order of ρ.
2. **At most one exception.** The open bodies are disjoint, so at most one piece contains p in its open body. Every other piece has such a loop.
3. **Enclosed cells form a hole.** If B's open body meets the region where L_A has non-zero winding number, then all of B's open body lies there, because it is connected and misses L_A.
   - Any edge path from a cell of B to outside the region crosses L_A, so it passes through a cell of A.
   - Hence the cells of B lie in an edge-adjacency hole of A, and that hole has ≥ |B| ≥ 2 cells.
4. **Case analysis.**
   - If p lies in the open body of some piece B, take A ≠ B. Points of B near p lie in the non-zero region of L_A, so step 3 applies.
   - If p lies in no open body, take two pieces A and B with disjoint loops L_A and L_B, both winding around p.
     - If L_B lies in the non-zero region of L_A, then B is in a hole of A.
     - Otherwise, the disc-like region around p bounded by L_A misses L_B, so it lies in the non-zero region of L_B. Then A is in a hole of B.

The vertex case (p a vertex shared by pieces) is covered, because edge paths and loops never touch vertices.

**SEARCH: holes** (`holes.mts`).
- The smallest polyiamond with any hole is 9.146 (size 9, one-cell hole).
- No polyiamond of size ≤ 10 has a hole of ≥ 2 cells. Holes here are edge-adjacency holes, the notion step 3 uses, so cavities pinched at a vertex are counted.
- The size-10 shapes with a one-cell hole are 10.112a/b, 10.240a/b, 10.274a/b and 10.427a/b.

**Consequence.**
- For sets whose pieces all have size ≤ 10, R-sym adds to R-dist only symmetric unions in which ≥ 5 pieces move.
- This matches the 126 set: its violation is a 2-fold union of 7 pieces (48 cells), and it has no ≤ 4 swap.

## B5. Orbit-mate overlap (PROVED)

**Statement.**
- For any rotation g ≠ id: S ∩ gS is exactly the set of g-invariant placements of S.
- In particular, if no piece of the set has a placement that is symmetric about the board centre, then S and gS share no placement, and R-dist puts no constraint on that pair.

**Proof.**
- Suppose P ∈ S and P = gQ with Q ∈ S.
- gQ has the shape of Q, and the shapes are distinct, so Q = P. Hence P = gP.

**Complement remark.**
- If U is symmetric about the board centre, then so is its complement.
- When the complement is an edge-connected union of ≥ 2 pieces, it is a second violation.
- This was used only as a sanity check.

## Flip-unit lemma, or the death of rotors (PROVED)

**Setup.**
- Let S, S′ be solutions, and let C ≠ board be a connected component of the union of the pieces that S and S′ place differently.
- Suppose S′|C = g(S|C) for a rotation g with gC = C.

**Statement.** C is a g-symmetric edge-connected union of ≥ 2 pieces of S, so it is an R-sym violation.

**Proof.** C is a union of pieces of S. It is edge-connected and g-invariant. It has ≥ 2 pieces by B4(a). It is not the board.

**Consequences.**
- Every component of S Δ S′ that is not the whole board must be non-rotational, that is, not a re-tiling by a board-local rotation.
- If C is self-contained (S|C and S′|C use the same pieces, as in the lemma's hypothesis) and S, S′ share a placement, then C has ≥ 5 pieces: S|C → S′|C alone is a re-tiling, at distance equal to C's moved-piece count.
- Without self-containment, pieces can move between components: round 1 found disconnected 4-piece trades. Then only the total distance is ≥ 5.
- So the 2457-style rotor mechanism (u from independently rotatable 4-piece hexagons) is dead in every form, not only at distance 4.

## B6. k ≤ 5 cannot beat 30 (PROVED)

**Statement.** For k ≤ 5, the score is ≤ 25.

**Proof.**
1. For 3 ≤ k ≤ 5: solutions are pairwise placement-disjoint (B2).
2. Fix a corner cell c. Each solution covers c with a distinct placement.
3. Round-1 L-corner: at most one translate per orientation covers c. So raw ≤ #placements covering c ≤ Σ o_i ≤ 6k.
4. By B3, u ≤ raw/6 ≤ k, so the score is ≤ k² ≤ 25.
5. k = 2: raw ≤ 12, so the score is ≤ 24.
6. k = 1: the score is 1.

**Removes.** All of k ≤ 5.

## B7. k ≥ 6: only weak product bounds (PROVED, weak)

**Bound at k = 6.**
Order the cells lexicographically by (x, y). Translation preserves this order among cells of one type, so in a fixed orientation the minimum cell of a placement determines the translate.
1. Let c be the first cell of the board. Any placement covering c has c as its minimum cell, so there is at most one translate per orientation. That gives at most Σ o_i ≤ 36 choices for the piece covering c.
2. Fix that placement P. By B2, the completions are pairwise placement-disjoint on the remaining 5 pieces.
3. Let c′ be the first cell of board∖P. Every completion piece lies in board∖P, so a piece covering c′ has c′ as its minimum cell. That allows at most 6·5 = 30 placements, and the completions use distinct ones.
4. So raw ≤ 1080 and u ≤ 180. No exceptions or ring caveat.

**Larger k.**
- Iterating gives bounds exponential in k−5.
- Plotkin- and Johnson-type code bounds need d > Σ(1 − 1/q_i), which fails as soon as k ≥ 6.
- **No uniform cap on k·u for k ≥ 6 is proved.**

## B8. Thresholds to beat 30 (PROVED)

**Statement.** Beating 30 needs u ≥ ⌈31/k⌉ and 6 ≤ k ≤ 19.

**Proof.**
- If u = 1, the score is k ≤ 19.
- So beating 30 needs u ≥ ⌈31/k⌉, which by B3 means raw ≥ 6⌈31/k⌉.
- k ≤ 5 is excluded by B6, and k ≤ 19 by the savings identity.

| k | 6 | 7 | 8–10 | 11–15 | 16–19 |
|---|---|---|---|---|---|
| need u ≥ | 6 | 5 | 4 | 3 | 2 |
| need raw ≥ | 36 | 30 | 24 | 18 | 12 |

Every C6-orbit after the first adds a solution that must differ from all the others by ≥ 5 wherever they share a placement, and it must not be a local rotation (flip-unit lemma).

## B9. No per-solution cap exists (PROVED by certificate)

**Statement.**
- There is a tiling of H_4 by 19 distinct one-sided pieces with no ≤ 4-piece re-tiling (all subsets of 2..4 pieces, connected or not) and no symmetric union.
- It contains all 12 pieces of size ≤ 5.

**Consequences.**
- No argument that inspects a single solution can:
  - exclude any small piece;
  - force a symmetric union at a corner;
  - cap k below 19.
- Clean k = 17 tilings using only pentiamonds and hexiamonds also exist; 3/3 random seeds produced one in 1–4 s.

**Certificate** (cell indices into `makeBoard(4).cells`):

```
7.16:0.4.9.14.20.26.33 8.58a:1.2.5.6.10.16.22.29 2.0:3.8 6.5:7.11.12.13.17.18 5.1:15.21.28.35.43
3.0:19.25.31 6.1b:23.24.30.37.45.53 4.1b:27.34.42.50 6.8:32.39.47.55.62.69 4.1a:36.44.52.60
6.10a:38.46.54.61.68.75 5.3:40.41.48.49.56 6.0a:51.58.59.66.72.73 4.2:57.63.64.70
5.2b:65.71.76.77.82 5.2a:67.74.80.81.86 4.0:78.79.84.89 5.0b:83.87.88.92.93 5.0a:85.90.91.94.95
```

**Verification.** Run `cert.mts "<certificate on one line>"`. Output:
- `dist none`;
- `sym (fold) none`;
- `sym (orientations) none (83824 connected unions scanned)`.

The tiling, shape distinctness and catalog names are re-checked as well.

**Removes.**
- Nothing from the search space.
- It removes a whole class of proof strategies: any cap on k = 16..19 must show that the whole set re-routes somewhere.

## S1. Set-level sampling at k = 14..19 (SEARCH)

**Method** (`seeded.mts`):
1. Draw a random clean tiling with `clean.mts`: a 30 s DFS, pieces of size ≤ 9.
2. Take its piece set.
3. Enumerate that set's solutions with `setcheck.mts`, stopping at the first violation.

| k | sets checked | INVALID | VALID | no clean tiling in 30 s |
|---|---|---|---|---|
| 19 | 7 | 7 (all at the 1st solution) | 0 | 5 |
| 18 | 10 | 10 (all at the 1st) | 0 | 2 |
| 17 | 8 | 8 (all at the 1st) | 0 | 4 |
| 16 | 6 | 6 (at solution 1, 3, 1, 2, 1, 2) | 0 | 6 |
| 15 | 6 | 6 (at solution 1, 2, 1, 1, 1, 2) | 0 | 5 |
| 14 | 1 | 0 | **1** | 5 |

**Violation types.**
- Of the 37 INVALID verdicts, 36 are 4-swaps and 1 is a 3-swap (k = 18). None needed R-sym.
- The swap is found in a different solution of the same set: the seed tiling itself is clean by construction.

**New valid set at k = 14** (verified by `verifyset.mts`, full enumeration in 13 s):
- Set: `6.0a 4.1a 9.121a 9.36a 3.0 9.38b 2.0 9.59b 9.136b 7.22 9.26b 8.17a 7.19b 5.1`.
- raw 12, minimum pairwise distance 13, 0 symmetric unions, 0 swaps.
- Not mirror-closed, so u = 2 and the **score is 28**. That is below 30, so it is not a record.

**How much this shows.**
- The sampler can return VALID, but only 1 of its 7 k = 14/15 sets was valid.
- Valid k = 15 sets are known to exist, and it found none in 6 tries.
- So 0/31 at k = 16..19 is weak evidence. It is consistent with "valid sets get rarer as k grows", but at this sample size it cannot separate k = 16 from k = 15.
- Every row caps piece size at 9, although every k here allows larger pieces. So this says nothing about sets containing a piece of size ≥ 10.

**Status of k = 16..19.**
- **Open.**
- CONJECTURE (unchanged from round 1): no valid set has k ≥ 16.

## What a proof of the k ≥ 16 cap would need

**Why the obvious routes fail.**
- B9 rules out every argument about a single tiling.
- The remaining route is set-level: show that every tiling by a k ≥ 16 set admits a second tiling at distance ≤ 4.
- The data points this way: the failures are almost always 4-swaps among a small piece and its neighbours.
- However, the witness is not local. Round 1 found disconnected 4-piece trades, and W1/W2 locality is proved only for m ≤ 3.

**Most promising concrete target.**
- At k = 19, Lemma 2.3 forces 2.0, ≥ 3 tetriamonds and ≥ 3 pentiamonds.
- The lemma to prove: "in any tiling, the lozenge together with some ≤ 3 small neighbours admits a re-tiling".
- B9's certificate refutes exactly that lemma, but only for that one tiling's set. That set is still invalid at the set level. `setcheck.mts` on exactly its 19 pieces finds the 4-swap [7.16 8.58a 6.0a 5.0a] at the first enumerated solution (24 DLX nodes), in a solution other than the certificate.
- So the statement has to be about the set's whole solution space, not about one tiling.

## Scripts (`round2/scripts/bounds/`)

- `lib.ts`: placements, DLX enumeration, `distViolation` (all 2..4 subsets) and `symViolation` (all connected unions).
- `regress.mts`: reproduces the brief's table for the 30, 126 and 2457-B sets. Re-run from the repo copy; it matches.
- `clean.mts`: DFS for clean tilings. Usage: `K MAXS SECONDS [rand SEED]`, with env `MINS` for the minimum piece size.
- `setcheck.mts`: set verdict with early abort.
- `seeded.mts`: the S1 sampler.
- `verifyset.mts`: full single-set verification.
- `cert.mts`: certificate checker.
- `holes.mts`: hole census for B4.
- `cat9.mts`: catalog counts.
- `logs/seeded-*.log`: raw S1 output.
