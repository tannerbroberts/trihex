import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync('/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/pairs-8.json', 'utf8'));
const S = d.shapes as any[]; const bad = new Set(d.forb.map(([a, b]: number[]) => `${a},${b}`));
const F = (a: number, b: number) => bad.has(a < b ? `${a},${b}` : `${b},${a}`);
const small = S.filter((s) => s.size <= 5).map((s) => s.id), hex = S.filter((s) => s.size === 6).map((s) => s.id);
const nm = (i: number) => S[i].name;
console.log('hex-hex forbidden:', hex.flatMap((a) => hex.filter((b) => b > a && F(a, b)).map((b) => nm(a) + '-' + nm(b))).join(' '));
const alpha = (V: number[]) => { let best = 0; const rec = (i: number, ch: number[]) => { if (ch.length + V.length - i <= best) return; if (i === V.length) { best = ch.length; return; } if (ch.every((c) => !F(c, V[i]))) rec(i + 1, [...ch, V[i]]); rec(i + 1, ch); }; rec(0, []); return best; };
const rows: any[] = []; let globalMax = 0;
for (let m = 0; m < 1 << small.length; m++) {
  const T = small.filter((_, i) => m >> i & 1);
  if (T.some((a, i) => T.some((b, j) => j > i && F(a, b)))) continue;
  const area = T.reduce((x, i) => x + S[i].size, 0), sav = T.reduce((x, i) => x + 6 - S[i].size, 0);
  const H = hex.filter((h) => T.every((t) => !F(t, h)));
  const a = alpha(H);
  const h = Math.min(a, Math.floor((96 - area) / 6));
  const k = T.length + h + Math.floor((96 - area - 6 * h) / 7);
  globalMax = Math.max(globalMax, k);
  if (sav >= 6 || k >= 16) rows.push({ T: T.map(nm).join(' ') || '∅', area, sav, compatHex: H.length, alpha: a, kmax: k });
}
rows.sort((x, y) => y.kmax - x.kmax || y.sav - x.sav);
console.table(rows);
console.log('max k over all independent small sets:', globalMax);
