import { catalog } from '../../../scripts/agent-kbound/lib.ts';
const t=Date.now(); const C = catalog(9); const by: Record<number, number> = {}; for (const s of C) by[s.size]=(by[s.size]??0)+1;
console.log(by, Date.now()-t, 'ms');
