import { h, logo } from './dom.ts';

export function renderHome(app: HTMLElement) {
  const code = h('input', { class: 'input big-input grow code-input', placeholder: 'CODE', maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Table code' });
  const join = () => { const c = code.value.trim().toUpperCase(); if (c.length === 4) location.hash = `#/r/${c}`; };
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });

  app.append(h('div', { class: 'home' },
    h('div', { class: 'hero' },
      logo(120, { animated: true }),
      h('h1', null, 'Trihex'),
      h('p', null, 'Race to fill the hexagon with friends.'),
    ),
    h('div', { class: 'home-actions' },
      h('button', { class: 'btn primary big', onClick: () => (location.hash = '#/play') }, 'Start a table'),
      h('div', { class: 'row' }, code, h('button', { class: 'btn big', onClick: join }, 'Join')),
    ),
    h('a', { class: 'studio-link', href: '#/creative' }, 'Creative studio (best on a computer) ›'),
  ));
}
