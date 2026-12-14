import { h } from '../dom.ts';
import { Coach, coachSeen, type CoachEvent } from './coach.ts';
import { BoardView, pieceColor, pieceSvg, shapeOutline, svgEl } from '../svg.ts';
import { reducedMotion } from '../fx.ts';
import { makeBoard, SYMS, isUp, centroidScreen, trianglePoints, type Board, type Cell } from '../../core/geometry.ts';
import { normalize, translateTo, type Piece } from '../../core/pieces.ts';
import type { FillPlacement } from '../../core/game.ts';
import type { PuzzleView, RoomView, PlayerView } from '../../core/protocol.ts';

const pts = (p: [number, number][]) => p.map((q) => q.map((v) => v.toFixed(3)).join(',')).join(' ');
export const fmtTime = (ms: number) => {
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};

interface Drag {
  id: number;
  cells: Cell[];
  from: 'tray' | 'board';
  pointerId: number;
  x0: number; y0: number;
  moved: boolean;
  ghost?: SVGSVGElement;
  lift: number;
  snap: number[] | null;
  ok: boolean;
}

/** The phone puzzle screen: board + tray, drag to place, tap to return. */
export class GameScreen {
  el: HTMLElement;
  private board: Board;
  private view: BoardView;
  private tray: Piece[];
  private trayIds: Set<number>;
  private orient = new Map<number, Cell[]>();
  private fill: FillPlacement[] = [];
  private selected: number | null = null;
  private drag: Drag | null = null;
  private finished = false;
  private coach: Coach | null = null;
  private room: RoomView | null = null;
  private you = '';
  private trayEl = h('div', { class: 'tray' });
  private hud = h('div', { class: 'hud' });
  private opps = h('div', { class: 'opps' });
  private banner = h('div', { class: 'done-banner', hidden: true });
  private rotBtn: HTMLButtonElement;
  private flipBtn: HTMLButtonElement;
  private timerEl = h('span', { class: 'timer' }, '0:00.0');
  private cutEl = h('span', { class: 'cutoff' });
  private progEl = h('span', { class: 'muted', style: 'margin-left:auto;font-size:13px' });

  constructor(public puzzle: PuzzleView, fill: FillPlacement[], private sendFill: (f: FillPlacement[]) => void, private clock: () => number) {
    this.board = makeBoard(puzzle.n);
    this.view = new BoardView(this.board);
    this.tray = puzzle.tray;
    this.trayIds = new Set(this.tray.map((p) => p.id));
    for (const p of this.tray) this.orient.set(p.id, p.cells);
    this.fill = fill;
    this.rotBtn = h('button', { class: 'btn', type: 'button', onClick: () => this.transform(1) }, '⟳ Rotate');
    this.flipBtn = h('button', { class: 'btn', type: 'button', onClick: () => this.transform(6) }, '⇋ Flip');
    const clear = h('button', { class: 'btn ghost', type: 'button', onClick: () => { if (!this.finished && this.fill.length) { this.fill = []; this.commit(); } } }, 'Clear');
    this.el = h('div', { class: 'game' },
      this.hud,
      this.opps,
      h('div', { class: 'boardbox' }, this.view.el, this.banner),
      h('div', { class: 'tray-wrap' },
        h('div', { class: 'tray-tools' }, puzzle.moves.rotate ? this.rotBtn : null, puzzle.moves.flip ? this.flipBtn : null, clear),
        this.trayEl,
      ),
    );
    this.hud.append(h('span', { class: 'round-tag' }), this.timerEl, this.cutEl, this.progEl);
    this.view.el.addEventListener('pointerdown', (e) => this.boardDown(e));
    this.selected = this.tray[0]?.id ?? null;
    this.draw();
    if (!coachSeen()) this.coach = new Coach(this.el, {
      tray: this.trayEl, board: this.view.el,
      rotate: puzzle.moves.rotate ? this.rotBtn : null, flip: puzzle.moves.flip ? this.flipBtn : null,
    });
  }

  private tell(e: CoachEvent) { this.coach?.event(e); }

  /** Server sent an authoritative fill (e.g. after a rejected move or reconnect). */
  setFill(fill: FillPlacement[]) { this.fill = fill; this.draw(); }

