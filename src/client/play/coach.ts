import { h } from '../dom.ts';

export type CoachEvent = 'placed' | 'turned' | 'returned';
export const COACH_KEY = 'trihex.coachSeen';

const HINTS: { on: CoachEvent; text: string }[] = [
  { on: 'placed', text: 'Drag a piece onto the gap' },
  { on: 'turned', text: "Rotate or flip the piece you're holding" },
  { on: 'returned', text: 'Tap a placed piece to take it back' },
];

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const defaultStore = (): Store | null => { try { return localStorage; } catch { return null; } };

/** True once a player has finished (or dismissed) every hint. Safe when storage is blocked. */
export function coachSeen(store: Store | null = defaultStore()): boolean {
  try { return store?.getItem(COACH_KEY) === '1'; } catch { return false; }
}

/** Pure hint sequencing: which hint is showing, and when the coach is done. */
export class CoachSteps {
  private steps: { on: CoachEvent; text: string }[];
  private i = 0;
  constructor(turnable: boolean, private store: Store | null = defaultStore()) {
    this.steps = HINTS.filter((s) => turnable || s.on !== 'turned');
  }
  get current() { return this.steps[this.i] ?? null; }
  get done() { return this.i >= this.steps.length; }
  /** Advance if the event matches the current hint. Returns true when the hint changed. */
  event(e: CoachEvent): boolean {
    if (this.current?.on !== e) return false;
    this.next();
    return true;
  }
  dismiss() { if (!this.done) this.next(); }
  private next() {
    this.i++;
    if (this.done) try { this.store?.setItem(COACH_KEY, '1'); } catch { /* storage blocked: just don't persist */ }
  }
}

export interface CoachAnchors { tray: HTMLElement; board: Element; rotate: HTMLElement | null; flip: HTMLElement | null }

/** A one-time, non-blocking hint bubble for a player's first round. */
export class Coach {
  private steps: CoachSteps;
  private bubble = h('div', { class: 'coach', role: 'status' });
  private text = h('span', { class: 'coach-text' });
  private raf = 0;
  private onResize = () => this.place();

  constructor(private root: HTMLElement, private anchors: CoachAnchors) {
    this.steps = new CoachSteps(!!(anchors.rotate || anchors.flip));
    const x = h('button', { class: 'coach-x', type: 'button', 'aria-label': 'Dismiss hint', onClick: () => { this.steps.dismiss(); this.render(); } }, '×');
    this.bubble.append(this.text, x);
    root.append(this.bubble);
    addEventListener('resize', this.onResize);
    this.raf = requestAnimationFrame(() => this.render());
    this.render();
  }

  event(e: CoachEvent) { if (this.steps.event(e)) this.render(); }

  destroy() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.bubble.remove();
  }

  private render() {
    const s = this.steps.current;
    this.bubble.hidden = !s;
    if (!s) return;
    this.text.textContent = s.text;
    this.bubble.dataset.step = s.on;
    this.place();
  }

  private place() {
    const s = this.steps.current;
    if (!s) return;
    const a = this.anchors;
    const r = (el: Element) => el.getBoundingClientRect();
    // tray hints sit above the whole tray panel, clear of the Rotate/Flip row
    const panel = r(a.tray.closest('.tray-wrap') ?? a.tray);
    let cx: number, bottom: number;
    if (s.on === 'placed') { cx = panel.left + panel.width / 2; bottom = panel.top; }
    else if (s.on === 'turned') {
      const rs = [a.rotate, a.flip].filter((el): el is HTMLElement => !!el).map(r);
      cx = (Math.min(...rs.map((q) => q.left)) + Math.max(...rs.map((q) => q.right))) / 2;
      bottom = panel.top;
    } else { const b = r(a.board); cx = b.left + b.width / 2; bottom = b.bottom; }
    // fixed to the viewport so it floats over the board without shifting layout; kept 8px inside the screen edges
    const half = this.bubble.offsetWidth / 2, vw = document.documentElement.clientWidth;
    cx = Math.max(8 + half, Math.min(vw - 8 - half, cx));
    this.bubble.style.left = `${cx}px`;
    this.bubble.style.top = `${bottom - 8}px`;
  }
}
