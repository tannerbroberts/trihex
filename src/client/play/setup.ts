import { h } from '../dom.ts';
import { DEFAULT_SETTINGS, type RoomSettings } from '../../core/game.ts';
import { makeBoard } from '../../core/geometry.ts';
import { boardThumb, pieceColor } from '../svg.ts';
import { PRESETS, presetOf, ROUND_CHOICES, DEFAULT_ROUNDS, type PresetKey } from '../presets.ts';
import { settingsForm } from './settings.ts';

type Shape = Omit<RoomSettings, 'rounds'>;

/** Small static board: pieces in groups of average size, `missing` of them blanked out. */
function preview(s: Shape): string {
  const board = makeBoard(s.n);
  const avg = Math.max(1, Math.round((s.min + s.max) / 2));
  const groups = Math.ceil(board.cells.length / avg);
  const holes = new Set<number>();
  const want = Math.min(s.missing, Math.floor(groups / 2));
  const start = s.connected ? Math.floor((groups - want) / 2) : 0;
  const stride = s.connected ? 1 : Math.max(1, Math.floor(groups / want));
  for (let k = 0; k < want; k++) holes.add(Math.min(groups - 1, start + k * stride));
  const owner = board.cells.map((_, i) => { const g = Math.floor(i / avg); return holes.has(g) ? -1 : g; });
  return boardThumb(board, owner, (g) => pieceColor(g, 58));
}

/** The two-step host flow: how tricky, then how many rounds. */
export function renderSetup(container: HTMLElement, onCreate: (settings: RoomSettings) => void): () => void {
  let step: 1 | 2 = 1;
  let shape: Shape = { ...PRESETS.medium.settings };
  let rounds: number = DEFAULT_ROUNDS;
  let customizing = false;
  const body = h('div', { class: 'setup-body' });
  container.append(body);

  const header = () => h('div', { class: 'setup-head' },
    h('button', { class: 'btn ghost icon back', 'aria-label': 'Back', onClick: () => { if (step === 2) { step = 1; draw(); } else location.hash = '#/'; } }, '←'),
    h('div', { class: 'dots', role: 'img', 'aria-label': `Step ${step} of 2` }, h('i', { class: 'on' }), h('i', { class: step === 2 ? 'on' : '' })),
    h('span', { class: 'back-spacer' }));

  function pick(k: PresetKey) { shape = { ...PRESETS[k].settings }; draw(); }

  function card(k: PresetKey, selected: PresetKey | null) {
    const p = PRESETS[k];
    const el = h('button', { type: 'button', class: `tier${k === selected ? ' on' : ''}`, 'aria-pressed': k === selected, onClick: () => pick(k) },
      h('div', { class: 'tier-art' }),
      h('div', { class: 'tier-text' }, h('b', null, p.label), h('small', null, p.blurb)));
    el.querySelector('.tier-art')!.innerHTML = preview(p.settings);
    return el;
  }

  function step1() {
    const selected = presetOf({ ...shape, rounds });
    const toggle = h('button', { type: 'button', class: 'quiet-link', 'aria-expanded': customizing, onClick: () => { customizing = !customizing; draw(); } }, customizing ? 'Hide customize' : 'Customize');
    return [
      h('h1', { class: 'setup-title' }, 'How tricky?'),
      h('div', { class: 'tiers' }, (Object.keys(PRESETS) as PresetKey[]).map((k) => card(k, selected))),
      toggle,
      customizing ? h('div', { class: 'card custom' }, settingsForm({ ...DEFAULT_SETTINGS, ...shape, rounds }, true, (patch) => { const { rounds: _r, ...rest } = patch; shape = { ...shape, ...rest }; draw(); }, false)) : null,
      h('div', { class: 'sticky-cta' }, h('button', { class: 'btn primary big', onClick: () => { step = 2; draw(); } }, 'Next')),
    ];
  }

  function step2() {
    return [
      h('h1', { class: 'setup-title' }, 'How many rounds?'),
      h('div', { class: 'rounds' }, ROUND_CHOICES.map((r) =>
        h('button', { type: 'button', class: `round-btn${r === rounds ? ' on' : ''}`, 'aria-pressed': r === rounds, onClick: () => { rounds = r; draw(); } }, String(r)))),
      h('div', { class: 'sticky-cta' }, h('button', { class: 'btn primary big', onClick: (e: Event) => { const b = e.currentTarget as HTMLButtonElement; if (b.disabled) return; b.disabled = true; setTimeout(() => { b.disabled = false; }, 4000); onCreate({ ...shape, rounds }); } }, 'Create table')),
    ];
  }

  function draw() {
    const fresh = body.childElementCount === 0 || body.dataset.step !== String(step);
    body.dataset.step = String(step);
    body.replaceChildren(header(), h('div', { class: `setup-card${fresh ? ' enter' : ''}` }, step === 1 ? step1() : step2()));
  }
  draw();
  return () => { body.remove(); };
}
