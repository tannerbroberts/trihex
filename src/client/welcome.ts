import { h, logo } from './dom.ts';
import { setName } from './net.ts';
import { cleanName, needsName, NAME_MAX } from './name.ts';

/** First-visit name moment. Saves the name, then calls `onDone`. */
export function renderWelcome(app: HTMLElement, onDone: () => void): () => void {
  const go = h('button', { class: 'btn primary big', disabled: true, onClick: submit }, "Let's go");
  const input = h('input', {
    class: 'input big-input', placeholder: 'Ann', maxLength: NAME_MAX, autocomplete: 'given-name', enterKeyHint: 'go',
    'aria-label': 'Your name', autofocus: true,
    onInput: () => { go.disabled = needsName(input.value); },
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  function submit() {
    if (needsName(input.value)) return;
    setName(cleanName(input.value));
    onDone();
  }
  app.append(h('div', { class: 'welcome' },
    logo(120, { animated: true }),
    h('h1', null, 'Welcome to Trihex!'),
    h('p', null, 'What should we call you?'),
    input, go));
  input.focus({ preventScroll: true });
  return () => {};
}
