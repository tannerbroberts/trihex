import './style.css';
import { renderHome } from './home.ts';
import { renderWelcome } from './welcome.ts';
import { getName } from './net.ts';
import { needsName } from './name.ts';

const app = document.getElementById('app')!;
let cleanup: (() => void) | void;

async function route() {
  cleanup?.();
  cleanup = undefined;
  app.replaceChildren();
  if (needsName(getName())) {
    document.body.dataset.page = 'welcome';
    cleanup = renderWelcome(app, route);
    return;
  }
  const hash = location.hash.slice(1) || '/';
  const [, page, arg] = hash.split('/');
  document.body.dataset.page = page || 'home';
  if (page === 'creative') {
    const { renderCreative } = await import('./creative/creative.ts');
    cleanup = renderCreative(app);
  } else if (page === 'r' || page === 'play') {
    const { renderPlay } = await import('./play/play.ts');
    cleanup = renderPlay(app, arg?.toUpperCase());
  } else {
    cleanup = renderHome(app);
  }
}
addEventListener('hashchange', route);
route();
