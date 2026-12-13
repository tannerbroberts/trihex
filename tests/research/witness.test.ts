import { describe, it, expect } from 'vitest';
import { makeBoard, type Cell } from '../../src/core/geometry.ts';
import { setFromShapes } from '../../research/core/sets.ts';
import { verifyWitness, requiredMultiset, isHexagonRegion, type Witness } from '../../research/core/witness.ts';

const tri: Cell[] = [{ x: 1, y: 1 }];
const down: Cell[] = [{ x: 2, y: 2 }];
const lozenge: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }];
const strip: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 4, y: 1 }, { x: 5, y: 2 }];
const mirror = (cs: Cell[]) => cs.map((c) => ({ x: c.y, y: c.x }));
const shift = (cs: Cell[], dx: number, dy: number) => cs.map((c) => ({ x: c.x + dx, y: c.y + dy }));
const rep = (s: Cell[], k: number) => Array.from({ length: k }, () => s);

const diamondSet = setFromShapes([lozenge, tri, tri]);
const diamond: Witness = { x: [lozenge], y: [tri, down] };
const A1 = { rule: 'A' as const, n: 1 };

/** The two lozenge tilings of H_1 (cells of makeBoard(1) paired by adjacency). */
function hexTilings(): [Cell[][], Cell[][]] {
  const b = makeBoard(1);
  const ups = b.cells.filter((c) => ((c.x % 3) + 3) % 3 === 1);
  const adj = (u: Cell, d: Cell) => b.neighbors[b.index.get(`${u.x},${u.y}`)!].includes(b.index.get(`${d.x},${d.y}`)!);
  const downs = b.cells.filter((c) => !ups.includes(c));
  const tilings: Cell[][][] = [];
  const rec = (i: number, used: Set<Cell>, acc: Cell[][]) => {
    if (i === ups.length) { tilings.push([...acc]); return; }
    for (const d of downs) if (!used.has(d) && adj(ups[i], d)) { used.add(d); acc.push([ups[i], d]); rec(i + 1, used, acc); acc.pop(); used.delete(d); }
  };
  rec(0, new Set(), []);
  return [tilings[0], tilings[1]];
}

describe('witness verifier', () => {
  it('accepts diamond vs two triangles', () => {
    expect(verifyWitness(diamond, diamondSet, A1)).toEqual({ ok: true });
  });
  it('requiredMultiset is the per-shape max of both sides', () => {
    expect(requiredMultiset(diamond)).toEqual(diamondSet);
  });
  it('rejects malformed witnesses, each for its own reason', () => {
    const reasons = [
      verifyWitness({ x: [lozenge], y: [lozenge] }, diamondSet, A1),
      verifyWitness({ x: [lozenge], y: [tri, shift(down, 3, 0)] }, diamondSet, A1),
      verifyWitness({ x: [lozenge, tri], y: [tri, down, tri] }, setFromShapes([lozenge, tri, tri, tri]), A1),
      verifyWitness(diamond, setFromShapes([lozenge, tri]), A1),
      verifyWitness({ x: [[{ x: 1, y: 1 }, { x: 4, y: 1 }]], y: [tri, shift(tri, 3, 0)] }, diamondSet, A1),
    ].map((r) => { expect(r.ok).toBe(false); return r.ok ? '' : r.reason; });
    expect(new Set(reasons).size).toBe(reasons.length);
  });
  it('rule A excludes a region congruent to the hexagon', () => {
    const [t1, t2] = hexTilings();
    const set = setFromShapes(rep(lozenge, 3));
    expect(verifyWitness({ x: t1, y: t2 }, set, A1).ok).toBe(false);
    expect(verifyWitness({ x: t1, y: t2 }, set, { rule: 'A', n: 2 }).ok).toBe(true);
  });
  it('rule B rejects a region off the board', () => {
    const board = makeBoard(1);
    const onBoard: Witness = { x: [[{ x: 1, y: 1 }, { x: 2, y: -1 }]], y: [tri, [{ x: 2, y: -1 }]] };
    expect(verifyWitness(onBoard, diamondSet, { rule: 'B', n: 1, board }).ok).toBe(true);
    expect(verifyWitness(diamond, diamondSet, { rule: 'B', n: 1, board }).ok).toBe(false);
    const far: Witness = { x: [shift(lozenge, 30, 0)], y: [shift(tri, 30, 0), shift(down, 30, 0)] };
    expect(verifyWitness(far, diamondSet, { rule: 'B', n: 1, board }).ok).toBe(false);
  });
  it('accepts a mirrored copy of a chiral class', () => {
    const m = mirror(strip);
    const w: Witness = { x: [m], y: [m.slice(0, 2), m.slice(2)] };
    expect(verifyWitness(w, setFromShapes([strip, lozenge, lozenge]), A1)).toEqual({ ok: true });
  });
  it('isHexagonRegion recognises translates only of the right size', () => {
    expect(isHexagonRegion(shift(makeBoard(1).cells, 6, 3), 1)).toBe(true);
    expect(isHexagonRegion(makeBoard(1).cells, 2)).toBe(false);
  });
});
