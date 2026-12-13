/**
 * Mine minimal forbidden multisets: npx tsx research/scripts/mine-lemmas.ts --max-area 12 --max-pieces 4
 * Every multiset of catalog shapes within the limits, smallest area first, is searched for an
 * ambiguity witness under rule A (n = 2, then n = 1) and rule B (n = 1..4). Only minimal ones are
 * kept (no already-kept lemma for that rule is contained). Every kept witness is re-checked by the
 * independent verifyWitness; a failure aborts the run.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { type Cell, makeBoard } from '../../src/core/geometry.ts';
import { polyiamonds } from '../core/catalog.ts';
import { findWitness } from '../core/ambiguity.ts';
import { type Lemma, LEMMAS_PATH, appliesAt } from '../core/lemmas.ts';
import { type ShapeSet, area, contains, setFromShapes, setKey } from '../core/sets.ts';
import { requiredMultiset, verifyWitness, type Witness } from '../core/witness.ts';

const arg = (name: string, dflt: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : dflt;
};
const maxArea = arg('max-area', 12), maxPieces = arg('max-pieces', 4), finderCap = arg('finder-cap', 1_000_000);

const shapes: Cell[][] = polyiamonds(maxArea).flat();
const multisets: Cell[][][] = [];
const grow = (start: number, chosen: Cell[][], a: number) => {
  if (chosen.length >= 2) multisets.push(chosen.slice());
  if (chosen.length === maxPieces) return;
  for (let i = start; i < shapes.length; i++) {
    if (a + shapes[i].length > maxArea) continue;
    chosen.push(shapes[i]); grow(i, chosen, a + shapes[i].length); chosen.pop();
  }
};
grow(0, [], 0);
const sets = multisets.map((m) => setFromShapes(m));
sets.sort((p, q) => area(p) - area(q) || p.length - q.length);
console.error(`${sets.length} multisets`);

const hand = (JSON.parse(readFileSync(LEMMAS_PATH, 'utf8')) as Lemma[]).filter((l) => l.kind !== 'forbidden');
const mined: Lemma[] = [];
const capped: string[] = [];
const covered = (set: ShapeSet, rule: 'A' | 'B', n: number) =>
  mined.some((l) => appliesAt(l, rule, n) && contains(set, l.requires!));

const firstFound = (set: ShapeSet, rule: 'A' | 'B', ns: number[]): { n: number; w: Witness } | null => {
  let best: { n: number; w: Witness } | null = null;
  for (const n of ns) {
    const r = findWitness(set, { rule, n, board: makeBoard(n), nodeCap: finderCap });
    if (r.status === 'capped') capped.push(`${rule}${n} ${setKey(set)}`);
    if (r.status === 'found' && (!best || n < best.n)) best = { n, w: r.witness };
  }
  return best;
};

let done = 0;
for (const set of sets) {
  if (++done % 2000 === 0) console.error(`${done}/${sets.length}, kept ${mined.length}`);
  for (const rule of ['A', 'B'] as const) {
    const ns = rule === 'A' ? [1, 2] : [1, 2, 3, 4];
    if (covered(set, rule, ns[0])) continue; // already forbidden at every n this run would find
    const f = firstFound(set, rule, ns);
    if (!f || covered(set, rule, f.n)) continue;
    const ok = verifyWitness(f.w, set, { rule, n: f.n, board: makeBoard(f.n) });
    if (!ok.ok) { console.error('verifyWitness rejected', rule, f.n, setKey(set), ok.reason); process.exit(1); }
    const requires = requiredMultiset(f.w);
    mined.push({
      id: `M-${rule}-${mined.length + 1}`, kind: 'forbidden', rules: [rule], minN: f.n, requires, witness: f.w,
      statement: `Any set containing ${setKey(requires)} violates rule ${rule} on every board of side ≥ ${f.n}.`,
      proof: rule === 'A'
        ? 'The witness tiles one region two ways using only these pieces; that region is not a hexagon of side n for any n ≥ minN (area ≤ ' + maxArea + '), and by L-mono the violation persists in every superset.'
        : 'The witness lies inside H_minN, is not the whole board, and H_minN embeds in every larger board; by L-mono the violation persists in every superset.',
      checks: [`verifyWitness(${rule}, n=${f.n})`],
    });
  }
}
writeFileSync(LEMMAS_PATH, JSON.stringify([...hand, ...mined], null, 1));
console.log(JSON.stringify({ multisets: sets.length, kept: mined.length, A: mined.filter((l) => l.rules[0] === 'A').length,
  B: mined.filter((l) => l.rules[0] === 'B').length, capped: capped.length }));
if (capped.length) console.log('capped:', capped.slice(0, 20).join('\n'));
