// Catalogue of legal 4-piece flips: 4 distinct one-sided pieces, all pairs/triples witness-free (rule A),
// tiling one connected-overlap region two ways with every piece moving.
import { oneSided, findWitness, dissects, kc, unk, rkey } from './lib.ts';
import { writeFileSync } from 'node:fs';
const maxSize = Number(process.argv[2] ?? 6);
const S = oneSided(2, maxSize);
const n = S.length;
const t0 = Date.now();
const pairBad = Array.from({ length: n }, () => new Uint8Array(n));
for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (findWitness([S[i], S[j]])) pairBad[i][j] = pairBad[j][i] = 1;
const triKey = (a: number, b: number, c: number) => [a, b, c].sort((x, y) => x - y).join(',');
const triBad = new Set<string>();
let triGood = 0;
for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (pairBad[i][j]) continue;
  for (let l = j + 1; l < n; l++) { if (pairBad[i][l] || pairBad[j][l]) continue;
    const ps = [S[i], S[j], S[l]];
    const bad = dissects(ps[0], ps[1], ps[2]) || dissects(ps[1], ps[2], ps[0]) || dissects(ps[2], ps[0], ps[1]) || !!findWitness(ps);
    if (bad) triBad.add(triKey(i, j, l)); else triGood++; } }
console.log(`n=${n} pairsBad=${pairBad.flat().reduce((s, r) => s + [...r].reduce((a, b) => a + b, 0), 0) / 2} triGood=${triGood} triBad(of pair-ok)=${triBad.size} ms=${Date.now() - t0}`);
const flips: any[] = [];
let quads = 0;
for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { if (pairBad[a][b]) continue;
  for (let c = b + 1; c < n; c++) { if (pairBad[a][c] || pairBad[b][c] || triBad.has(triKey(a, b, c))) continue;
    for (let d = c + 1; d < n; d++) { if (pairBad[a][d] || pairBad[b][d] || pairBad[c][d]) continue;
      if (triBad.has(triKey(a, b, d)) || triBad.has(triKey(a, c, d)) || triBad.has(triKey(b, c, d))) continue;
      quads++;
      const ps = [S[a], S[b], S[c], S[d]];
      const regions = new Map<string, { t1: number[][]; t2: number[][] }>();
      try {
        findWitness(ps, 2e7, (w) => { const cells = w.t1.flat().map(unk); const k = rkey(cells); if (!regions.has(k)) regions.set(k, w); return regions.size >= 50; });
      } catch { console.log('cap', a, b, c, d); }
      if (regions.size) flips.push({ ids: [a, b, c, d], sizes: ps.map((p) => p.length), area: ps.reduce((s, p) => s + p.length, 0), nRegions: regions.size,
        pieces: ps, examples: [...regions.values()].slice(0, 50).map((w) => ({ t1: w.t1.map((pl) => pl.map(unk)), t2: w.t2.map((pl) => pl.map(unk)) })) });
    } } }
flips.sort((x, y) => x.area - y.area);
console.log(`legal quads=${quads} flips=${flips.length} ms=${Date.now() - t0}`);
for (const f of flips.slice(0, 40)) console.log(f.area, f.sizes.join('+'), f.ids.join(','), 'regions', f.nRegions);
const hist: Record<number, number> = {}; for (const f of flips) hist[f.area] = (hist[f.area] ?? 0) + 1; console.log('by area', hist);
writeFileSync(`/private/tmp/claude-502/s/470044367580/scratchpad/agent-ubound/flips-${maxSize}.json`, JSON.stringify({ shapes: S, pairBad: pairBad.map((r) => [...r]), triBad: [...triBad], flips }));
