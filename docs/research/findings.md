# Unambiguous piece sets: findings

A living document for the research program in
[`docs/superpowers/specs/2026-12-12-unambiguous-sets-research-design.md`](../superpowers/specs/2026-12-12-unambiguous-sets-research-design.md).
The tables between the `generated` markers come from `npx tsx research/scripts/render.ts`, which reads
every `research/out/*.json` file. Everything outside them is written by hand. Status as of 2026-12-12.

## Question

A piece set **scores** its piece count × its number of unique hexagon solutions, where rotated or
mirrored copies of a solution count once. One rule decides which sets qualify: no group of pieces may
form a smaller structure that the piece set can fill in more than one way. The trivial set, 96 single
triangles on the side-4 board, scores 96.

1. Can any set beat the trivial score?
2. If one can, what do its pieces look like, and what does that say about tilings in general?
3. Can a search build up every rule-honouring set, from the fewest pieces upward, and *prove* where
   the score breaks down?

## Definitions

- **Board** `H_N`: the hexagon with N triangles per edge (6N² cells). Pieces may rotate and flip,
  which gives the 12 board symmetries.
- **Piece**: an edge-connected polyiamond. A **piece set** M is a multiset of shapes, taken up to
  rotation, reflection and translation, with total area 6N².
- **Tiling of a region R by M**: a partition of R into placed copies of shapes from M, each shape used
  at most its multiplicity. Two tilings are the same iff they partition the cells the same way with the
  same shapes. Tilings are compared in a fixed position, so a filling and its mirror image are two
  different tilings.
- **Raw solutions** `Sol(M)`: the tilings of `H_N` that use all of M. **Unique solutions** are the
  orbits of `Sol(M)` under the 12 symmetries. **Score** = |M| × #unique solutions. A set with no
  solution is not a candidate.
- **Ambiguity witness**: a region R with two different tilings by sub-multisets of M. WLOG they share
  no placed piece.
- **Rule A (anywhere):** M has no ambiguity witness anywhere in the plane, except regions congruent to
  `H_N`.
- **Rule B (on the board):** M has no ambiguity witness with R inside `H_N`, except R = `H_N`.
- **Rule C (within solutions):** for every pair of distinct raw solutions, the graph linking
  overlapping pieces of the two is connected (no proper region is a union of pieces in both and filled
  differently).

## Headline

1. **Nothing beats the trivial score yet.** On `H_1` and `H_2` this is proven under all three rules
   by exhaustive census: the single triangles are optimal (scores 6 and 24). On `H_3` and `H_4` no
   search found a better set; see Results for what is closed and what is open.
2. **On small boards, unambiguity forces a unique solution.** Every one of the 15,880 C-valid sets on
   `H_2` (and so every A- and B-valid set) has exactly one solution up to symmetry. The score of a
   valid set there is just its piece count, and piece count is maximised by triangles.
3. **The many-piece end is closed for A and B on every board (T-count, proved below).** An A- or
   B-valid set other than the all-triangles set has at most 3n² pieces. So beating 6n² under A or B
   needs at least **three** unique solutions, and on `H_4` every k from 49 to 95 is impossible for any
   piece sizes.
4. **The single triangle is toxic under A and B.** A set with t single triangles cannot contain any
   piece of t cells or fewer (L-tri), and on `H_4` one triangle already rules out every piece of size
   2, 3 and 5 and most of sizes 4 and 7.
5. **Rule C is genuinely looser.** On `H_2` a C-valid set has 13 pieces (12 triangles and a 12-cell
   piece), more than T-count allows under A or B. The lemmas that drive A and B do not transfer to C.

## Lemmas

Each lemma is stored in [`research/out/lemmas.json`](../../research/out/lemmas.json) with its
statement, proof and checks. The ratchet cuts only with these.

### Hand lemmas

