/// <reference lib="webworker" />
import { makeBoard, type Board } from '../../core/geometry.ts';
import { solutionKey } from '../../core/pieces.ts';
import { solve, type SolverEvent } from '../../core/solver.ts';
import type { FromWorker, ToWorker, WEvent, WStats } from './worker-protocol.ts';

let board: Board;
let gen: Generator<SolverEvent> | null = null;
let occ: Int16Array;
let keys = new Set<string>();
let stats: WStats = { steps: 0, nodes: 0, dead: 0, raw: 0, unique: 0 };
let done = false;
let running = false;

const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);

/** Advance one event; returns the wire event (or null when finished). */
function step(): WEvent | null {
  if (!gen || done) return null;
  const r = gen.next();
  if (r.done || r.value.t === 'done') { done = true; return null; }
  const e = r.value;
  stats.steps++;
  switch (e.t) {
    case 'place': stats.nodes++; for (const c of e.cells) occ[c] = e.piece; return e;
    case 'remove': for (const c of e.cells) occ[c] = -1; return e;
    case 'dead': stats.dead++; return e;
    case 'solution': {
      stats.raw++;
      const key = solutionKey(board, e.assign);
      if (!keys.has(key)) { keys.add(key); stats.unique++; }
      return { t: 'solution', key, assign: Array.from(e.assign) };
    }
  }
}

function runLoop() {
  if (!running) return;
  const fresh: { key: string; assign: number[] }[] = [];
  const dups: Record<string, number> = {};
  let lastDead: string | null = null;
  const until = performance.now() + 60;
  while (performance.now() < until) {
    for (let i = 0; i < 500; i++) {
      const before = stats.unique;
      const e = step();
      if (!e) break;
      if (e.t === 'dead') lastDead = e.reason;
      else if (e.t === 'solution') {
        if (stats.unique > before) fresh.push({ key: e.key, assign: e.assign });
        else dups[e.key] = (dups[e.key] ?? 0) + 1;
      }
    }
    if (done) break;
  }
  post({ t: 'snap', occ: Array.from(occ), stats, fresh, dups, lastDead, done });
  if (done) running = false;
  else setTimeout(runLoop, 0);
}

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const m = ev.data;
  if (m.t === 'init') {
    board = makeBoard(m.n);
    occ = new Int16Array(board.cells.length).fill(-1);
    keys = new Set(m.knownKeys);
    stats = { steps: 0, nodes: 0, dead: 0, raw: 0, unique: 0 };
    done = false; running = false;
    gen = solve(board, m.pieces, { moves: m.moves, symmetryBreak: m.symmetryBreak });
  } else if (m.t === 'pull') {
    running = false;
    const events: WEvent[] = [];
    for (let i = 0; i < m.n; i++) { const e = step(); if (!e) break; events.push(e); }
    post({ t: 'events', events, stats, done });
  } else if (m.t === 'run') {
    if (!running) { running = true; runLoop(); }
  } else if (m.t === 'pause') {
    running = false;
  }
};
