// Round 3, k = 18/19. Core: catalog, H_4 placements, partial-tiling swap / symmetry tests.
import { makeBoard, type Cell } from '../../../../../../src/core/geometry.ts';
import { placements } from '../../../../../../src/core/pieces.ts';
import { catalog, ROT } from '../../../scripts/agent-kbound/lib.ts';

export const B = makeBoard(4);
export const N = B.cells.length; // 96
export const NB = B.neighbors;

export interface Sh { id: number; name: string; size: number; cells: Cell[]; mirror: number; pl: number[][]; plAt: number[][][] /* by min cell */ }

export function shapes(maxSize: number): Sh[] {
  const cat = catalog(maxSize);
  return cat.map((s) => {
    const pl = placements(B, s.cells, ROT).map((p) => [...p.cells].sort((a, b) => a - b));
    const plAt: number[][][] = Array.from({ length: N }, () => []);
    for (const c of pl) plAt[c[0]].push(c);
    return { id: s.id, name: s.name, size: s.size, cells: s.cells, mirror: s.mirrorId, pl, plAt };
  });
}

// ---- 180 and 120 degree rotations as cell maps (same construction as round2 local lib) ----
const rotO = (c: Cell): Cell => ({ x: -c.y, y: c.x + c.y });
export const ROTMAPS: Int16Array[] = (() => {
  const out: Int16Array[] = []; const seen = new Set<string>();
  const r2 = (c: Cell) => rotO(rotO(c));
  for (const p of B.cells) for (const q of B.cells) {
    const up = (c: Cell) => ((c.x % 3) + 3) % 3 === 1;
    if (up(p) !== up(q)) {
      const a = p.x + q.x, b = p.y + q.y, key = `h${a},${b}`; if (seen.has(key)) continue; seen.add(key);
      out.push(Int16Array.from(B.cells, (c) => B.index.get(`${a - c.x},${b - c.y}`) ?? -1));
    } else {
      const rp = r2(p), tx = q.x - rp.x, ty = q.y - rp.y, key = `t${tx},${ty}`; if (seen.has(key)) continue; seen.add(key);
      out.push(Int16Array.from(B.cells, (c) => { const r = r2(c); return B.index.get(`${r.x + tx},${r.y + ty}`) ?? -1; }));
    }
  }
  return out;
})();

/** Partial tiling state. own[c] = index into placed, or -1. */
export interface St { own: Int16Array; placed: { s: Sh; cells: number[] }[] }

/** Is there a re-tiling of the union of pieces Q (indices into placed) in which every piece moves? Returns it or null. */
export function allMove(st: St, Q: number[], keepAllowed = false): number[][] | null {
  const inR = new Uint8Array(N); const hole: number[] = [];
  for (const q of Q) for (const c of st.placed[q].cells) { inR[c] = 1; hole.push(c); }
  hole.sort((a, b) => a - b);
  const cand: number[][][] = [];
  for (const q of Q) {
    const { s, cells } = st.placed[q]; const key = cells.join(','); const out: number[][] = [];
    for (const c of hole) for (const p of s.plAt[c]) {
      let ok = true; for (const x of p) if (!inR[x]) { ok = false; break; }
      if (ok && (keepAllowed || p.join(',') !== key)) out.push(p);
    }
    if (!out.length) return null;
    cand.push(out);
  }
  const used = new Uint8Array(Q.length); const ch: number[][] = new Array(Q.length);
  const rec = (pos: number): boolean => {
    while (pos < hole.length && inR[hole[pos]] !== 1) pos++;
    if (pos === hole.length) return true;
    const cell = hole[pos];
    for (let j = 0; j < Q.length; j++) {
      if (used[j]) continue;
      for (const p of cand[j]) {
        if (p[0] !== cell) continue;
        let ok = true; for (const x of p) if (inR[x] !== 1) { ok = false; break; }
        if (!ok) continue;
        for (const x of p) inR[x] = 2; used[j] = 1; ch[j] = p;
        if (rec(pos + 1)) return true;
        for (const x of p) inR[x] = 1; used[j] = 0;
      }
    }
    return false;
  };
  return rec(0) ? ch : null;
}

/** All tilings of the union of Q by Q's shapes (cap). Each as list of placements aligned with Q. */
export function allTilings(st: St, Q: number[], cap = 1000): number[][][] {
  const inR = new Uint8Array(N); const hole: number[] = [];
  for (const q of Q) for (const c of st.placed[q].cells) { inR[c] = 1; hole.push(c); }
  hole.sort((a, b) => a - b);
  const cand = Q.map((q) => { const s = st.placed[q].s; const o: number[][] = []; for (const c of hole) for (const p of s.plAt[c]) if (p.every((x) => inR[x])) o.push(p); return o; });
  const out: number[][][] = []; const used = new Uint8Array(Q.length); const ch: number[][] = new Array(Q.length);
  const rec = (pos: number) => {
    if (out.length >= cap) return;
    while (pos < hole.length && inR[hole[pos]] !== 1) pos++;
    if (pos === hole.length) { out.push([...ch]); return; }
    const cell = hole[pos];
    for (let j = 0; j < Q.length; j++) {
      if (used[j]) continue;
      for (const p of cand[j]) {
        if (p[0] !== cell) continue;
        let ok = true; for (const x of p) if (inR[x] !== 1) { ok = false; break; }
        if (!ok) continue;
        for (const x of p) inR[x] = 2; used[j] = 1; ch[j] = p;
        rec(pos + 1);
        for (const x of p) inR[x] = 1; used[j] = 0;
      }
    }
  };
  rec(0); return out;
}

