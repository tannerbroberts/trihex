import { oneSided, findWitness, rigidity, witnessAmong } from './lib.ts';
const S = oneSided(2, 7);
const bySize: Record<number, number> = {};
for (const s of S) bySize[s.length] = (bySize[s.length] ?? 0) + 1;
console.log('one-sided counts', bySize, S.length);
const t0 = Date.now();
console.log('lozenge+triamond', !!findWitness([S[0], S[1]]));
// pair table for sizes 2..6
const small = S.filter((s) => s.length <= 6);
let forb = 0, n = 0;
for (let i = 0; i < small.length; i++) for (let j = i + 1; j < small.length; j++) { n++; if (findWitness([small[i], small[j]])) forb++; }
console.log('pairs <=6', n, 'forbidden', forb, 'ms', Date.now() - t0);
console.log('rigidity by size', S.map((s) => `${s.length}:${rigidity(s)}`).join(' '));
