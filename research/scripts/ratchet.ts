/**
 * Proof-logged ratchet over piece counts:
 *   npx tsx research/scripts/ratchet.ts --n 3 --rule A --k-from 1 --k-to 54 --max-piece 8 --cap-seconds 600
 * k walks from --k-from to --k-to (either direction) under one shared deadline. Each finished or
 * timed-out k is merged into research/out/ratchet-N<n>-<rule>.json by k, so an upward and a
 * downward sweep can fill the same file.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CUT_LOG_LIMIT, ratchet } from '../core/ratchet.ts';
import { loadLemmas } from '../core/lemmas.ts';

const arg = (name: string, dflt: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : dflt;
};
const ruleArg = process.argv[process.argv.indexOf('--rule') + 1];
if (!['A', 'B', 'C'].includes(ruleArg)) throw new Error('--rule A|B|C');
const rule = ruleArg as 'A' | 'B' | 'C';
const n = arg('n', 3);
const kFrom = arg('k-from', 1);
const kTo = arg('k-to', 6 * n * n);
const maxPieceSize = arg('max-piece', 8);
const capSeconds = arg('cap-seconds', 600);
const nodeCap = arg('node-cap', 20_000_000);
const finderCap = arg('finder-cap', 2_000_000);
/** Cuts kept per k in the file; cutCounts always holds the full tally. */
const CUTS_PER_K = 200;

const file = `research/out/ratchet-N${n}-${rule}.json`;
type Entry = Record<string, unknown> & { k: number; maxPieceSize: number };
const prev: { entries?: Entry[] } = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const entries = new Map<number, Entry>((prev.entries ?? []).map((e) => [e.k, e]));
const lemmas = loadLemmas();
const deadline = Date.now() + capSeconds * 1000;
const step = kTo >= kFrom ? 1 : -1;

const save = () => {
  const list = [...entries.values()].sort((a, b) => a.k - b.k);
  const proven = list.filter((e) => e.status === 'proven');
  const best = list.reduce<Entry | null>((m, e) => ((e.bestScore as number) > ((m?.bestScore as number) ?? 0) ? e : m), null);
  mkdirSync('research/out', { recursive: true });
  writeFileSync(file, JSON.stringify({
    n, rule, cutLogLimit: CUT_LOG_LIMIT, cutsPerK: CUTS_PER_K,
    provenK: proven.map((e) => e.k), openK: list.filter((e) => e.status !== 'proven').map((e) => e.k),
    best: best ? { k: best.k, score: best.bestScore, setKey: best.bestSetKey, status: best.status } : null,
    entries: list,
  }, null, 1));
};

for (let k = kFrom; step > 0 ? k <= kTo : k >= kTo; k += step) {
  if (Date.now() > deadline) break;
  const t0 = Date.now();
  const r = ratchet(n, rule, { k, maxPieceSize, nodeCap, finderCap, deadline, lemmas });
  const old = entries.get(k);
  // never replace a proven result for the same piece bound with an open one
  if (!(old && old.status === 'proven' && r.status === 'open' && old.maxPieceSize === maxPieceSize)) {
    entries.set(k, {
      k, maxPieceSize, status: r.status, runtimeMs: Date.now() - t0,
      bestScore: r.best?.score ?? 0, bestSetKey: r.best?.setKey ?? null, best: r.best,
      leaves: r.leaves, evaluated: r.evaluated, cutCounts: r.cutCounts,
      openLeaves: r.openLeaves.slice(0, 50), openLeafCount: r.openLeaves.length,
      cuts: r.cuts.slice(0, CUTS_PER_K),
    });
  }
  save();
  console.error(`k=${k} ${r.status} best=${r.best?.score ?? 0} leaves=${r.leaves} eval=${r.evaluated} ${Date.now() - t0}ms`);
}
save();
console.log(file);
