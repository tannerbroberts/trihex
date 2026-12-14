import { CAT } from './board.ts';
import { rigidSearch } from './rigidsearch.ts';
const prof = process.argv[2] ?? 'all12'; const cap = Number(process.argv[3] ?? 2e6);
const smalls = CAT.filter((s) => s.size <= 5);
const profiles: Record<string, [string[], number[]]> = {
  all12: [[], [6, 7]], noT3: [['3.0'], [6]],
};
let mand = smalls, opt = CAT.filter((s) => s.size === 6 || s.size === 7);
if (prof === 'noT3') { mand = smalls.filter((s) => s.name !== '3.0'); opt = CAT.filter((s) => s.size === 6); }
if (prof === 'free') { mand = [CAT.find(s=>s.name==='2.0')!]; opt = CAT.filter((s) => s.size >= 3 && s.size <= 7); } // free choice, k not forced
const t0 = Date.now(); let found = 0;
const r = rigidSearch(mand, opt, { nodeCap: cap, shuffle: process.env.SHUF === '1', onSol: (sol) => { found++; console.log('RIGID k=' + sol.length, JSON.stringify(sol.map(([s, c]) => [s.name, c]))); return true; } });
console.log(prof, r, 'found', found, (Date.now() - t0) / 1000, 's');
