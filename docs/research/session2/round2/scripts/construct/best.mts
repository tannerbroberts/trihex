// best.mts <jsonl...> -> prints best f per file, writes best overall to best-<f>.json
import { readFileSync, writeFileSync } from 'node:fs';
let top: any = null;
for (const f of process.argv.slice(2)) { const rows = readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)); const b = rows.reduce((a, r) => (r.f > a.f ? r : a)); console.log(f.split('/').pop(), b.f, 'k', b.k, 'u', b.u); if (!top || b.f > top.f) top = b; writeFileSync(f.replace('.jsonl', '.best.json'), JSON.stringify(b.pieces)); }
console.log('top', top.f);
