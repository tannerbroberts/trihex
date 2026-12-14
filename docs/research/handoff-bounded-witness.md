# Handoff: bounded-witness, distinct-piece sets (session 2)

Written at the end of session 1 (2026-12-12) to start a fresh session. Session 1's full write-up draft is
`docs/research/findings.md` (unfinished; see "Branch state" below).

## The new problem

- Board: the hexagon H_n of side n (H_4, 96 unit triangles, unless we decide otherwise).
- Score = (number of pieces k) × (number of unique solutions u, counted up to board symmetry; see question 3 below).
- **Rule 1, no single triangles.** Every piece has at least 2 cells.
- **Rule 2, bounded witness.** The set is invalid if some sub-multiset of **at most 3 pieces** can tile some
  region two different ways. A region congruent to the whole board H_n is exempt (that only matters for sets of 3 or fewer pieces).
- **Rule 3, every piece unique.** No duplicates. A piece and its mirror image are different pieces and may
  both be in the set. A rotated copy is the same piece, so it is a duplicate.
- Goal: an engaging puzzle set. Solutions should differ non-trivially, never by a cheap local swap, and the set
  should not lean on repeated filler pieces.

### Settle first (Tanner's call)

1. **Reading of rule 3.** My reading: pieces are **one-sided polyiamonds**, where rotations are the same piece and
   reflections are different pieces, each used at most once. The other reading is "pieces with rotational
   self-symmetry are banned". That would remove the lozenge, the big triangle and both mirror forms of the straight tetriamond, plus 6 one-sided
   hexiamonds and more. The two readings give different spaces; both are counted below.
2. **Can pieces be flipped during play?** If mirror images are distinct pieces, they must not be:
   otherwise P and its mirror P′ are physically the same piece, which is the duplicate rule 3 bans. So play is
   **rotation-only**, and so are witnesses. A witness may rotate pieces but not flip them.
3. **What does "unique solutions" count?** A rotation of the board maps a solution to a solution. A reflection maps it to
   a solution of the *mirrored* set, which is the same set only if the set is closed under mirroring. Proposal:
   count raw solutions up to the board symmetries that map the set to itself. That is 6 rotations,
   or all 12 symmetries when the set is closed under mirroring.
4. **Where may the ≤3-piece witness sit?** Session 1 had three readings: A anywhere in the plane, B inside the
   board, C inside actual solutions. "Create a larger structure" reads like **A**. A is also the easiest to precompute:
   apart from the hexagon exemption, the pair and triple tables don't depend on the board.
5. Is the score still the only objective, or does "mostly unique combinations" add a second one?

## Counts that shape the space

| Size | Free shapes | One-sided shapes (reading 1) | One-sided, rotationally symmetric shapes removed (reading 2) |
|---|---|---|---|
| 2 | 1 | 1 | 0 |
| 3 | 1 | 1 | 1 |
| 4 | 3 | 4 | 1 |
| 5 | 4 | 6 | 6 |
| 6 | 12 | 19 | 13 |
| 7 | 24 | 43 | 41 |
| 8 | 66 | 120 | 105 |

Area bounds on H_4. Every piece is distinct, so the smallest k pieces have a minimum total area, and that total must be at most 96:
- **Reading 1: k ≤ 19.** The 31 smallest one-sided shapes have area 2 + 3 + 4·4 + 6·5 + 19·6. The first 19 of them
  total 93; swapping three hexiamonds for heptiamonds makes exactly 96, and a 20th piece would need at least 99.
- **Reading 2: k ≤ 17.** 3 + 4 + 6·5 + 9·6 = 91, then swap 5 hexiamonds for heptiamonds to reach 96. An 18th piece needs at least 97.

Rule 2 will cut these further: session 1's data shows the small pieces clash with most partners (next section).

**Trivial baseline: score 1.** One piece, the hexagon H_4 itself, gives k = 1 and u = 1. The first real task is a good
non-trivial baseline. Session 1's 24 big triangles is now illegal under rule 3.

## What carries over from session 1, and what doesn't

| Session-1 fact | Still true? | Why |
|---|---|---|
| Superset monotonicity: adding pieces never repairs an invalid set | **Yes** | A witness uses a sub-multiset, and the set still contains it. |
| L-noshare: two solutions share no placement | **No** | It becomes L-diff4 (below). |
| L-cover: raw ≤ min over cells of the number of placements covering it | **Yes** | Use rotation-only placements now. |
| L-tri, T-count (triangle lemmas) | Moot | Single triangles are banned. |
| Seed pair/triple tables in `lemmas.json` | **Stale** | They were mined with flips allowed and mirror images merged. A flip-allowed witness may not survive rotation-only play, so every entry must be re-mined. |

### Proved facts for the new rules (hold under readings A, B and C)

