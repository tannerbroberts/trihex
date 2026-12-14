import { CAT, tile } from './board.ts';
// all 12 small mandatory + hex/hept optional -> forces k = 19 (area 51 + 4 hex + 3 hept)
const small = CAT.filter((s) => s.size <= 5), opt = CAT.filter((s) => s.size === 6 || s.size === 7);
const t0 = Date.now();
const r = tile(small, opt, (sol) => { console.log('k =', sol.length, sol.map(([s]) => s.name).join(' ')); console.log(JSON.stringify(sol.map(([s, c]) => [s.name, c]))); return true; }, 2e8);
console.log(r, (Date.now() - t0) / 1000, 's');
