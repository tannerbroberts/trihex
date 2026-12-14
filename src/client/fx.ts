import { pieceColor } from './svg.ts';

export const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A burst of coloured triangles over `root`. Does nothing under prefers-reduced-motion. */
export function celebrate(root: HTMLElement): void {
  if (reducedMotion() || typeof Element === 'undefined' || !Element.prototype.animate) return;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  layer.setAttribute('aria-hidden', 'true');
  const W = innerWidth, H = innerHeight;
  const x0 = W / 2, y0 = H * 0.32, reach = Math.min(W, H) * 0.55;
  const N = 44;
  let left = N;
  const done = () => { if (--left <= 0) layer.remove(); };
  for (let i = 0; i < N; i++) {
    const t = document.createElement('i');
    const s = 9 + Math.random() * 11;
    t.style.width = `${s}px`;
    t.style.height = `${s * 0.87}px`;
    t.style.background = pieceColor(i, 64);
    layer.append(t);
    const ang = Math.random() * Math.PI * 2, v = reach * (0.35 + Math.random() * 0.65);
    const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v * 0.75 - 50;
    const rot = (Math.random() - 0.5) * 900;
    const at = (x: number, y: number, r: number, k: number) => `translate(${(x - s / 2).toFixed(1)}px, ${(y - s / 2).toFixed(1)}px) rotate(${r.toFixed(0)}deg) scale(${k})`;
    const a = t.animate([
      { transform: at(x0, y0, 0, 0.3), opacity: 1 },
      { transform: at(x0 + dx, y0 + dy, rot / 2, 1), opacity: 1, offset: 0.35 },
      { transform: at(x0 + dx * 1.15, y0 + dy + H * 0.45, rot, 0.8), opacity: 0 },
    ], { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.15,.75,.35,1)', fill: 'forwards' });
    a.onfinish = done;
    a.oncancel = done;
  }
  root.append(layer);
  setTimeout(() => layer.remove(), 3000); // belt and braces: never leave the layer behind
}
