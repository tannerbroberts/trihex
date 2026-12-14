type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { class?: string; style?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'style') el.setAttribute('style', String(v));
    else if (k in el && typeof v !== 'string') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el: Element, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

export function toast(msg: string, kind: 'info' | 'error' | 'good' = 'info', ms = 2600) {
  let host = document.querySelector('.toasts');
  if (!host) { host = h('div', { class: 'toasts' }); document.body.append(host); }
  const t = h('div', { class: `toast ${kind}` }, msg);
  host.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

export const isPhone = () => matchMedia('(max-width: 820px), (pointer: coarse)').matches;

/** The triangle-hexagon logo. `animated`: the six triangles fly in, then the whole mark turns slowly. */
export function logo(size = 28, opts: { animated?: boolean } = {}) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '-1.1 -1 2.2 2');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.classList.add('logo');
  if (opts.animated) s.classList.add('logo-anim');
  const c = (k: number) => [Math.cos((Math.PI / 3) * k), -Math.sin((Math.PI / 3) * k)];
  let inner = '';
  for (let k = 0; k < 6; k++) {
    const [ax, ay] = c(k), [bx, by] = c(k + 1);
    inner += `<polygon points="0,0 ${ax},${ay} ${bx},${by}" fill="hsl(${200 + k * 137.5} 72% 62%)" stroke="#0b0e1c" stroke-width="0.06" style="--k:${k}"/>`;
  }
  s.innerHTML = inner;
  return s;
}