**L-chain (A, B, C).** For every n and set M: A-valid ⇒ B-valid ⇒ C-valid.
*Proof.* (B ⇒ C) If C fails, two distinct raw solutions S, T have an overlap graph with a component R
that is a union of pieces in both and filled differently, and R is not the whole board (if the graph
has one component it is the whole board and connected, so C holds). The two fillings of R are a rule-B
witness. (A ⇒ B) A B-witness region R ⊊ `H_n` has fewer than 6n² cells, so it is not congruent to
`H_n`: the same fillings are an A-witness. ∎

**L-mono (A, B).** If M violates A (or B at side n) and M ⊆ M′, then M′ violates it too.
*Proof.* A witness uses sub-multisets of M, which are sub-multisets of M′, and the exceptions depend
only on the region and n. ∎

**L-noshare (C, so also A and B).** In a C-valid set, two distinct raw solutions never place a piece on
exactly the same cells.
*Proof.* If S and T both hold a piece on cells P, that piece overlaps only its twin, so {P} is a
component of the overlap graph by itself; S ≠ T means another component differs, so the graph is
disconnected. ∎

**L-cover (A, B, C).** For a C-valid set, raw(M) ≤ min over cells c of P_M(c), the number of
placements of M's shapes covering c; so score ≤ |M| · min_c P_M(c).
*Proof.* Each raw solution covers c with exactly one placement, and by L-noshare different solutions
use different placements there: the map solution ↦ placement at c is injective. ∎

**L-tri (A, B).** If M contains a piece P of s ≥ 2 cells and at least s single triangles, M violates A
and B (unless P is the whole board).
*Proof.* P's cells are tiled once by P and once by s triangles: a witness. It is excluded under A only
if P is congruent to `H_n`, i.e. P is the whole board; under B, P appears in some solution, so its
region lies inside the board and is not the board itself. ∎

**T-count (A, B).** Every A- or B-valid set on `H_n` other than the 6n² triangles has at most 3n²
pieces. Hence beating 6n² under A or B needs at least 3 unique solutions, and with u unique solutions
more than 6n²/u pieces.
*Proof.* Let M have k pieces, t of them triangles, and at least one non-triangle piece. By L-tri every
non-triangle piece has size ≥ s = max(2, t + 1), so 6n² ≥ t + (k − t)s and k ≤ g(t) = t + (6n² − t)/s.
For t ≤ 1, g(t) ≤ 3n² + ½. For t ≥ 1, g(t) = (t² + 6n²)/(t + 1) is convex, so on the feasible range
1 ≤ t ≤ 3n² − 1 its maximum is at an end: g(1) = 3n² + ½ and g(3n² − 1) = 3n² + 1/(3n²). Since k is
an integer, k ≤ 3n². A score above 6n² then needs u > 6n²/k ≥ 2. ∎

The census agrees: on `H_2` (3n² = 12) the largest non-trivial set is 7 pieces under A and 10 under B.
`tests/research/tri-lemma.test.ts` verifies the L-tri witness for every polyiamond of size 2–7 under
both rules on `H_4`, and checks both lemmas against all 1,482 non-trivial A/B-valid sets of the `H_2`
census.

### Mined lemmas

`research/scripts/mine-lemmas.ts` enumerates small multisets (area ≤ 12, at most 4 pieces) and keeps
the minimal ones that have a verified witness: under A for n ∈ {1, 2}, under B for n ∈ {1, …, 4}.
Each is re-checked by `verifyWitness`, and by L-mono it forbids every superset. A few that shape
everything else:

- **M-A-1 / M-B-2:** a lozenge and a single triangle. They fill a triamond two ways. So under A and B
  a set with a lozenge has no single triangles.
- **M-A-11 / M-B-12:** three lozenges, from side 2 up (they tile a side-1 hexagon two ways, which is
  only the excluded board on `H_1`). At most two lozenges.
- **M-A-13 / M-B-14:** two triamonds, from side 2 up. At most one triamond.

The full counts are in the generated tables below.

### Which shapes can live beside a triangle

From `npx tsx research/scripts/triangle-compat.ts` (output in
[`research/out/triangle-compat.md`](../../research/out/triangle-compat.md)). A pair {S, triangle} is
forbidden when a mined lemma covers it or the finder returns a witness, and compatible when the finder
exhausts its search on `H_4` with no witness. No pair hit the finder's cap.

