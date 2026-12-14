// Parse the piece lists printed in lemmas-u-bound.md, check connectivity + distinctness up to rotation, write JSON for verify.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { connected, rkey, orients } from './lib.ts';
const md = readFileSync('/Users/tannerbrobers/dev/trihex/docs/research/session2/lemmas-u-bound.md', 'utf8');
const blocks = [...md.matchAll(/```\n([\s\S]*?)```/g)].map((m) => m[1].trim().split('\n').map((l) => l.trim()).filter((l) => /^\[\d+\]/.test(l)));
blocks.filter((b) => b.length).forEach((b, i) => {
  const ps = b.map((l) => { const [, n, s] = l.match(/^\[(\d+)\]\s+(\S+)$/)!; const cells = s.split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; }); if (cells.length !== +n) throw new Error('size ' + l); return cells; });
  const conn = ps.every(connected); const keys = new Set(ps.map(rkey));
  console.log('block', i, 'k', ps.length, 'area', ps.reduce((s, p) => s + p.length, 0), 'allConnected', conn, 'distinctUpToRotation', keys.size === ps.length, 'orients', ps.map((p) => orients(p).length).join(','));
  writeFileSync(`${process.argv[2]}/docset${i}.json`, JSON.stringify({ pieces: b.map((l) => l.split(/\s+/)[1]) }));
});
