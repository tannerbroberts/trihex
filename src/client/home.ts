import { h, logo, isPhone } from './dom.ts';
import { getName, setName } from './net.ts';

export function renderHome(app: HTMLElement) {
  const name = h('input', { class: 'input', value: getName(), placeholder: 'Your name', maxLength: 20, onInput: (e: Event) => setName((e.target as HTMLInputElement).value) });
  const code = h('input', { class: 'input grow', placeholder: 'CODE', maxLength: 4, style: 'text-transform:uppercase;letter-spacing:.2em;font-weight:800;text-align:center' });
  const join = () => { const c = code.value.trim().toUpperCase(); if (c.length === 4) location.hash = `#/r/${c}`; };
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });

  app.append(h('div', { class: 'home' },
    h('div', { class: 'hero' },
      logo(110),
      h('h1', null, 'Trihex'),
      h('p', null, 'Fill the hexagon. Every piece is made of triangles — and there are always more ways to fit them than you think.'),
      h('div', { class: 'namebar' }, h('span', { class: 'label' }, 'Name'), name),
    ),
    h('div', { class: 'modes' },
      h('div', { class: 'card mode' },
        h('div', { class: 'row' }, h('h2', null, 'Compete'), h('span', { class: 'badge', style: 'background:rgba(94,224,160,.15);color:var(--good)' }, 'phones')),
        h('p', null, 'Open a table, share the QR code, and race your friends to fill the missing pieces.'),
        h('button', { class: 'btn primary big', onClick: () => (location.hash = '#/play') }, 'Create a room'),
        h('div', { class: 'row' }, code, h('button', { class: 'btn big', onClick: join }, 'Join')),
      ),
      h('div', { class: 'card mode' },
        h('div', { class: 'row' }, h('h2', null, 'Creative studio'), h('span', { class: 'badge' }, 'desktop')),
        h('p', null, 'Draw or randomly carve piece sets, then watch the solver hunt down every distinct solution, step by step.'),
        h('button', { class: 'btn big', onClick: () => (location.hash = '#/creative') }, isPhone() ? 'Open (best on a computer)' : 'Open studio'),
      ),
    ),
  ));
}