| Rule | Size | Shapes | Forbidden | Compatible | Compatible and chiral |
|---|---|---|---|---|---|
| A | 2 | 1 | 1 | 0 | 0 |
| A | 3 | 1 | 1 | 0 | 0 |
| A | 4 | 3 | 2 | 1 (the big triangle) | 0 |
| A | 5 | 4 | 4 | 0 | 0 |
| A | 6 | 12 | 6 | 6 | 1 |
| A | 7 | 24 | 18 | 6 | 3 |
| A | 8 | 66 | 24 | 42 | 33 |
| B | 2–6 | same as A | | | |

## Results

<!-- generated:start -->
### Best score per board and rule

| Board | Rule | Source | Best score | Status | Set (size mix) | Picture |
| --- | --- | --- | --- | --- | --- | --- |
| H_1 | A | census (exhaustive) | 6 | proven | 6×1 | ![census-N1-A](img/census-N1-A.svg) |
| H_1 | B | census (exhaustive) | 6 | proven | 6×1 | ![census-N1-B](img/census-N1-A.svg) |
| H_1 | C | census (exhaustive) | 6 | proven | 6×1 | ![census-N1-C](img/census-N1-A.svg) |
| H_2 | A | census (exhaustive) | 24 | proven | 24×1 | ![census-N2-A](img/census-N2-A.svg) |
| H_2 | B | census (exhaustive) | 24 | proven | 24×1 | ![census-N2-B](img/census-N2-A.svg) |
| H_2 | C | census (exhaustive) | 24 | proven | 24×1 | ![census-N2-C](img/census-N2-A.svg) |
| H_3 | A | ratchet, pieces ≤ 8 | 54 | open (k 7 open) | 54×1 | ![ratchet-N3-A](img/ratchet-N3-A.svg) |
| H_3 | B | ratchet, pieces ≤ 8 | 54 | open (k 7 open) | 54×1 | ![ratchet-N3-B](img/ratchet-N3-A.svg) |
| H_3 | C | ratchet, pieces ≤ 8 | 54 | open (k 7 open) | 54×1 | ![ratchet-N3-C](img/ratchet-N3-A.svg) |
| H_4 | A | ratchet, pieces ≤ 10 | 96 | open (k 10 open) | 96×1 | ![ratchet-N4-A](img/ratchet-N4-A.svg) |

### Mined minimal forbidden multisets

| Rule | Valid from side | Lemmas | Pieces (min–max) | Area (min–max) |
| --- | --- | --- | --- | --- |
| A | n ≥ 1 | 1655 | 2–4 | 3–12 |
| A | n ≥ 2 | 3 | 2–3 | 6–6 |
| B | n ≥ 1 | 5 | 2–3 | 3–8 |
| B | n ≥ 2 | 1147 | 2–4 | 5–12 |
| B | n ≥ 3 | 503 | 2–4 | 8–12 |
| B | n ≥ 4 | 11 | 2–3 | 12–12 |

### Ratchet: piece counts k by status

| Board | Rule | Max piece | Proven k | Open k | k with a valid set (best score) |
| --- | --- | --- | --- | --- | --- |
| H_3 | A | 8 | 1–6, 32–54 | 7 | 54 (54) |
| H_3 | B | 8 | 1–6, 32–54 | 7 | 54 (54) |
| H_3 | C | 8 | 1–6, 37–54 | 7 | 7 (7), 54 (54) |
| H_4 | A | 10 | 1–9, 79–96 | 10 | 96 (96) |

<!-- generated:end -->

## What the pieces look like

**On `H_1` and `H_2` (exhaustive).** Valid sets are few-piece sets. Under A the 746 valid sets on
`H_2` are almost all 2 or 3 pieces (214 and 475); under B most are 3 pieces (1,151 of 1,483); under C
most are 4 (8,924 of 15,880). Large piece counts survive only in one form: **a handful of triangles
plus one big piece**. The runners-up behind the triangles are 6 triangles + an 18-cell piece (score 7,
under A), 9 triangles + a 15-cell piece (10, under B), and 12 triangles + a 12-cell piece (13, under
C). That is L-tri at work: t triangles demand that every other piece have more than t cells.

