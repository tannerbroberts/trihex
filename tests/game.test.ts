import { describe, it, expect } from 'vitest';
import { makeBoard, SYMS, cellKey } from '../src/core/geometry.ts';
import { makeRound, validFill, scoreRound, DEFAULT_SETTINGS } from '../src/core/game.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { normalize } from '../src/core/pieces.ts';

const S = { ...DEFAULT_SETTINGS, n: 3, min: 4, max: 6, missing: 3 };

/** Re-derive a correct answer from the round's hidden solution. */
function answer(r: ReturnType<typeof makeRound>) {
  return r.tray.map((p) => ({ piece: p.id, cells: r.solution[p.id] }));
}

describe('makeRound', () => {
  it('removes K pieces; fixed + tray cover the board', () => {
    const r = makeRound(S, mulberry32(1));
    expect(r.tray.length).toBe(3);
    const holes = r.fixed.filter((v) => v < 0).length;
    expect(holes).toBe(r.tray.reduce((s, p) => s + p.cells.length, 0));
  });
  it('clamps K ≥ piece count to an empty board', () => {
    const r = makeRound({ ...S, missing: 999 }, mulberry32(2));
    expect(r.fixed.every((v) => v < 0)).toBe(true);
  });
  it('connected gap makes the empty cells one edge-connected region', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = makeRound({ ...S, missing: 4, connected: true }, mulberry32(seed));
      const b = makeBoard(S.n);
      const holes = [...r.fixed.keys()].filter((i) => r.fixed[i] < 0);
      const set = new Set(holes), seen = new Set([holes[0]]), st = [holes[0]];
      while (st.length) for (const n of b.neighbors[st.pop()!]) if (set.has(n) && !seen.has(n)) { seen.add(n); st.push(n); }
      expect(seen.size).toBe(holes.length);
    }
  });
});

describe('validFill', () => {
  const r = makeRound(S, mulberry32(5));
  const b = makeBoard(S.n);
  it('accepts the hidden solution as complete', () => {
    expect(validFill(b, r, answer(r))).toMatchObject({ valid: true, complete: true });
  });
  it('accepts a partial fill as valid but incomplete', () => {
    expect(validFill(b, r, answer(r).slice(0, 1))).toMatchObject({ valid: true, complete: false });
  });
  it('rejects overlap with a fixed piece', () => {
    const bad = answer(r);
    const fixedCell = r.fixed.findIndex((v) => v >= 0);
    bad[0] = { ...bad[0], cells: [...bad[0].cells.slice(1), fixedCell] };
    expect(validFill(b, r, bad).valid).toBe(false);
  });
  it('rejects off-board cells and duplicate pieces', () => {
    const a = answer(r);
    expect(validFill(b, r, [{ piece: a[0].piece, cells: [...a[0].cells.slice(1), 9999] }]).valid).toBe(false);
    expect(validFill(b, r, [a[0], a[0]]).valid).toBe(false);
  });
  it('rejects a mirrored placement when flipping is off', () => {
    const noflip = makeRound({ ...S, rotate: true, flip: false, missing: 99 }, mulberry32(11));
    // find a chiral tray piece, place its mirror image somewhere it fits
    const bd = makeBoard(S.n);
    let rejected = false;
    for (const p of noflip.tray) {
      const mirrored = normalize(p.cells.map(SYMS[6]));
      for (const anchor of bd.cells) {
        if (((anchor.x % 3) + 3) % 3 !== ((mirrored[0].x % 3) + 3) % 3) continue;
        const dx = anchor.x - mirrored[0].x, dy = anchor.y - mirrored[0].y;
        const idx = mirrored.map((c) => bd.index.get(cellKey({ x: c.x + dx, y: c.y + dy })));
        if (idx.some((v) => v === undefined)) continue;
        const res = validFill(bd, noflip, [{ piece: p.id, cells: idx as number[] }]);
        const rot = [0, 1, 2, 3, 4, 5].some((k) => normalize(p.cells.map(SYMS[k])).map(cellKey).join() === mirrored.map(cellKey).join());
        if (!rot) { expect(res.valid).toBe(false); rejected = true; }
        break;
      }
      if (rejected) break;
    }
    expect(rejected).toBe(true);
  });
});

describe('scoreRound', () => {
  it('gives players − rank + 1 to finishers, 0 otherwise', () => {
    expect(scoreRound(4, [30, 10, null, 20])).toEqual([2, 4, 0, 3]);
    expect(scoreRound(3, [5, 6, 7])).toEqual([3, 2, 1]);
  });
});
