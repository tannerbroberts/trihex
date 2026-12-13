import { readFileSync } from 'node:fs';
import { type ShapeSet, contains } from './sets.ts';
import type { Witness } from './witness.ts';

/**
 * A proven statement about piece sets. `forbidden` lemmas say any set containing `requires` violates
 * each rule in `rules`, on boards of side n (exactly `n` if set, else every n ≥ `minN`, default 1).
 * `checks` lists how the statement was verified (verifyWitness, tests, census agreement).
 */
export interface Lemma {
  id: string; statement: string; rules: ('A' | 'B' | 'C')[]; kind: 'forbidden' | 'bound' | 'hand';
  n?: number; minN?: number; requires?: ShapeSet; witness?: Witness; proof?: string; checks: string[];
}

export const LEMMAS_PATH = 'research/out/lemmas.json';

export function loadLemmas(path = LEMMAS_PATH): Lemma[] {
  return JSON.parse(readFileSync(path, 'utf8')) as Lemma[];
}

export const appliesAt = (l: Lemma, rule: 'A' | 'B' | 'C', n: number) =>
  l.rules.includes(rule) && (l.n === undefined ? n >= (l.minN ?? 1) : l.n === n);

/**
 * First forbidden lemma whose required multiset `set` contains, for this rule and board side.
 * A rule-A violation is not a rule-B violation in general (the witness must fit inside the board),
 * so a lemma flags rule B only when it lists B itself.
 */
export function forbiddenBy(set: ShapeSet, lemmas: Lemma[], rule: 'A' | 'B', n: number): Lemma | null {
  for (const l of lemmas)
    if (l.kind === 'forbidden' && l.requires && appliesAt(l, rule, n) && contains(set, l.requires)) return l;
  return null;
}
