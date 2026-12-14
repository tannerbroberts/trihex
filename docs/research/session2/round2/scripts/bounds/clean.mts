// Search for CLEAN tilings of H_4: k distinct one-sided pieces (sizes 2..maxS), no <=4-piece re-tiling inside
// the tiling and no rotationally symmetric edge-connected union of >=2 pieces (other than the board).
// Violations persist in partial tilings, so each node prunes on violations that involve the newest piece.
// Usage: npx tsx clean.mts K MAXS SECONDS [rand SEED] [must=NAME,NAME]
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { placements } from '../../../../../../src/core/pieces.ts';
import { B, N, NB, ROT, fold, mkPiece, distViolation, symViolation, refill, type P } from './lib.ts';

const K = +(process.argv[2] ?? 19), MAXS = +(process.argv[3] ?? 9), SECS = +(process.argv[4] ?? 60);
const RAND = process.argv[5] === 'rand'; let seed = +(process.argv[6] ?? 1);
const mustArg = process.argv.find((a) => a.startsWith('must='));
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const MINS = +(process.env.MINS ?? 2);
const CAT = catalog(MAXS).filter((s) => s.size >= MINS);
const shapes: P[] = CAT.map((s) => ({ ...mkPiece(s.cells, s.name) }));
const must = new Set<number>((mustArg ? mustArg.slice(5).split(',') : []).map((n) => shapes.findIndex((s) => s.name === n)));
// bucket placements by min cell index
const bucket: [number, number[]][][] = Array.from({ length: N }, () => []);
shapes.forEach((s, si) => s.pl.forEach((c) => bucket[c[0]].push([si, c])));
const owner = new Int16Array(N).fill(-1);
const used = new Uint8Array(shapes.length);
const placed: { si: number; cells: number[] }[] = [];
const cntBySize = new Array(MAXS + 1).fill(0); for (const s of shapes) cntBySize[s.size]++;
let nodes = 0, found = 0; const t0 = Date.now(); let timeout = false;
const stats = { sym: 0, dist: 0, budget: 0 };

function budgetOK(area: number): boolean {
  const m = K - placed.length, r = N - area;
  if (m === 0) return r === 0;
  if (r < 0 || r > m * MAXS) return false;
  // m smallest unused sizes
  let need = m, sum = 0;
  for (let s = MINS; s <= MAXS && need > 0; s++) { const avail = cntBySize[s]; const t = Math.min(avail, need); sum += t * s; need -= t; }
  if (need > 0 || sum > r) return false;
  // must-pieces still unused need room
  return true;
}
// violations that involve the newest placed piece (index q in `placed`)
function violNew(q: number): string | null {
  const sol = placed.map((p) => p.cells); const ps = placed.map((p) => shapes[p.si]);
  // adjacency
  const adj = sol.map(() => new Set<number>());
  for (let i = 0; i < sol.length; i++) for (const x of sol[i]) for (const y of NB[x]) { const o = owner[y]; if (o >= 0 && o !== i) adj[i].add(o); }
  // connected subsets containing q, up to 4 pieces for dist, up to 6 for sym
  const seen = new Set<string>(); let frontier: number[][] = [[q]];
  for (let size = 2; size <= 6 && frontier.length; size++) {
    const next: number[][] = [];
    for (const m of frontier) for (const i of m) for (const j of adj[i]) {
      if (m.includes(j)) continue;
      const m2 = [...m, j].sort((a, b) => a - b); const key = m2.join(','); if (seen.has(key)) continue; seen.add(key);
      const cells = m2.flatMap((t) => sol[t]);
      if (cells.length < N && fold(cells) > 1) { stats.sym++; return `sym ${m2.length}`; }
      if (size <= 4 && refill(new Set(cells), m2.map((t) => ps[t]), 2) >= 2) { stats.dist++; return `dist ${m2.length}`; }
      next.push(m2);
    }
    frontier = next;
  }
  return null;
}
function rec(area: number) {
  if (timeout) return;
  if ((++nodes & 1023) === 0 && Date.now() - t0 > SECS * 1000) { timeout = true; return; }
  let f = 0; while (f < N && owner[f] >= 0) f++;
  if (f === N) {
    if (placed.length !== K) return;
    for (const m of must) if (!used[m]) return;
    const ps = placed.map((p) => shapes[p.si]); const sol = placed.map((p) => p.cells);
    const v = distViolation(sol, ps, 4) ?? symViolation(sol);
    if (v) { console.log('late violation', v.info); return; }
    found++;
    console.log(`CLEAN k=${K}: ${ps.map((p) => p.name).join(' ')}  (nodes ${nodes}, ${Date.now() - t0} ms)`);
    console.log('  cells: ' + placed.map((p) => `${shapes[p.si].name}:${p.cells.join('.')}`).join(' '));
    if (RAND) timeout = true;
    return;
  }
  if (placed.length >= K) return;
  let opts = bucket[f];
  if (RAND) { opts = [...opts]; for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; } }
  for (const [si, cells] of opts) {
    if (used[si]) continue;
    let ok = true; for (const x of cells) if (owner[x] >= 0) { ok = false; break; }
    if (!ok) continue;
    const s = shapes[si]; used[si] = 1; cntBySize[s.size]--; placed.push({ si, cells });
    for (const x of cells) owner[x] = placed.length - 1;
    if (!budgetOK(area + s.size)) stats.budget++;
    else if (!violNew(placed.length - 1)) rec(area + s.size);
    for (const x of cells) owner[x] = -1; placed.pop(); used[si] = 0; cntBySize[s.size]++;
    if (timeout) return;
  }
}
rec(0);
console.log(`k=${K} maxS=${MAXS} ${RAND ? 'rand seed' : 'exhaustive'}: nodes ${nodes}, clean found ${found}, ${timeout ? 'TIMEOUT/STOP' : 'COMPLETE'}, ${Date.now() - t0} ms, prunes ${JSON.stringify(stats)}`);
void B; void placements; void ROT;
