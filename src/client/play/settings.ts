import { h } from '../dom.ts';
import type { RoomSettings } from '../../core/game.ts';

export function stepper(value: number, min: number, max: number, onChange: (v: number) => void, opts: { disabled?: boolean; fmt?: (v: number) => string } = {}) {
  const v = Math.max(min, Math.min(max, value));
  return h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': 'decrease', disabled: opts.disabled || v <= min, onClick: () => onChange(v - 1) }, '−'),
    h('span', null, opts.fmt ? opts.fmt(v) : String(v)),
    h('button', { type: 'button', 'aria-label': 'increase', disabled: opts.disabled || v >= max, onClick: () => onChange(v + 1) }, '+'),
  );
}

function toggle(on: boolean, onChange: (v: boolean) => void, disabled = false) {
  const input = h('input', { type: 'checkbox', checked: on, disabled, onChange: (e: Event) => onChange((e.target as HTMLInputElement).checked) });
  return h('label', { class: 'switch' }, input, h('span', { class: 'knob' }));
}

function row(label: string, hint: string, control: Node) {
  return h('div', { class: 'setting' }, h('div', { class: 'lbl' }, h('b', null, label), hint ? h('small', null, hint) : null), control);
}

/** Upper bound on how many pieces a board can be carved into. */
export const maxPieces = (s: Pick<RoomSettings, 'n' | 'min'>) => Math.max(1, Math.floor((6 * s.n * s.n) / s.min));

/** Room settings form. Read-only when `editable` is false. */
export function settingsForm(s: RoomSettings, editable: boolean, onChange: (patch: Partial<RoomSettings>) => void, showRounds = true): HTMLElement {
  const dis = !editable;
  const cells = 6 * s.n * s.n;
  const cap = maxPieces(s);
  const missing = Math.min(s.missing, cap);
  const seg = h('div', { class: 'seg' }, ...[1, 2, 3, 4].map((n) =>
    h('button', { type: 'button', class: n === s.n ? 'on' : '', disabled: dis, onClick: () => onChange({ n, min: Math.min(s.min, 6 * n * n), max: Math.max(Math.min(s.min, 6 * n * n), s.max) }) }, String(n))));
  return h('div', { class: 'settings-grid' },
    row('Hexagon size', `${s.n} per edge · ${cells} triangles`, seg),
    row('Smallest piece', 'triangles', stepper(s.min, 1, Math.min(12, cells), (v) => onChange({ min: v, max: Math.max(v, s.max) }), { disabled: dis })),
    row('Largest piece', 'triangles', stepper(s.max, s.min, 16, (v) => onChange({ max: v }), { disabled: dis })),
    row('Missing pieces', missing >= cap ? 'empty board — place them all' : 'pieces you must place', stepper(missing, 1, cap, (v) => onChange({ missing: v }), { disabled: dis, fmt: (v) => (v >= cap ? 'All' : String(v)) })),
    row('Connected gap', 'missing pieces touch: one big hole', toggle(s.connected, (v) => onChange({ connected: v }), dis)),
    row('Rotate pieces', '', toggle(s.rotate, (v) => onChange({ rotate: v }), dis)),
    row('Flip pieces', '', toggle(s.flip, (v) => onChange({ flip: v }), dis)),
    showRounds ? row('Rounds', '', stepper(s.rounds, 1, 20, (v) => onChange({ rounds: v }), { disabled: dis })) : null,
  );
}