- **L-diff4. Any two distinct solutions differ in at least 4 piece placements on each side.**
  *Proof:* remove the shared placements. The remaining cells D are tiled two ways by the same sub-multiset of
  m pieces. D is a proper subset of the board, so it is not congruent to H_n. If m ≤ 3, that is a witness. ∎
  Under rule 3 those m pieces are m distinct pieces, so the smallest move between solutions **reshuffles 4 or more
  different pieces**.
  - Subtlety to explore: D can split into several components that **trade pieces** with each other. Then no
    single component is tiled two ways by the same pieces. Decide whether that counts as cheap.
- **Validity is a graph problem.** Rule 3 removes multiplicities, so a set is just a subset S of the
  one-sided shapes. S is valid exactly when it contains no forbidden pair and no forbidden triple. The forbidden pairs form a
  graph and the forbidden triples a 3-uniform hypergraph, so a valid set is a set that is **independent in both, with total area 6n²**.
  For bounded piece size this is a finite table, and the search becomes **an exact search over independent sets
  with a target weight**, which a laptop can handle for sizes up to about 7 or 8.
- **Up/down colouring.** Each piece has an imbalance (up-pointing cells minus down-pointing cells), and H_n's
  imbalance is 0. So the imbalances of the chosen pieces must sum to 0. This cheap necessary condition cuts the subset space a lot.

### Hints from the stale session-1 data (expect rotation-only to change details)

- Under flips the lozenge fits with only 4 of the 20 shapes of size ≤ 6, and the triamond with only 4. So the "many small
  pieces" end, which is the only route to k near 19, is likely sparse.
- Within one set, a mirror pair P and P′ often fits together into symmetric regions. Check whether {P, P′} is usually
  a forbidden pair. If it is, rule 3's allowance for mirror images rarely helps in practice.

## Theory agenda (do before any search)

1. Re-mine the **complete pair and triple tables** with rotation-only placements and one-sided shapes, for sizes 2–7
   (8 if it stays affordable), with no area cap. Output: a forbidden-pair graph and a forbidden-triple hypergraph.
   Prove any recurring family by hand. For example: "a mirror pair P, P′ with a straight edge is forbidden", if true.
2. **Bound k exactly.** Find the largest set that is independent in both the graph and the hypergraph, has area 96 and has
   imbalance 0. This is an exact combinatorial search on a small table, not a tiling search.
3. **Bound u.** L-cover with rotation-only placements, counting at the corners, and a distance bound from L-diff4:
   solutions are pairwise at least 4 placements apart.
4. Catalogue the **smallest legal flips**: 4 distinct compatible pieces that tile one region two ways. These are the
   only things that create multiplicity. Design u from independent flips (f independent binary flips give up to
   2^f raw solutions) rather than searching blindly for it.
5. Only then search: enumerate the valid sets from step 2, solve each, and score.

## Tooling to reuse (branch `research/unambiguous-sets`), and what must change

- **Must change:** session-1 code merges mirror images everywhere (`setFromShapes` and `shapeKey` with
  `{rotate:true, flip:true}`, catalog counts, witness search). Rules 2–3 need `MoveOpts {rotate:true, flip:false}`
  for keys, placements, solving and witnesses, plus a one-sided catalog. Add the move options as a parameter. Don't fork the code.
- `research/core/catalog.ts`: `polyiamonds(maxSize)` returns free shapes indexed by size.
- `research/core/sets.ts`: `setFromShapes`, `setFromKey`, `rawSolutions(board, set, nodeCap)`, `scoreOf`.
- `research/core/witness.ts`: `findWitness(set, {rule, n, board, nodeCap})` and `verifyWitness`.
- `research/scripts/mine-lemmas.ts`: the minimal-forbidden miner. It caps at 2–4 pieces and area ≤ 12; switch it to 2–3
  pieces, no area cap, rotation-only.
- `src/core/pieces.ts`: `shapeKey(cells, MoveOpts)`, `orientations`. `src/core/geometry.ts`: `makeBoard`,
  `trianglePoints`. Check whether the game itself already has a no-flip mode in `MoveOpts`.
- `research/core/render.ts`: `tilingSvg(n, setKey)` draws a solution.
- A cell is 3× its triangle's centroid. Rotation is (x,y) → (−y, x+y); reflection is (x,y) → (y,x).

Pitfalls: `cp` and `rm` are aliased to interactive mode, so use `command cp -f` and `command rm -f`. The full
ratchet test file takes about 20 minutes. Run tsx scripts from inside the repo.

## How Tanner wants to work

- Formal proof is the goal and search is a crutch. In session 1 the hand lemmas did most of the work.
- Partial proof is fine: winnow the space rather than chase a moonshot. Leave room for strange "wild" ideas.

## Branch state at handoff

- Committed through d27f000 (the proof-logged ratchet search).
- Uncommitted:
  - Code: the hunt and wild track; the L-tri and T-count lemmas (`bounds.ts`, `lemmas.json`, tests); `setFromKey`; `render.ts` and its script.
  - Outputs: `triangle-compat`; the ratchet and hunt files in `research/out`.
  - Docs: the README row and the `findings.md` draft, which still has a `HUNT-NATURE` placeholder to fill.
- No final review has been run.
