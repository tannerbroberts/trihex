import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ratchet } from '../../research/core/ratchet.ts';
import { appliesAt, loadLemmas } from '../../research/core/lemmas.ts';

interface Row { setKey: string; pieces: number; score: number; rules: Record<string, string> }
const maxPiece = (setKey: string) => Math.max(...setKey.split('|').map((p) => p.slice(p.indexOf('x') + 1).split(';').length));

/** Census best per k among rows passing the rule with largest piece ≤ M (rows hold every C-pass set). */
function censusBestByK(n: number, rule: 'A' | 'B' | 'C', M: number): Map<number, number> {
  const c = JSON.parse(readFileSync(`research/out/census-N${n}.json`, 'utf8'));
  const best = new Map<number, number>();
  for (const r of c.rows as Row[])
    if (r.rules[rule] === 'pass' && maxPiece(r.setKey) <= M) best.set(r.pieces, Math.max(best.get(r.pieces) ?? 0, r.score));
  return best;
}

const opts = { nodeCap: 20_000_000, finderCap: 2_000_000 };

describe('ratchet', () => {
  for (const [n, M] of [[1, 6], [2, 8]] as const)
    for (const rule of ['A', 'B', 'C'] as const)
      it(`reproduces census on H_${n} under ${rule}`, () => {
        const cb = censusBestByK(n, rule, M);
        for (let k = 1; k <= 6 * n * n; k++) {
          const r = ratchet(n, rule, { k, maxPieceSize: M, ...opts });
          expect(r.status, `k=${k}`).toBe('proven');
          expect(r.best?.score ?? 0, `k=${k}`).toBe(cb.get(k) ?? 0);
        }
      }, 1_800_000);

  it('cuts are justified', () => {
    const ids = new Map(loadLemmas().map((l) => [l.id, l]));
    for (const rule of ['A', 'B', 'C'] as const)
      for (const k of [3, 4, 6, 12]) {
        const r = ratchet(2, rule, { k, maxPieceSize: 8, ...opts });
        for (const c of r.cuts) {
          if (!c.lemma) { expect(c.reason.startsWith('tiling:')).toBe(true); continue; }
          const l = ids.get(c.lemma);
          expect(l, c.lemma).toBeDefined();
          expect(appliesAt(l!, rule, 2)).toBe(true);
          if (rule === 'C') expect(l!.kind).not.toBe('forbidden');
        }
      }
  }, 1_800_000);

  it('stops at the deadline even when every leaf is cut', () => {
    const t = Date.now();
    const r = ratchet(3, 'C', { k: 7, maxPieceSize: 8, ...opts, deadline: t + 1000 });
    expect(r.status).toBe('open');
    expect(Date.now() - t).toBeLessThan(5000);
  }, 30_000);
});
