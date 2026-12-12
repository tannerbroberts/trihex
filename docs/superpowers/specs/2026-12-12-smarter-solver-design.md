# Smarter solver — design

## Intent

The solver should search the *solution* space, not every placement that happens to fit. Today it
spends ~85% of its placements on dead ends and can't finish modest sets (12–14 pieces) in 20 s,
because it misses contradictions that are obvious with a little thinking — e.g. two 2-triangle
pockets when only one 2-triangle piece remains.

## Approaches considered

- **(a) Smallest-first piece order + per-pocket "some piece fits" + joint pocket check.** Fixes the
  pocket blind spot but still branches "piece X, everywhere on the board".
- **(b) Most-constrained-cell branching (Algorithm X style) + joint pocket check. — chosen.**
  Pick the empty triangle with the fewest ways to be covered, branch only over the unused pieces
  that cover it. Unfillable pockets die immediately (zero options); tight corners fill first.

## Design

1. **Pieces as a multiset.** Group pieces by `shapeKey` into classes with a count. A branch picks a
   class, never a specific copy, so swapping identical pieces never re-explores. Events report the
   lowest unused piece index of that class, so `assign` stays a per-cell piece index as today.
2. **Cover lists.** Precompute, per cell, the placements (of every class) that cover it.
3. **Branch rule.** At each node: for every empty cell, count candidates = placements covering it
   whose class still has copies left and whose cells are all empty. Choose the cell with the fewest
   (ties: lowest index). Zero → dead end (`reason: "triangle can't be covered by any remaining
   piece"`, `cells: [that cell]`). Otherwise try each candidate.
4. **Joint pocket check** after each placement (replaces today's per-region check). Split empty cells
   into pockets, then:
   - a pocket smaller than the smallest remaining piece is dead;
   - a pocket smaller than 2× the smallest remaining size must be exactly one piece: it claims one
     copy of its shape's class; if the class is out of copies (counted across *all* pockets), dead;
   - the remaining pocket sizes must be exactly partitionable by the remaining piece sizes
     (small backtracking search with a node budget; budget exceeded → treat as feasible, so the
     check never wrongly prunes).
5. **Symmetry breaking** unchanged in meaning: the first singleton class (largest-first) only uses
   orbit-canonical placements.
6. **API unchanged.** Same `solve(board, pieces, opts)` generator, same event types and stats, so the
   worker, Creative UI and game code don't change. `nodes` still counts placements.

## Success

- Same distinct solutions as today on every existing test, and identical solution counts on the
  6 N=3/4–7 benchmark sets (872, 17, 2795, 738, 608, 1639).
- The six sets that currently time out at 20 s finish.
- The two-pockets/one-piece example dies at the placement that creates it.

## Visible change

Step-by-step playback fills from the tightest spot outward instead of "biggest piece first,
everywhere". Placement and dead-end counts drop sharply.

## Non-goals

Dancing-links data structures, multi-threading, changes to the Creative or game UI.
