// Algorithm X with dancing links. Primary columns must be covered exactly once; secondary at most once.
export class DLX {
  L: Int32Array; R: Int32Array; U: Int32Array; D: Int32Array; C: Int32Array; S: Int32Array; rowOf: Int32Array;
  n = 0; nPrim: number; cap: number;
  constructor(nPrim: number, nSec: number, cap: number) {
    this.cap = cap; const m = cap; this.nPrim = nPrim;
    this.L = new Int32Array(m); this.R = new Int32Array(m); this.U = new Int32Array(m); this.D = new Int32Array(m); this.C = new Int32Array(m); this.S = new Int32Array(nPrim + nSec + 1); this.rowOf = new Int32Array(m);
    const nc = nPrim + nSec;
    for (let i = 0; i <= nc; i++) { this.U[i] = this.D[i] = i; this.C[i] = i; this.L[i] = i; this.R[i] = i; }
    // header list: root 0 + primary 1..nPrim; secondary are self-linked
    for (let i = 0; i <= nPrim; i++) { this.R[i] = (i + 1) % (nPrim + 1); this.L[i] = (i + nPrim) % (nPrim + 1); }
    this.n = nc + 1;
  }
  addRow(row: number, cols: number[]) { // cols are 0-based column indices
    let first = -1;
    for (const c0 of cols) {
      const c = c0 + 1, x = this.n++;
      this.C[x] = c; this.rowOf[x] = row; this.S[c]++;
      this.U[x] = this.U[c]; this.D[x] = c; this.D[this.U[c]] = x; this.U[c] = x;
      if (first < 0) { first = x; this.L[x] = this.R[x] = x; } else { this.L[x] = this.L[first]; this.R[x] = first; this.R[this.L[first]] = x; this.L[first] = x; }
    }
  }
  cover(c: number) { const { L, R, U, D, C, S } = this; R[L[c]] = R[c]; L[R[c]] = L[c]; for (let i = D[c]; i !== c; i = D[i]) for (let j = R[i]; j !== i; j = R[j]) { U[D[j]] = U[j]; D[U[j]] = D[j]; S[C[j]]--; } }
  uncover(c: number) { const { L, R, U, D, C, S } = this; for (let i = U[c]; i !== c; i = U[i]) for (let j = L[i]; j !== i; j = L[j]) { S[C[j]]++; U[D[j]] = j; D[U[j]] = j; } R[L[c]] = c; L[R[c]] = c; }
  /** calls onSol(rows) for each solution; return true from onSol to stop. nodeCap limits search. */
  solve(onSol: (rows: number[]) => boolean | void, nodeCap = Infinity): { nodes: number; stopped: boolean } {
    const sol: number[] = []; let nodes = 0; let stopped = false;
    const rec = (): boolean => {
      if (++nodes > nodeCap) { stopped = true; return true; }
      const { R, D, S, C } = this;
      if (R[0] === 0) return !!onSol(sol.map((x) => this.rowOf[x]));
      let c = R[0], best = S[c];
      for (let j = R[c]; j !== 0; j = R[j]) if (S[j] < best) { best = S[j]; c = j; }
      if (best === 0) return false;
      this.cover(c);
      for (let r = D[c]; r !== c; r = D[r]) {
        sol.push(r); for (let j = this.R[r]; j !== r; j = this.R[j]) this.cover(C[j]);
        const stop = rec();
        for (let j = this.L[r]; j !== r; j = this.L[j]) this.uncover(C[j]); sol.pop();
        if (stop) { this.uncover(c); return true; }
      }
      this.uncover(c); return false;
    };
    rec(); return { nodes, stopped };
  }
}
