import { oneSided } from './lib.ts';
import { countTilings } from './naive.ts';
import { readFileSync } from 'fs';
const S = oneSided(6); const T = JSON.parse(readFileSync('/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness/triples-6.json', 'utf8'));
let n = 0; const t0 = performance.now();
for (let r = 0; r < 20; r++) for (const o of T) { const region = o.w.t1.flat(); countTilings(region, o.ids.map((i: number) => S[i]), 99); n++; }
console.log(`hole tests ${n}, ${((performance.now() - t0) / n * 1000).toFixed(1)} µs each (18-cell triple holes, full count)`);
