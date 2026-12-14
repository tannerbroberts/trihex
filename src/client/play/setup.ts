import { h } from '../dom.ts';
import { DEFAULT_SETTINGS, makeRound, type RoomSettings } from '../../core/game.ts';
import { mulberry32 } from '../../core/rng.ts';
import { makeBoard } from '../../core/geometry.ts';
import { boardThumb, pieceColor } from '../svg.ts';
import { PRESETS, presetOf, ROUND_CHOICES, DEFAULT_ROUNDS, type PresetKey } from '../presets.ts';
import { settingsForm } from './settings.ts';

type Shape = Omit<RoomSettings, 'rounds'>;

const previews = new Map<string, string>();
/** A small real puzzle for these settings: a seeded carve with its gap, so it reads as a trihex board. */
function preview(s: Shape): string {
  const key = JSON.stringify(s);
  let svg = previews.get(key);
  if (!svg) {
    const seed = [s.n, s.min, s.max, s.missing, +s.connected].reduce((a, v) => (a * 31 + v) | 0, 7);
    const { fixed } = makeRound({ ...s, rounds: 1 }, mulberry32(seed));
    svg = boardThumb(makeBoard(s.n), fixed, (g) => pieceColor(g, 60), true);
    previews.set(key, svg);
  }
  return svg;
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

  function art(s: Shape, cls = 'tier-art') {
    const el = h('div', { class: cls, 'aria-hidden': 'true' });
    el.innerHTML = preview(s);
    return el;
  }

  function card(k: PresetKey, selected: PresetKey | null) {
    const p = PRESETS[k];
    return h('button', { type: 'button', class: `tier${k === selected ? ' on' : ''}`, 'aria-pressed': k === selected, onClick: () => pick(k) },
      art(p.settings),
      h('div', { class: 'tier-text' }, h('b', null, p.label), h('small', null, p.blurb)));
  }

  function step1() {
    const selected = presetOf({ ...shape, rounds });
    const toggle = h('button', { type: 'button', class: 'quiet-link', 'aria-expanded': customizing, onClick: () => { customizing = !customizing; draw(); } }, customizing ? 'Hide customize' : 'Customize');
    return [
      h('h1', { class: 'setup-title' }, 'How tricky?'),
      h('div', { class: 'tiers' }, (Object.keys(PRESETS) as PresetKey[]).map((k) => card(k, selected))),
      toggle,
      customizing ? h('div', { class: 'card custom' }, art(shape, 'custom-art'), settingsForm({ ...DEFAULT_SETTINGS, ...shape, rounds }, true, (patch) => { const { rounds: _r, ...rest } = patch; shape = { ...shape, ...rest }; draw(); }, false)) : null,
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
    // the screen itself slides in on arrival; the card only animates on a step change
    const fresh = body.dataset.step !== undefined && body.dataset.step !== String(step);
    body.dataset.step = String(step);
    body.replaceChildren(header(), h('div', { class: `setup-card${fresh ? ' enter' : ''}` }, step === 1 ? step1() : step2()));
  }
  draw();
  return () => { body.remove(); };
}