export function adjOf(st: St): number[][] {
  const k = st.placed.length; const adj: Set<number>[] = Array.from({ length: k }, () => new Set());
  for (let i = 0; i < k; i++) for (const x of st.placed[i].cells) for (const y of NB[x]) { const o = st.own[y]; if (o >= 0 && o !== i) adj[i].add(o); }
  return adj.map((s) => [...s]);
}

/** Connected sets of placed pieces containing q, sizes 2..maxM. */
export function connSets(adj: number[][], q: number, maxM: number): number[][] {
  const res: number[][] = []; const seen = new Set<string>(); let fr = [[q]];
  for (let m = 2; m <= maxM && fr.length; m++) {
    const nx: number[][] = [];
    for (const S of fr) for (const i of S) for (const j of adj[i]) {
      if (S.includes(j)) continue;
      const S2 = [...S, j].sort((a, b) => a - b); const key = S2.join(','); if (seen.has(key)) continue; seen.add(key);
      res.push(S2); nx.push(S2);
    }
    fr = nx;
  }
  return res;
}

/** Symmetric edge-connected union (>= 2 pieces, not whole board) among placed pieces, using closures per rotation. */
export function symUnion(st: St, adj: number[][], mustContain = -1): number[] | null {
  const k = st.placed.length; const total = st.placed.reduce((t, p) => t + p.cells.length, 0);
  for (const rho of ROTMAPS) {
    const live: boolean[] = new Array(k).fill(false); const succ: Set<number>[] = Array.from({ length: k }, () => new Set());
    for (let p = 0; p < k; p++) {
      let ok = true;
      for (const c of st.placed[p].cells) { const r = rho[c]; if (r < 0 || st.own[r] < 0) { ok = false; break; } succ[p].add(st.own[r]); }
      live[p] = ok;
    }
    let ch = true;
    while (ch) { ch = false; for (let p = 0; p < k; p++) if (live[p]) for (const q of succ[p]) if (!live[q]) { live[p] = false; ch = true; break; } }
    const cl: number[][] = [];
    for (let p = 0; p < k; p++) if (live[p]) {
      const c = new Set([p]); const fr = [p];
      while (fr.length) { const b = fr.pop()!; for (const q of succ[b]) if (!c.has(q)) { c.add(q); fr.push(q); } }
      cl.push([...c].sort((a, b) => a - b));
    }
    if (!cl.length) continue;
    // unions of closures (dedup), small family in practice
    const fam = new Map<string, number[]>([['', []]]);
    for (const c of cl) {
      for (const f of [...fam.values()]) { const u = [...new Set([...f, ...c])].sort((a, b) => a - b); fam.set(u.join(','), u); }
    }
    for (const U of fam.values()) {
      if (U.length < 2) continue;
      if (mustContain >= 0 && !U.includes(mustContain)) continue;
      const area = U.reduce((t, p) => t + st.placed[p].cells.length, 0);
      if (area === N) continue;
      // edge-connected?
      const inU = new Set(U); const seen = new Set([U[0]]); const fr = [U[0]];
      while (fr.length) { const b = fr.pop()!; for (const q of adj[b]) if (inU.has(q) && !seen.has(q)) { seen.add(q); fr.push(q); } }
      if (seen.size === U.length) return U;
    }
  }
  void total; return null;
}

/** <=4-swap among connected sets containing q (sound, not complete: trades skipped). */
export function swapNew(st: St, adj: number[][], q: number): number[] | null {
  for (const Q of connSets(adj, q, 4)) if (allMove(st, Q)) return Q;
  return null;
}

/** Set-level patch prune (patch-transfer lemma): for connected patches Q containing q with |Q| <= maxM,
 *  every tiling T of H_Q by Q's shapes gives a partial tiling P' = (P \ Q) u T that every completion shares.
 *  Violation if two tilings of H_Q differ in 1..4 pieces, or some P' has a connected <=4 swap / symmetric union
 *  touching a moved piece. Returns a description or null. */
export function patchViol(st: St, adj: number[][], q: number, maxM: number, capT = 64): string | null {
  for (const Q of connSets(adj, q, maxM)) {
    if (Q.length <= 4) { if (allMove(st, Q)) return `swap${Q.length}`; continue; }
    const T = allTilings(st, Q, capT);
    if (T.length < 2) continue;
    const keys = T.map((t) => t.map((p) => p.join(',')));
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      let d = 0; for (let a = 0; a < Q.length; a++) if (keys[i][a] !== keys[j][a]) d++;
      if (d <= 4) return `patch${Q.length}-d${d}`;
    }
    // alternative partials
    const cur = Q.map((x) => st.placed[x].cells.join(','));
    for (let i = 0; i < T.length; i++) {
      if (keys[i].every((k, a) => k === cur[a])) continue;
      const saved = Q.map((x) => st.placed[x].cells);
      for (const x of Q) for (const c of st.placed[x].cells) st.own[c] = -1;
      Q.forEach((x, a) => { st.placed[x] = { s: st.placed[x].s, cells: T[i][a] }; for (const c of T[i][a]) st.own[c] = x; });
      const adj2 = adjOf(st); let hit: string | null = null;
      for (const x of Q) { if (hit) break; const sw = swapNew(st, adj2, x); if (sw) hit = `alt${Q.length}-swap${sw.length}`; }
      if (!hit && symUnion(st, adj2)) hit = `alt${Q.length}-sym`;
      for (const x of Q) for (const c of st.placed[x].cells) st.own[c] = -1;
      Q.forEach((x, a) => { st.placed[x] = { s: st.placed[x].s, cells: saved[a] }; for (const c of saved[a]) st.own[c] = x; });
      if (hit) return hit;
    }
  }
  return null;
}