**Symmetry.** 14,794 of the 15,880 C-valid sets on `H_2` have 12 raw solutions: their one solution has
no symmetry, so all 12 images are distinct tilings. Only 7 have a fully symmetric solution (1 raw
solution). Symmetry of the solution does not help the score, since the score counts orbits.

**Chirality.** Mirror pieces are one shape throughout (set keys, catalog, witness checks), so a chiral
piece may be placed either way round. Among shapes that can live beside a triangle, chirality grows
with size: none of the compatible shapes of size ≤ 5 is chiral, 1 of 6 hexiamonds, 3 of 6 heptiamonds
and 33 of 42 octiamonds.

**Size mix.** Under A and B the toxic small shapes (lozenge, triamond, every pentiamond, two of the
three tetriamonds) cannot sit beside a single triangle. Lozenges are capped at two and triamonds at
one. Valid sets with many pieces must therefore mix a few triangles with pieces that are both large
and rigid. Which large pieces are rigid enough is the open part; the hunt below probes it under C.

HUNT-NATURE

## Transfer

Tanner asked whether lemmas transfer between the rules and across board sizes.

- **Across rules, downwards (A → B → C): only what is proved for C.** L-noshare and L-cover are
  proved for C-valid sets, and L-chain carries them to A and B. These are the only lemmas that hold
  for all three rules.
- **Across rules, upwards: no.** L-mono, every mined forbidden multiset, L-tri and T-count need a
  witness anywhere (A) or anywhere on the board (B). C only looks inside actual solutions, and adding
  a piece changes the solutions, so C is not monotone. The census proves the separation: the 13-piece
  C-valid set on `H_2` breaks T-count.
- **A versus B:** an A-witness need not fit inside the board, so A-lemmas do not automatically give
  B-lemmas. On `H_2`, 746 sets pass A against 1,483 for B.
- **Across board sizes:** an A-lemma found at side m holds for every n ≥ m (the witness region is
  fixed and is never a side-n hexagon once n is large enough). A B-lemma found at side m also holds for
  every n ≥ m, because the boards nest (`H_m` fits inside `H_n`) and a witness region that was the
  excluded board at side m is a proper region at side n. The mined counts show B converging on A as
  the board grows: the A-lemmas are found almost all at side 1 (1,655 of 1,658), while the B-lemmas
  appear at side 2 (1,147), side 3 (503) and side 4 (11) as larger witnesses start to fit.
- **L-tri and T-count hold at every size** and give the closed many-piece range on every board.

## Open

- **A and B on `H_4`:** the range k = 10 … 48 is open. The ratchet only proves results for pieces up
  to a fixed size (10 cells on `H_4`, 8 on `H_3`), so its "proven" entries are proven within that
  piece-size limit; T-count is the only result here that holds for every piece size. Any winner needs
  at least 3 unique solutions and more than 96/u pieces.
- **C on `H_3` and `H_4`:** no optimality proof is sought; the target is the best set found.

**Next ideas.**

1. Sharpen T-count with the mined facts: with any triangle present, every piece of size 2, 3 and 5 is
   out, lozenges are capped at two and triamonds at one. That cuts the bound for small t well below
   3n². The worst case moves to "t triangles plus a few pieces just bigger than t".
2. Attack the "few triangles + big piece" family directly. With one big piece P and t triangles, every
   solution is a placement of P, and L-noshare forces the uncovered cells of any two placements to be
   disjoint, so raw ≤ 6n²/t. That gives a closed-form bound on the family's score.
3. Combine L-cover with T-count: a set with k ≤ 48 pieces needs u ≥ 3, and L-cover bounds raw by the
   cover count of the tightest cell. Corner cells of `H_4` are covered by few placements of large
   pieces, so this should close more of the low-k range.
4. Run the ratchet with a larger piece-size limit on `H_3` to see whether the C optimum moves.
