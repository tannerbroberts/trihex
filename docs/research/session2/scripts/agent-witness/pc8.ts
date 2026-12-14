import { oneSided } from './lib.ts';
import { pairChar } from './pairchar.ts';
const S = oneSided(8); const t0 = Date.now(); let f = 0, n = 0;
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { n++;
  const [A, B] = S[i].size <= S[j].size ? [S[i], S[j]] : [S[j], S[i]];
  if (pairChar(A, B) || (A.size === B.size && pairChar(B, A))) f++; }
console.log(`size<=8: ${S.length} pieces, ${n} pairs, ${f} forbidden, ${Date.now() - t0} ms`);
