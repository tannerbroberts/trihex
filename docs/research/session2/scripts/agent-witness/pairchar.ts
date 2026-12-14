import { oneSided, anchor, K, KX, KY, type OS } from './lib.ts';
import { shapeKey } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { readFileSync } from 'fs';
const ROT = { rotate: true, flip: false };
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const keyOf = (cells: number[]) => shapeKey(cells.map((k) => ({ x: KX(k), y: KY(k) })), ROT);
/** Lemma P: pair {A,B}, |A|<=|B|, forbidden iff exists motion g with B1∩gB1≠∅, gB1≠B1, and A1 ⊇ X=gB1\B1, A1∩B1=∅, A1∩gB1=X, (A1\X)∪Y ≅ A. Returns the minimal |X| witness info. */
export function pairChar(A: OS, B: OS): { dx: number } | null {
  const b1 = B.orients[0].map((c) => K(c.x, c.y)); const s1 = new Set(b1);
  const akey = A.key; let best: number | null = null;
  for (const or of B.orients) for (let j = 0; j < or.length; j++) {
    const t = B.orients[0][0];
    const b2 = anchor(or, j, t.x, t.y); // every placement overlapping B1 hits B1's... not complete: overlap via any cell
    void b2;
  }
  // complete enumeration: B2 contains some cell of B1: anchor each cell j of each orientation at each cell of B1
  const seen = new Set<string>();
  for (const c of b1) for (const or of B.orients) for (let j = 0; j < or.length; j++) {
    const b2 = anchor(or, j, KX(c), KY(c)); if (!b2) continue;
    const g = [...b2].sort().join(); if (seen.has(g)) continue; seen.add(g);
    const s2 = new Set(b2); const X = b2.filter((q) => !s1.has(q)); const Y = b1.filter((q) => !s2.has(q));
    if (X.length === 0 || X.length > A.size) continue;
    const x0 = X[0]; const sX = new Set(X);
    for (const ao of A.orients) for (let i = 0; i < ao.length; i++) {
      const a1 = anchor(ao, i, KX(x0), KY(x0)); if (!a1) continue;
      if (a1.some((q) => s1.has(q))) continue;
      if (a1.filter((q) => s2.has(q)).length !== X.length || !X.every((q) => a1.includes(q))) continue;
      const Z = a1.filter((q) => !sX.has(q));
      if (keyOf([...Z, ...Y]) === akey) { if (best === null || X.length < best) best = X.length; }
    }
  }
  return best === null ? null : { dx: best };
}
if (process.argv[1].endsWith('pairchar.ts')) {
  const N = 7; const S = oneSided(N);
  const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
  const t0 = Date.now(); let agree = 0; const bad: string[] = []; const hist: Record<number, number> = {};
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const [A, B] = S[i].size <= S[j].size ? [S[i], S[j]] : [S[j], S[i]];
    let r = pairChar(A, B); if (!r && A.size === B.size) r = pairChar(B, A);
    if (r) hist[r.dx] = (hist[r.dx] ?? 0) + 1;
    if (!!r === forb.has(`${i},${j}`)) agree++; else bad.push(`${i},${j}`);
  }
  console.log('pairChar agree', agree, 'bad', bad, 'ms', Date.now() - t0, 'min |X| histogram', hist);
}