  update(room: RoomView, you: string) {
    this.room = room;
    this.you = you;
    const me = room.players.find((p) => p.id === you);
    this.finished = me?.finishedMs != null;
    (this.hud.firstChild as HTMLElement).textContent = `Round ${room.round}/${room.settings.rounds}`;
    this.opps.replaceChildren(...room.players.filter((p) => p.id !== you).map((p) => this.oppEl(p, room.holes)));
    if (this.finished) {
      const rank = [...room.players].filter((p) => p.finishedMs != null).sort((a, b) => a.finishedMs! - b.finishedMs!).findIndex((p) => p.id === you) + 1;
      const waiting = room.players.filter((p) => p.finishedMs == null).length;
      this.banner.hidden = false;
      this.banner.textContent = `Solved in ${fmtTime(me!.finishedMs!)} · #${rank}${waiting ? ` · waiting for ${waiting}` : ''}`;
      this.selected = null;
    } else this.banner.hidden = true;
    this.draw();
  }

  tick() {
    const r = this.room;
    if (!r?.roundStartedAt) return;
    const me = r.players.find((p) => p.id === this.you);
    this.timerEl.textContent = fmtTime(me?.finishedMs ?? this.clock() - r.roundStartedAt);
    this.cutEl.textContent = r.cutoffAt ? `⏱ ${Math.max(0, Math.ceil((r.cutoffAt - this.clock()) / 1000))}s left` : '';
  }

  destroy() { this.drag?.ghost?.remove(); this.drag = null; this.coach?.destroy(); this.coach = null; }

  private oppEl(p: PlayerView, holes: number) {
    const pct = holes ? Math.round((100 * p.filled) / holes) : 0;
    const bar = h('i'); bar.style.width = `${p.finishedMs != null ? 100 : pct}%`;
    return h('div', { class: `opp${p.finishedMs != null ? ' done' : ''}${p.connected ? '' : ' off'}` },
      h('div', { class: 'nm' }, h('span', null, p.name), h('span', null, p.finishedMs != null ? '✓' : `${pct}%`)),
      h('div', { class: 'bar' }, bar));
  }

  private owner(): number[] {
    const o = this.puzzle.fixed.slice();
    for (const f of this.fill) for (const c of f.cells) o[c] = f.piece;
    return o;
  }

  private placed(id: number) { return this.fill.some((f) => f.piece === id); }

  private commit() {
    this.sendFill(this.fill);
    this.draw();
  }

  private draw() {
    const owner = this.owner();
    this.view.setOwner(owner, (id) => pieceColor(id), (id) => (this.trayIds.has(id) ? null : 'fixed'));
    const holes = owner.filter((v) => v < 0).length;
    this.progEl.textContent = this.finished ? '' : `${holes} left`;
    this.trayEl.replaceChildren(...this.tray.map((p) => {
      const used = this.placed(p.id);
      const slot = h('div', { class: `slot${used ? ' used' : ''}${p.id === this.selected && !used ? ' sel' : ''}`, 'data-id': p.id });
      const svg = pieceSvg(this.orient.get(p.id)!, pieceColor(p.id));
      slot.append(svg);
      if (!used && !this.finished) slot.addEventListener('pointerdown', (e) => this.trayDown(e, p.id));
      return slot;
    }));
    const canTx = this.selected != null && !this.placed(this.selected) && !this.finished;
    this.rotBtn.disabled = this.flipBtn.disabled = !canTx;
  }

  private transform(sym: number) {
    const id = this.selected;
    if (id == null || this.placed(id) || this.finished) return;
    this.orient.set(id, normalize(this.orient.get(id)!.map(SYMS[sym])));
    this.draw();
    this.tell('turned');
  }

  // ---------- dragging ----------
  private trayDown(e: PointerEvent, id: number) {
    e.preventDefault();
    this.startDrag(e, id, this.orient.get(id)!, 'tray');
  }

  private boardDown(e: PointerEvent) {
    if (this.finished) return;
    const i = this.view.cellFromEvent(e);
    if (i < 0) return;
    const f = this.fill.find((x) => x.cells.includes(i));
    if (!f) return;
    e.preventDefault();
    // pick the piece up off the board, keeping its on-board orientation
    const cells = normalize(f.cells.map((c) => this.board.cells[c]));
    this.orient.set(f.piece, cells);
    this.fill = this.fill.filter((x) => x !== f);
    this.selected = f.piece;
    this.draw();
    this.startDrag(e, f.piece, cells, 'board');
  }

