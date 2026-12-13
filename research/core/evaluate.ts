import type { Board } from '../../src/core/geometry.ts';
import { type ShapeSet, pieceCount, rawSolutions, scoreOf, setKey } from './sets.ts';
import { type Verdict, ruleC } from './ruleC.ts';
import { findWitness } from './ambiguity.ts';

export interface Evaluation {
  n: number; setKey: string; pieces: number; raw: number; unique: number; score: number;
  candidate: boolean; capped: boolean; rules: { A?: Verdict; B?: Verdict; C: Verdict };
}
export interface EvalOpts { nodeCap?: number; rules?: ('A' | 'B')[]; finderCap?: number }

/** Solve, score and rule-check one set. Score is 0 unless the set is a candidate (solved uncapped, ≥1 solution). */
export function evaluate(board: Board, set: ShapeSet, opts: EvalOpts = {}): Evaluation {
  const { solutions, capped } = rawSolutions(board, set, opts.nodeCap);
  const s = scoreOf(board, solutions, set);
  const candidate = s.raw > 0 && !capped;
  const C: Verdict = capped ? 'open' : ruleC(solutions).verdict;
  const rules: Evaluation['rules'] = { C };
  for (const rule of opts.rules ?? []) {
    const r = findWitness(set, { rule, n: board.n, board, nodeCap: opts.finderCap });
    rules[rule] = r.status === 'found' ? 'fail' : r.status === 'none' ? 'pass' : 'open';
  }
  return {
    n: board.n, setKey: setKey(set), pieces: pieceCount(set), raw: s.raw, unique: s.unique,
    score: candidate ? s.score : 0, candidate, capped, rules,
  };
}
