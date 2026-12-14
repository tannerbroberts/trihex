import { readFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const T = JSON.parse(readFileSync(`${D}/triples-6.json`, 'utf8'));
let none = 0; const cnt: Record<number, number> = {};
for (const o of T) { if (!o.w) continue; let n = 0; for (let p = 0; p < 3; p++) { const s = new Set(o.w.t1[p]); if (o.w.t2[p].some((q: number) => s.has(q))) n++; } cnt[n] = (cnt[n] ?? 0) + 1; if (!n) none++; }
console.log('found triple witnesses by # self-overlapping pieces', cnt);