  private startDrag(e: PointerEvent, id: number, cells: Cell[], from: 'tray' | 'board') {
    if (this.drag) return;
    this.drag = { id, cells, from, pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, lift: e.pointerType === 'mouse' ? 0 : 64, snap: null, ok: false };
    // listen on window: the tray re-renders mid-drag, which would drop element pointer capture
    const move = (ev: PointerEvent) => { if (ev.pointerId === this.drag?.pointerId) { ev.preventDefault(); this.dragMove(ev); } };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== this.drag?.pointerId) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      this.dragEnd(ev.type === 'pointerup');
    };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  private unitPx() {
    const vb = this.view.el.viewBox.baseVal;
    return this.view.el.getBoundingClientRect().width / vb.width;
  }

  private dragMove(e: PointerEvent) {
    const d = this.drag!;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
    if (!d.moved) {
      d.moved = true;
      this.selected = d.id;
      d.ghost = pieceSvg(d.cells, pieceColor(d.id), 'piece-svg drag-ghost');
      const u = this.unitPx();
      const vb = d.ghost.viewBox.baseVal;
      d.ghost.style.width = `${vb.width * u}px`;
      d.ghost.style.height = `${vb.height * u}px`;
      document.body.append(d.ghost);
      this.draw();
    }
    const u = this.unitPx();
    const vb = d.ghost!.viewBox.baseVal;
    const gx = e.clientX - (vb.width * u) / 2, gy = e.clientY - d.lift - (vb.height * u) / 2;
    d.ghost!.style.transform = `translate(${gx}px, ${gy}px)`;
    // where would the piece's first cell land?
    const c0 = centroidScreen(d.cells[0]);
    const [bx, by] = this.view.toBoard(gx + (c0[0] - vb.x) * u, gy + (c0[1] - vb.y) * u);
    let best = -1, bestD = 0.75;
    this.board.cells.forEach((c, i) => {
      if (isUp(c) !== isUp(d.cells[0])) return;
      const [cx, cy] = centroidScreen(c);
      const dist = Math.hypot(cx - bx, cy - by);
      if (dist < bestD) { bestD = dist; best = i; }
    });
    const snap = best >= 0 ? translateTo(this.board, d.cells, best) : null;
    const owner = this.owner();
    d.snap = snap;
    d.ok = !!snap && snap.every((c) => owner[c] < 0);
    this.showSnap(d);
  }

  private showSnap(d: Drag) {
    const layer = this.view.overlayLayer;
    layer.replaceChildren();
    d.ghost?.classList.toggle('snapped', d.ok);
    if (!d.snap) return;
    const g = svgEl('g', { class: `snap${d.ok ? '' : ' bad'}` });
    for (const c of d.snap) g.append(svgEl('polygon', { points: pts(trianglePoints(this.board.cells[c])), fill: d.ok ? pieceColor(d.id) : '' }));
    layer.append(g);
  }

  /** A placed piece lands with a small scale bounce, drawn on the overlay so redraws can't cut it short. */
  private bounce(cells: number[], id: number) {
    if (reducedMotion() || !Element.prototype.animate) return;
    const cs = cells.map((c) => this.board.cells[c]);
    const mid = cs.map(centroidScreen).reduce((a, p) => [a[0] + p[0] / cs.length, a[1] + p[1] / cs.length], [0, 0]);
    const g = svgEl('g', { class: 'snap-pop' });
    for (const c of cs) g.append(svgEl('polygon', { points: pts(trianglePoints(c)), fill: pieceColor(id), stroke: pieceColor(id), 'stroke-width': 0.03 }));
    g.append(svgEl('path', { d: shapeOutline(cs), class: 'outline' }));
    g.style.transformOrigin = `${mid[0]}px ${mid[1]}px`;
    this.view.overlayLayer.append(g);
    const a = g.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(0.96)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    a.onfinish = a.oncancel = () => g.remove();
  }

  private dragEnd(released: boolean) {
    const d = this.drag!;
    this.drag = null;
    d.ghost?.remove();
    this.view.clearOverlay();
    if (!d.moved) {
      // a tap: tray → select; board → piece already returned to tray
      this.selected = d.id;
      if (d.from === 'board') { this.commit(); this.tell('returned'); } else this.draw();
      return;
    }
    if (released && d.ok && d.snap) {
      this.fill = [...this.fill, { piece: d.id, cells: d.snap }];
      this.orient.set(d.id, d.cells);
      this.selected = this.tray.find((p) => !this.placed(p.id))?.id ?? null;
      this.commit();
      this.bounce(d.snap, d.id);
      if (d.from === 'tray') this.tell('placed');
    } else if (d.from === 'board') { this.commit(); this.tell('returned'); }
    else this.draw();
  }
}
