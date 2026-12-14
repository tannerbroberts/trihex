// Certificate check for clean tilings: print cell coordinates, re-verify that the tiling is a valid H_4 tiling by
// distinct one-sided pieces with (a) no <=4-piece re-tiling of any 2..4 pieces (all subsets, connected or not) and
// (b) no rotationally symmetric edge-connected union of 2..k-1 pieces. Check (b) twice: with lib.fold, and with the
// repo's orientations() count (as in recheck.mts). Usage: npx tsx cert.mts "name:i.i.i name:i.i ..."
import { orientations } from '../../../../../../src/core/pieces.ts';
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { B, N, ROT, mkPiece, distViolation, symViolation, adjacency, type P } from './lib.ts';
const CAT = catalog(9);
const parts = process.argv[2].trim().split(/\s+/).map((t) => { const [n, cs] = t.split(':'); return { n, cells: cs.split('.').map(Number) }; });
const ps: P[] = parts.map((p) => mkPiece(p.cells.map((i) => B.cells[i]), p.n));
const sol = parts.map((p) => p.cells);
// tiling sanity
const cov = new Set(sol.flat()); if (cov.size !== N || sol.flat().length !== N) throw new Error('not a tiling');
if (new Set(ps.map((p) => p.key)).size !== ps.length) throw new Error('repeated shape');
for (const p of ps) { const c = CAT.find((s) => s.name === p.name)!; if (mkPiece(c.cells).key !== p.key) throw new Error('name mismatch ' + p.name); }
console.log('k', ps.length, 'sizes', ps.map((p) => p.size).join(','));
console.log('dist', distViolation(sol, ps, 4)?.info ?? 'none');
console.log('sym (fold)', symViolation(sol)?.info ?? 'none');
// independent symmetric-union scan by orientation count
const adj = adjacency(sol); const k = sol.length; let symFound = '';
const seen = new Set<number>(); let fr = sol.map((_, i) => 1 << i);
while (fr.length && !symFound) { const nx: number[] = []; for (const m of fr) for (let i = 0; i < k; i++) if (m & (1 << i)) for (const j of adj[i]) { const m2 = m | (1 << j); if (m2 === m || seen.has(m2)) continue; seen.add(m2); const cnt = m2.toString(2).replace(/0/g, '').length; if (cnt >= k) continue; const R = []; for (let t = 0; t < k; t++) if (m2 & (1 << t)) R.push(...sol[t].map((x) => B.cells[x])); if (orientations(R, ROT).length < 6) { symFound = `${cnt} pieces`; break; } nx.push(m2); } fr = nx; }
console.log('sym (orientations)', symFound || 'none', `(${seen.size} connected unions scanned)`);
for (const p of parts) console.log(`${p.n}: ${p.cells.map((i) => `(${B.cells[i].x},${B.cells[i].y})`).join(' ')}`);
