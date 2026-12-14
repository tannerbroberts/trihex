import { oneSided, K, type OS, tileable } from './lib.ts';
import { countTilings } from './naive.ts';
import { makeBoard } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { readFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const n = Number(process.argv[2] ?? 3), TRIALS = Number(process.argv[3] ?? 200), maxS = 7;
const S = oneSided(maxS); const board = makeBoard(n); const NC = board.cells.length;
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-7.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const tri7 = new Set<string>(); // minimal forbidden triples from shards, if present
try { for (let s = 0; s < 6; s++) for (const o of JSON.parse(readFileSync(`${D}/tri7-shard${s}.json`, 'utf8')).out) tri7.add([...o.ids].sort((a: number, b: number) => a - b).join(',')); } catch {}
const haveTri = tri7.size > 0;
const fp = (i: number, j: number) => forb.has(`${Math.min(i, j)},${Math.max(i, j)}`);
const planeForbTriple = (a: number, b: number, c: number) => fp(a, b) || fp(a, c) || fp(b, c) || tri7.has([a, b, c].sort((x, y) => x - y).join(','));
const ck = (i: number) => K(board.cells[i].x, board.cells[i].y);
let seed = Number(process.argv[4] ?? 7); const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
function randomSet(): OS[] { for (;;) { const pool = [...S]; const out: OS[] = []; let a = 0;
  while (a < NC) { const cand = pool.filter((p) => p.size <= NC - a && (NC - a - p.size === 0 || NC - a - p.size >= 2)); if (!cand.length) break;
    // bias towards small pieces for more solutions
    const p = cand[Math.floor(Math.pow(rnd(), 1.7) * cand.length)]; out.push(p); a += p.size; pool.splice(pool.indexOf(p), 1); }
  if (a === NC) return out; } }
/** local check: returns true if some solution has a <=3-piece swap. Also counts holes examined. */
function localInvalid(set: OS[], sols: Int16Array[], usePlane: boolean, st: { holes: number }): boolean {
  const k = set.length;
  const trade: number[][] = []; // [a,b,c] with c = a ⊔ b
  for (let c = 0; c < k; c++) for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) if (a !== c && b !== c && set[a].size + set[b].size === set[c].size && tileable(set[c].orients[0].map((q) => K(q.x, q.y)), [set[a], set[b]])) trade.push([a, b, c]);
  for (const s of sols) {
    const cells: number[][] = Array.from({ length: k }, () => []);
    s.forEach((p, i) => cells[p].push(ck(i)));
    const adj = Array.from({ length: k }, () => new Set<number>());
    s.forEach((p, i) => { for (const j of board.neighbors[i]) if (s[j] !== p) adj[p].add(s[j]); });
    const test = (Q: number[]) => { st.holes++; return countTilings(Q.flatMap((q) => cells[q]), Q.map((q) => set[q])) >= 2; };
    if (k <= 3) continue;
    for (let a = 0; a < k; a++) for (const b of adj[a]) if (a < b) {
      if (!usePlane || fp(set[a].id, set[b].id)) if (test([a, b])) return true;
    }
    const seen = new Set<string>();
    for (let m = 0; m < k; m++) { const nb = [...adj[m]]; for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) {
      const Q = [m, nb[i], nb[j]].sort((x, y) => x - y); const key = Q.join(); if (seen.has(key)) continue; seen.add(key);
      if (usePlane && !(haveTri ? planeForbTriple(set[Q[0]].id, set[Q[1]].id, set[Q[2]].id) : true)) continue;
      if (test(Q)) return true; } }
    for (const Q of trade) if (test(Q)) return true;
  }
  return false;
}
function groundInvalid(sols: Int16Array[], k: number): boolean {
  for (let x = 0; x < sols.length; x++) for (let y = x + 1; y < sols.length; y++) {
    const diff = new Set<number>(); let shared = false;
    // piece p differs iff its cell set differs
    const pc = (s: Int16Array) => { const r: string[] = Array.from({ length: k }, () => ''); s.forEach((p, i) => (r[p] += i + ',')); return r; };
    const A = pc(sols[x]), B = pc(sols[y]); let d = 0; for (let p = 0; p < k; p++) if (A[p] !== B[p]) d++; else shared = true;
    if (d >= 1 && d <= 3 && shared) return true; void diff;
  }
  return false;
}
let tried = 0, withSol = 0, multi = 0, agree = 0, agreeP = 0, inval = 0, planeInvalid = 0, planeInvalidButValid = 0; let holes = 0, holesP = 0, solsTot = 0;
const t0 = Date.now();
while (tried < TRIALS && Date.now() - t0 < 150000) { tried++;
  const set = randomSet();
  const sols: Int16Array[] = []; let nodes = 0, capped = false;
  for (const e of solve(board, set.map((p, i) => ({ id: i, cells: p.cells })), { moves: { rotate: true, flip: false }, symmetryBreak: false })) {
    if (e.t === 'solution') sols.push(e.assign); else if (e.t === 'place' && ++nodes > 3e5) { capped = true; break; } }
  if (capped || !sols.length) continue; withSol++; if (sols.length > 1) multi++; solsTot += sols.length;
  const g = groundInvalid(sols, set.length); const s1 = { holes: 0 }, s2 = { holes: 0 };
  const l = localInvalid(set, sols, false, s1), lp = localInvalid(set, sols, true, s2); holes += s1.holes; holesP += s2.holes;
  if (g === l) agree++; if (g === lp) agreeP++; if (g) inval++;
  const ids = set.map((p) => p.id); let pi = false;
  for (let a = 0; a < ids.length && !pi; a++) for (let b = a + 1; b < ids.length && !pi; b++) { if (fp(ids[a], ids[b])) pi = true; else if (haveTri) for (let c = b + 1; c < ids.length; c++) if (planeForbTriple(ids[a], ids[b], ids[c])) { pi = true; break; } }
  if (pi) { planeInvalid++; if (!g) planeInvalidButValid++; }
}
console.log(`H_${n}: sets tried ${tried}, with solutions ${withSol} (multi ${multi}, raw sols ${solsTot}); ground-invalid ${inval}; local agrees ${agree}/${withSol}; local+plane-filter agrees ${agreeP}/${withSol}; holes examined ${holes} vs filtered ${holesP}; plane-invalid ${planeInvalid}, of which board-valid ${planeInvalidButValid} (triple table loaded: ${haveTri})`);
