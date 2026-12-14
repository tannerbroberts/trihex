import { h, logo, toast } from '../dom.ts';
import { BoardView, boardThumb, pieceColor, pieceSvg } from '../svg.ts';
import { makeBoard, type Board, type Cell } from '../../core/geometry.ts';
import { type Piece, type MoveOpts, matchingSym, normalize } from '../../core/pieces.ts';
import { carve } from '../../core/carve.ts';
import { mulberry32 } from '../../core/rng.ts';
import type { FromWorker, ToWorker, WEvent, WStats } from './worker-protocol.ts';
import { SetStore } from './set-store.ts';
import type { SavedSet } from '../../core/saved-set.ts';
import SolverWorker from './solver.worker.ts?worker';

interface Solution { key: string; assign: number[]; count: number; saved: boolean; at: number }
interface SetSummary { id: string; name: string; n: number; updatedAt: number; solutionCount: number; exhausted: boolean; pieces: Piece[] }

const SPEEDS = [1, 2, 4, 8, 15, 30, 60, 120, 250, 500, 1000, 2000];
const symName = (k: number) => (k === 0 ? 'identical' : k < 6 ? `rotated ${k * 60}°` : k === 6 ? 'mirrored' : `mirrored + rotated ${(k - 6) * 60}°`);

export function renderCreative(app: HTMLElement) {
  // ---------------- state ----------------
  let n = 3;
  let board: Board = makeBoard(n);
  let owner: Int16Array = new Int16Array(board.cells.length).fill(-1);
  let selected = 0;
  let tool: 'draw' | 'erase' = 'draw';
  let bounds = { min: 4, max: 7 };
  let seed = Math.floor(Math.random() * 1e6);
  let moves: MoveOpts = { rotate: true, flip: true };
  let symmetryBreak = true;
  let setId: string | null = null;
  let setName = 'Untitled set';
  let dirty = false;

  // solver
  let worker: Worker | null = null;
  let solverPieces: Piece[] = [];
  let occ: number[] = [];
  let solving: 'idle' | 'paused' | 'playing' | 'max' | 'done' = 'idle';
  let speedIdx = 6;
  let maxMode = false;
  let awaiting = false;
  let acc = 0;
  let lastT = 0;
  let raf = 0;
  let stats: WStats = { steps: 0, nodes: 0, dead: 0, raw: 0, unique: 0 };
  let elapsedMs = 0;
  let runStart = 0;
  let solutions: Solution[] = [];
  const solIndex = new Map<string, number>();
  let viewing: number | null = null;
  let lastMsg = { text: 'Draw pieces on the board, or carve them randomly.', kind: '' };
  const logLines: string[] = [];
  let sets: SetSummary[] = [];
  let exhausted = false;

  // ---------------- layout ----------------
  let view = new BoardView(board);
  const boardWrap = h('div', { class: 'board-wrap' });
  const status = h('div', { class: 'status' });
  const strip = h('div', { class: 'piece-strip' });
  const left = h('div', { class: 'panel' });
  const right = h('div', { class: 'panel' });
  const root = h('div', { class: 'studio' },
    h('header', null,
      h('a', { href: '#/' }, logo(30), h('h1', null, 'Trihex Studio')),
      h('span', { class: 'muted small' }, 'Creative mode'),
      h('div', { class: 'grow' }),
      h('span', { class: 'muted small' }, h('span', { class: 'kbd' }, 'N'), ' new piece  ', h('span', { class: 'kbd' }, 'E'), ' eraser  ', h('span', { class: 'kbd' }, 'Space'), ' play/pause  ', h('span', { class: 'kbd' }, '→'), ' step'),
    ),
    left,
    h('div', { class: 'stage' }, boardWrap, strip),
    right,
  );
  const note = h('div', { class: 'card phone-note' }, h('h2', null, 'Studio needs a bigger screen'), h('p', { class: 'muted' }, 'Creative mode is built for a computer. ', h('a', { href: '#/', style: 'color:var(--accent)' }, 'Back to home')));
  app.append(note, root);
  boardWrap.append(view.el, status);

  // ---------------- helpers ----------------
  const pieceIds = () => [...new Set(owner)].filter((v) => v >= 0).sort((a, b) => a - b);
  const piecesFromOwner = (): Piece[] => {
    const map = new Map<number, Cell[]>();
    owner.forEach((v, i) => { if (v >= 0) { if (!map.has(v)) map.set(v, []); map.get(v)!.push(board.cells[i]); } });
    return [...map].sort((a, b) => a[0] - b[0]).map(([id, cells]) => ({ id, cells }));
  };
  const isConnected = (id: number) => {
    const cells = [...owner.keys()].filter((i) => owner[i] === id);
    if (!cells.length) return true;
    const set = new Set(cells), seen = new Set([cells[0]]), st = [cells[0]];
    while (st.length) for (const nb of board.neighbors[st.pop()!]) if (set.has(nb) && !seen.has(nb)) { seen.add(nb); st.push(nb); }
    return seen.size === cells.length;
  };
  const nextId = () => { const ids = pieceIds(); for (let i = 0; ; i++) if (!ids.includes(i)) return i; };
  const say = (text: string, kind = '') => { lastMsg = { text, kind }; status.textContent = text; status.className = 'status ' + kind; };
  const log = (s: string) => { logLines.push(s); if (logLines.length > 60) logLines.shift(); };
  const colorOfIndex = (idx: number) => pieceColor(solverPieces[idx]?.id ?? idx);

  function invalidate() {
    // piece set changed: solver and solutions no longer apply
    stopSolver();
    solutions = []; solIndex.clear(); viewing = null; exhausted = false;
    dirty = true;
  }

  // ---------------- board rendering ----------------
  function drawBoard() {
    view.clearOverlay();
    if (viewing !== null && solutions[viewing]) {
      view.setOwner(solutions[viewing].assign, colorOfIndex);
    } else if (solving !== 'idle') {
      view.setOwner(occ, colorOfIndex);
    } else {
      view.setOwner(owner, (id) => pieceColor(id));
      // highlight selected piece
      const sel = [...owner.keys()].filter((i) => owner[i] === selected);
      if (sel.length) view.flash(sel, 'hint', 0);
    }
  }

  function drawStrip() {
    strip.replaceChildren();
    const solverMode = solving !== 'idle';
    const list = solverMode ? [...solverPieces.keys()].sort((a, b) => solverPieces[b].cells.length - solverPieces[a].cells.length || a - b).map((i) => ({ p: solverPieces[i], idx: i })) : piecesFromOwner().map((p) => ({ p, idx: -1 }));
    if (!list.length) strip.append(h('div', { class: 'muted small', style: 'margin:auto' }, 'No pieces yet — draw on the board or press “Carve”.'));
    const placed = new Set(occ);
    for (const { p, idx } of list) {
      const cls = ['piece-chip'];
      if (!solverMode && p.id === selected) cls.push('sel');
      if (!solverMode && !isConnected(p.id)) cls.push('bad');
      if (solverMode && placed.has(idx)) cls.push('placed');
      const chip = h('div', { class: cls.join(' '), title: solverMode ? '' : 'Select piece' },
        pieceSvg(normalize(p.cells), pieceColor(p.id)),
        h('span', { class: 'n' }, `${p.cells.length}`),
      );
      if (!solverMode) chip.onclick = () => { selected = p.id; tool = 'draw'; render(); };
      strip.append(chip);
    }
  }

  // ---------------- panels ----------------
  function seg<T>(options: [T, string][], value: T, onPick: (v: T) => void) {
    return h('div', { class: 'seg' }, options.map(([v, label]) => h('button', { class: v === value ? 'on' : '', onClick: () => onPick(v) }, label)));
  }
  function stepper(value: number, lo: number, hi: number, onSet: (v: number) => void) {
    return h('div', { class: 'stepper' },
      h('button', { onClick: () => onSet(Math.max(lo, value - 1)) }, '−'),
      h('span', null, String(value)),
      h('button', { onClick: () => onSet(Math.min(hi, value + 1)) }, '+'));
  }
  function toggle(label: string, checked: boolean, onSet: (v: boolean) => void, hint?: string) {
    const input = h('input', { type: 'checkbox', checked, onChange: (e: Event) => onSet((e.target as HTMLInputElement).checked) });
    return h('label', { class: 'switch' }, h('span', null, label, hint ? h('div', { class: 'muted small' }, hint) : null), input, h('span', { class: 'knob' }));
  }

  function drawLeft() {
    const locked = solving !== 'idle';
    const ids = pieceIds();
    const covered = owner.filter((v) => v >= 0).length;
    const nameInput = h('input', { class: 'input grow', value: setName, onInput: (e: Event) => { setName = (e.target as HTMLInputElement).value; dirty = true; } });
    left.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'label' }, 'Piece set'),
        h('div', { class: 'row' }, nameInput),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary grow', onClick: save }, setId ? (dirty ? 'Save changes' : 'Saved ✓') : 'Save set'),
          h('button', { class: 'btn', onClick: newSet, title: 'Start a new empty set' }, 'New')),
        sets.length ? h('div', { class: 'sets' }, sets.map((s) => h('div', { class: 'set-item' + (s.id === setId ? ' sel' : ''), onClick: () => load(s.id) },
          h('div', { class: 'grow' }, h('div', null, s.name), h('div', { class: 'meta' }, `size ${s.n} · ${s.pieces.length} pieces · ${s.solutionCount} solution${s.solutionCount === 1 ? '' : 's'}${s.exhausted ? ' · complete' : ''}`)),
          h('button', { class: 'btn ghost icon danger', title: 'Delete', onClick: (e: Event) => { e.stopPropagation(); remove(s.id); } }, '✕'),
        ))) : h('div', { class: 'muted small' }, 'Saved sets appear here and persist in this browser.'),
      ),
      h('div', { class: 'card', style: locked ? 'opacity:.5;pointer-events:none' : '' },
        h('div', { class: 'label' }, 'Board'),
        h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Triangles per edge'), seg([[1, '1'], [2, '2'], [3, '3'], [4, '4']], n, (v) => {
          if (v === n) return;
          if (covered && !confirm('Changing the board size clears the pieces. Continue?')) return;
          n = v; board = makeBoard(n); owner = new Int16Array(board.cells.length).fill(-1); selected = 0;
          rebuildView(); invalidate(); render();
        })),
        h('div', { class: 'muted small' }, `${board.cells.length} triangles · ${covered} covered · ${ids.length} pieces`),
      ),
      h('div', { class: 'card', style: locked ? 'opacity:.5;pointer-events:none' : '' },
        h('div', { class: 'label' }, 'Draw'),
        h('div', { class: 'row wrap' },
          seg([['draw', '✎ Draw'], ['erase', '⌫ Erase']] as ['draw' | 'erase', string][], tool, (v) => { tool = v; render(); }),
          h('button', { class: 'btn grow', onClick: () => { selected = nextId(); tool = 'draw'; render(); } }, '+ New')),
        h('div', { class: 'muted small' }, 'Click and drag to paint the selected piece. Click a piece to select it. Right-click erases.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn danger grow', disabled: !ids.includes(selected), onClick: () => { owner = owner.map((v) => (v === selected ? -1 : v)) as Int16Array; invalidate(); render(); } }, 'Delete piece'),
          h('button', { class: 'btn danger grow', disabled: !covered, onClick: () => { owner.fill(-1); invalidate(); render(); } }, 'Clear all')),
      ),
      h('div', { class: 'card', style: locked ? 'opacity:.5;pointer-events:none' : '' },
        h('div', { class: 'label' }, 'Random carve'),
        h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Min size'), stepper(bounds.min, 1, 12, (v) => { bounds = { min: v, max: Math.max(v, bounds.max) }; render(); })),
        h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Max size'), stepper(bounds.max, 1, 16, (v) => { bounds = { max: v, min: Math.min(v, bounds.min) }; render(); })),
        h('div', { class: 'row' }, h('span', { class: 'grow muted small' }, 'Seed'), h('input', { class: 'input', style: 'width:110px', value: String(seed), onChange: (e: Event) => { seed = Number((e.target as HTMLInputElement).value) || 0; } })),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary grow', onClick: () => doCarve(false), disabled: covered === board.cells.length }, covered ? 'Carve the rest' : 'Carve'),
          h('button', { class: 'btn grow', onClick: () => { seed = Math.floor(Math.random() * 1e6); doCarve(true); } }, '⟳ Re-roll all')),
        h('div', { class: 'muted small' }, 'A random walk of a random length in [min, max] is cut out, repeatedly, until the board is used up. Manually drawn pieces are kept.'),
      ),
    );
  }

  function drawRight() {
    const speedLabel = maxMode ? 'Max' : `${SPEEDS[speedIdx]} steps/s`;
    const fmtTime = (ms: number) => (ms < 1000 ? `${ms | 0}ms` : ms < 60000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60000)}m ${Math.floor(ms / 1000) % 60}s`);
    const playing = solving === 'playing' || solving === 'max';
    const gallery = h('div', { class: 'gallery' });
    const shown = solutions.slice(0, 400);
    shown.forEach((s, i) => {
      const el = h('div', { class: 'sol' + (viewing === i ? ' sel' : '') + (Date.now() - s.at < 1200 ? ' fresh' : ''), title: s.count > 1 ? `Found ${s.count}× (rotations / mirrors of the same pattern)` : 'Click to view' });
      el.innerHTML = boardThumb(board, s.assign, colorOfIndex);
      el.append(h('span', { class: 'tag' }, `#${i + 1}`));
      if (s.count > 1) el.append(h('span', { class: 'dup' }, `×${s.count}`));
      el.onclick = () => { if (solving === 'playing' || solving === 'max') pause(); viewing = viewing === i ? null : i; render(); };
      gallery.append(el);
    });
    right.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'label' }, 'Solver'),
        h('div', { class: 'row' },
          playing
            ? h('button', { class: 'btn grow', onClick: pause }, '❚❚ Pause')
            : h('button', { class: 'btn primary grow', onClick: play, disabled: solving === 'done' }, solving === 'idle' ? '▶ Solve' : solving === 'done' ? '✓ Complete' : '▶ Resume'),
          h('button', { class: 'btn icon', title: 'Step', onClick: stepOnce, disabled: solving === 'done' || maxMode }, '→'),
          h('button', { class: 'btn icon danger', title: 'Stop & edit pieces', onClick: () => { stopSolver(); render(); }, disabled: solving === 'idle' }, '■')),
        h('div', null,
          h('div', { class: 'row' }, h('span', { class: 'grow small muted' }, 'Speed'), h('b', { class: 'small' }, speedLabel)),
          h('input', { type: 'range', min: 0, max: SPEEDS.length, value: maxMode ? SPEEDS.length : speedIdx, onInput: (e: Event) => setSpeed(Number((e.target as HTMLInputElement).value)) })),
        h('div', { class: 'stats' },
          h('div', { class: 'stat' }, h('b', null, solutions.length.toLocaleString()), h('span', null, 'distinct')),
          h('div', { class: 'stat' }, h('b', null, stats.raw.toLocaleString()), h('span', null, 'raw finds')),
          h('div', { class: 'stat' }, h('b', null, stats.nodes.toLocaleString()), h('span', null, 'placements')),
          h('div', { class: 'stat' }, h('b', null, stats.dead.toLocaleString()), h('span', null, 'dead ends')),
          h('div', { class: 'stat', style: 'grid-column:span 2' }, h('b', null, fmtTime(elapsedMs + (runStart ? performance.now() - runStart : 0))), h('span', null, exhausted ? 'search complete' : 'elapsed')),
        ),
        h('div', { class: 'stack', style: solving !== 'idle' ? 'opacity:.5;pointer-events:none' : '' },
          toggle('Pieces may rotate', moves.rotate, (v) => { moves = { ...moves, rotate: v }; invalidate(); render(); }),
          toggle('Pieces may flip', moves.flip, (v) => { moves = { ...moves, flip: v }; invalidate(); render(); }),
          toggle('Skip symmetric twins', symmetryBreak, (v) => { symmetryBreak = v; render(); }, 'Prune placements that are a rotation/mirror of one already searched'),
        ),
        h('div', { class: 'log' }, logLines.slice(-30).join('\n') || 'Event log'),
      ),
      h('div', { class: 'card' },
        h('div', { class: 'row' }, h('div', { class: 'label grow' }, `Found patterns (${solutions.length})`), viewing !== null ? h('button', { class: 'btn ghost small', onClick: () => { viewing = null; render(); } }, 'Back to live') : null),
        solutions.length ? gallery : h('div', { class: 'muted small' }, 'Distinct solutions show up here. Rotations and mirror images of a known pattern count as the same pattern (×N).'),
        solutions.length > shown.length ? h('div', { class: 'muted small' }, `…and ${solutions.length - shown.length} more`) : null,
      ),
    );
  }

  let rightTimer = 0;
  function render() {
    drawBoard();
    drawStrip();
    drawLeft();
    drawRight();
    say(lastMsg.text, lastMsg.kind);
  }
  /** light refresh during solving */
  function renderLive() {
    drawBoard();
    const now = performance.now();
    if (now - rightTimer > 150) { rightTimer = now; drawRight(); drawStrip(); }
  }

  // ---------------- drawing interaction ----------------
  let painting: 'draw' | 'erase' | null = null;
  function rebuildView() {
    const old = view.el;
    view = new BoardView(board);
    bindBoard();
    old.replaceWith(view.el);
  }
  function paintCell(i: number) {
    if (i < 0 || solving !== 'idle') return;
    if (painting === 'erase') { if (owner[i] >= 0) { owner[i] = -1; invalidate(); drawBoard(); } return; }
    if (owner[i] < 0) { owner[i] = selected; invalidate(); drawBoard(); }
  }
  function bindBoard() {
    view.el.addEventListener('contextmenu', (e) => e.preventDefault());
    view.el.addEventListener('pointerdown', (e) => {
      if (solving !== 'idle') return;
      const i = view.cellFromEvent(e);
      if (i < 0) return;
      view.el.setPointerCapture(e.pointerId);
      if (e.button === 2 || tool === 'erase') { painting = 'erase'; paintCell(i); return; }
      if (owner[i] >= 0 && owner[i] !== selected) { selected = owner[i]; painting = null; render(); return; }
      painting = 'draw';
      paintCell(i);
    });
    view.el.addEventListener('pointermove', (e) => {
      if (!painting) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const i = el?.getAttribute('data-i');
      if (i != null) paintCell(Number(i));
    });
    const end = () => { if (painting) { painting = null; render(); } };
    view.el.addEventListener('pointerup', end);
    view.el.addEventListener('pointercancel', end);
  }
  bindBoard();

  function doCarve(all: boolean) {
    const preset = all ? undefined : Int16Array.from(owner);
    const pieces = carve(board, bounds, mulberry32(seed), preset);
    owner = new Int16Array(board.cells.length).fill(-1);
    for (const p of pieces) for (const c of p.cells) owner[board.index.get(`${c.x},${c.y}`)!] = p.id;
    invalidate();
    say(`Carved ${pieces.length} pieces (seed ${seed}).`);
    seed = Math.floor(Math.random() * 1e6);
    render();
  }

  // ---------------- solver ----------------
  function ensureWorker(): boolean {
    if (worker) return true;
    const pieces = piecesFromOwner();
    const covered = owner.filter((v) => v >= 0).length;
    if (covered < board.cells.length) { say(`${board.cells.length - covered} triangles are uncovered — carve the rest or draw more pieces.`, 'bad'); render(); return false; }
    const broken = pieces.filter((p) => !isConnected(p.id));
    if (broken.length) { say(`${broken.length} piece(s) are split in two — every piece must be one connected shape.`, 'bad'); render(); return false; }
    solverPieces = pieces;
    occ = new Array(board.cells.length).fill(-1);
    stats = { steps: 0, nodes: 0, dead: 0, raw: 0, unique: 0 };
    elapsedMs = 0;
    logLines.length = 0;
    worker = new SolverWorker();
    worker.onmessage = (e: MessageEvent<FromWorker>) => onWorker(e.data);
    const msg: ToWorker = { t: 'init', n, pieces: solverPieces, moves, symmetryBreak, knownKeys: solutions.map((s) => s.key) };
    worker.postMessage(msg);
    return true;
  }

  function stopSolver() {
    worker?.terminate();
    worker = null;
    cancelAnimationFrame(raf);
    if (runStart) { elapsedMs += performance.now() - runStart; runStart = 0; }
    solving = 'idle';
    awaiting = false;
    occ = [];
  }

  function play() {
    if (!ensureWorker()) return;
    viewing = null;
    runStart = performance.now();
    if (maxMode) { solving = 'max'; worker!.postMessage({ t: 'run' } satisfies ToWorker); say('Searching at full speed…'); }
    else { solving = 'playing'; lastT = performance.now(); acc = 0; raf = requestAnimationFrame(tick); }
    render();
  }
  function pause() {
    if (solving === 'max') worker?.postMessage({ t: 'pause' } satisfies ToWorker);
    cancelAnimationFrame(raf);
    if (runStart) { elapsedMs += performance.now() - runStart; runStart = 0; }
    if (solving !== 'done') solving = 'paused';
    render();
  }
  function stepOnce() {
    if (!ensureWorker()) return;
    if (solving === 'playing') pause();
    if (solving === 'idle') solving = 'paused';
    viewing = null;
    if (!awaiting) { awaiting = true; worker!.postMessage({ t: 'pull', n: 1 } satisfies ToWorker); }
  }
  function setSpeed(v: number) {
    const wasMax = maxMode;
    maxMode = v >= SPEEDS.length;
    if (!maxMode) speedIdx = v;
    if (wasMax !== maxMode && (solving === 'playing' || solving === 'max')) { pause(); play(); }
    else drawRight();
  }
  function tick(t: number) {
    if (solving !== 'playing') return;
    const dt = Math.min(0.25, (t - lastT) / 1000);
    lastT = t;
    acc += SPEEDS[speedIdx] * dt;
    const k = Math.floor(acc);
    if (k > 0 && !awaiting) { acc -= k; awaiting = true; worker!.postMessage({ t: 'pull', n: k } satisfies ToWorker); }
    raf = requestAnimationFrame(tick);
  }

  function addSolution(key: string, assign: number[], fromLive: boolean) {
    const at = solIndex.get(key);
    if (at !== undefined) {
      solutions[at].count++;
      if (fromLive) {
        const k = matchingSym(board, solutions[at].assign, assign);
        say(`Duplicate of pattern #${at + 1} (${symName(k)}) — not counted as new.`, '');
        log(`dup  #${at + 1} ${symName(k)}`);
      }
      return;
    }
    solIndex.set(key, solutions.length);
    solutions.push({ key, assign, count: 1, saved: false, at: Date.now() });
    dirty = true;
    if (fromLive) { say(`New pattern #${solutions.length}!`, 'good'); log(`NEW  #${solutions.length}`); }
  }

  function onWorker(m: FromWorker) {
    stats = m.stats;
    const slow = !maxMode && SPEEDS[speedIdx] <= 120;
    if (m.t === 'events') {
      awaiting = false;
      for (const e of m.events) applyEvent(e, slow);
      if (m.done) finish();
      renderLive();
    } else {
      occ = m.occ;
      for (const f of m.fresh) addSolution(f.key, f.assign, false);
      for (const [k, c] of Object.entries(m.dups)) { const i = solIndex.get(k); if (i !== undefined) solutions[i].count += c; }
      if (m.fresh.length) say(`${solutions.length} distinct patterns so far…`, 'good');
      else if (m.lastDead) say(`Searching… last dead end: ${m.lastDead}`);
      if (m.done) finish();
      renderLive();
    }
  }

  function applyEvent(e: WEvent, animate: boolean) {
    switch (e.t) {
      case 'place':
        for (const c of e.cells) occ[c] = e.piece;
        if (animate) log(`place piece ${e.piece + 1} (${e.cells.length})`);
        break;
      case 'remove':
        for (const c of e.cells) occ[c] = -1;
        break;
      case 'dead':
        if (animate) { setTimeout(() => view.flash(e.cells, 'dead', Math.max(250, 900 - SPEEDS[speedIdx] * 6)), 0); log(`dead ${e.reason}`); }
        say(`Contradiction: ${e.reason}`, 'bad');
        break;
      case 'solution':
        addSolution(e.key, e.assign, true);
        break;
    }
  }

  function finish() {
    cancelAnimationFrame(raf);
    if (runStart) { elapsedMs += performance.now() - runStart; runStart = 0; }
    solving = 'done';
    exhausted = true;
    if (solutions.length && viewing === null) viewing = 0;
    dirty = true;
    say(`Search complete — ${solutions.length} distinct pattern${solutions.length === 1 ? '' : 's'} (${stats.raw} raw).`, 'good');
    render();
  }

  // ---------------- persistence ----------------
  const store = new SetStore(localStorage);
  function refreshSets() {
    sets = store.list().map(({ solutions, ...s }) => ({ ...s, solutionCount: solutions.length }));
    drawLeft();
  }
  /** one-time, dev only: pull sets saved by the old server file into this browser */
  async function importDevSets() {
    if (!['localhost', '127.0.0.1', '::1'].includes(location.hostname)) return;
    if (store.list().length || localStorage.getItem('trihex.setsImported')) return;
    try {
      const list: { id: string }[] = await (await fetch('/api/sets')).json();
      const full: SavedSet[] = [];
      for (const { id } of list) full.push(await (await fetch(`/api/sets/${id}`)).json());
      store.importAll(full);
      localStorage.setItem('trihex.setsImported', '1');
      refreshSets();
    } catch { /* no dev server sets; ignore */ }
  }
  function save() {
    // solutions index into the id-sorted piece list, which is exactly piecesFromOwner()
    const pieces = piecesFromOwner();
    const body = { id: setId ?? undefined, name: setName.trim() || 'Untitled set', n, pieces, moves, exhausted, solutions: solutions.map(({ key, assign }) => ({ key, assign })) };
    let saved: SavedSet;
    try { saved = store.upsert(body); } catch { return toast('Save failed', 'error'); }
    setId = saved.id; dirty = false;
    toast(`Saved “${saved.name}”`, 'good');
    refreshSets();
    render();
  }
  function load(id: string) {
    if (dirty && (owner.some((v) => v >= 0)) && !confirm('Discard unsaved changes?')) return;
    const s = store.get(id);
    if (!s) return;
    stopSolver();
    n = s.n; board = makeBoard(n);
    rebuildView();
    owner = new Int16Array(board.cells.length).fill(-1);
    s.pieces.forEach((p: Piece) => p.cells.forEach((c) => (owner[board.index.get(`${c.x},${c.y}`)!] = p.id)));
    solverPieces = s.pieces;
    moves = s.moves; setId = s.id; setName = s.name; exhausted = s.exhausted;
    solutions = []; solIndex.clear(); viewing = null;
    for (const sol of s.solutions) { solIndex.set(sol.key, solutions.length); solutions.push({ key: sol.key, assign: sol.assign, count: 1, saved: true, at: 0 }); }
    dirty = false;
    say(`Loaded “${s.name}” — ${solutions.length} known pattern${solutions.length === 1 ? '' : 's'}${exhausted ? ' (search was completed)' : ''}.`);
    render();
  }
  function remove(id: string) {
    if (!confirm('Delete this saved set?')) return;
    store.remove(id);
    if (id === setId) setId = null;
    refreshSets();
  }
  function newSet() {
    if (dirty && owner.some((v) => v >= 0) && !confirm('Discard unsaved changes?')) return;
    stopSolver();
    owner.fill(-1); setId = null; setName = 'Untitled set'; solutions = []; solIndex.clear(); viewing = null; exhausted = false; dirty = false;
    say('New set. Draw pieces or carve them randomly.');
    render();
  }

  // ---------------- keys ----------------
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'n' || e.key === 'N') { if (solving === 'idle') { selected = nextId(); tool = 'draw'; render(); } }
    else if (e.key === 'e' || e.key === 'E') { if (solving === 'idle') { tool = tool === 'erase' ? 'draw' : 'erase'; render(); } }
    else if (e.key === ' ') { e.preventDefault(); solving === 'playing' || solving === 'max' ? pause() : play(); }
    else if (e.key === 'ArrowRight') stepOnce();
  };
  addEventListener('keydown', onKey);
  const clock = setInterval(() => { if (runStart) drawRight(); }, 500);

  render();
  refreshSets();
  importDevSets();

  return () => {
    stopSolver();
    removeEventListener('keydown', onKey);
    clearInterval(clock);
  };
}
