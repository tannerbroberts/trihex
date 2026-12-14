import { byName, tile } from './board.ts';
import { findSwap } from './rigid.ts';
// usage: count.ts names [nodeCap]  -> counts raw solutions (and non-rigid among first SAMPLE)
const set = process.argv[2].split(',').map((n) => byName.get(n)!);
let n = 0, nr = 0; const SAMPLE = Number(process.env.SAMPLE ?? 0); const t0 = Date.now();
const r = tile(set, [], (s) => { n++; if (n <= SAMPLE && findSwap(s)) nr++; }, Number(process.argv[3] ?? 2e8));
console.log({ k: set.length, raw: n, complete: !r.stopped, nodes: r.nodes, secs: (Date.now() - t0) / 1000, sampled: Math.min(n, SAMPLE), nonRigidInSample: nr });
