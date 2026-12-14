import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const S = d.shapes; const deg = new Array(S.length).fill(0); const adj: number[][] = S.map(() => []);
for (const [a, b] of d.forb) { deg[a]++; deg[b]++; adj[a].push(b); adj[b].push(a); }
for (const s of S) if (s.size <= 5 || deg[s.id] > 3) console.log(s.name, 'imb', s.imb, 'rs', s.rotSym, 'mir', S[s.mirror].name, 'deg', deg[s.id], adj[s.id].map((j: number) => S[j].name).join(' '));
const mp = d.forb.filter(([a, b]: number[]) => S[a].mirror === b).length;
console.log('mirror pairs forbidden', mp, 'of', S.filter((s: any) => s.mirror > s.id).length);
console.log('deg hist', deg.reduce((m: any, x: number) => (m[x] = (m[x] ?? 0) + 1, m), {}));
