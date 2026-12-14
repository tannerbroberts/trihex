import { h } from '../dom.ts';
import type { ErrorCode, RoomView } from '../../core/protocol.ts';

/** Host banner for latecomers; stacked when several ask. Null when nobody is waiting. */
export function adminBanner(pending: RoomView['pending'], onAnswer: (id: string, accept: boolean) => void): HTMLElement | null {
  if (!pending.length) return null;
  return h('div', { class: 'admit-stack', role: 'region', 'aria-label': 'People asking to join' },
    pending.map((q) => h('div', { class: 'admit', 'data-id': q.id },
      h('span', { class: 'who' }, `${q.name} wants to join`),
      h('button', { class: 'btn primary', onClick: () => onAnswer(q.id, true) }, 'Admit'),
      h('button', { class: 'btn', onClick: () => onAnswer(q.id, false) }, 'Not now'))));
}

export const pendingKey = (pending: RoomView['pending']) => pending.map((q) => `${q.id}:${q.name}`).join('|');

export interface GoneCopy { title: string; own: boolean; home: boolean; retry: boolean }

/** Friendly copy for a table that can't be reached. */
export function goneCopy(code?: ErrorCode, fallback = ''): GoneCopy {
  switch (code) {
    case 'not_found': return { title: 'That table has ended', own: true, home: true, retry: false };
    case 'full': return { title: 'That table is full', own: true, home: true, retry: false };
    case 'busy':
    case 'rate_limited': return { title: 'Trihex is busy. Try again in a minute', own: false, home: true, retry: true };
    default: return { title: fallback || 'That table isn\'t available', own: true, home: true, retry: false };
  }
}

export function askingScreen(host: string, name: string, onCancel: () => void): HTMLElement {
  return h('div', { class: 'play center req' },
    h('div', { class: 'card req-card' },
      h('div', { class: 'spinner' }),
      h('h2', null, `Asking ${host} to let you in…`),
      h('p', { class: 'req-name' }, name),
      h('button', { class: 'btn big', onClick: onCancel }, 'Cancel')));
}

export function declinedScreen(host: string, onAgain: () => void, onOwn: () => void): HTMLElement {
  return h('div', { class: 'play center req' },
    h('div', { class: 'card req-card' },
      h('h2', null, `${host} isn't letting new players in right now`),
      h('button', { class: 'btn primary big', onClick: onAgain }, 'Ask again'),
      h('button', { class: 'btn big', onClick: onOwn }, 'Start your own table')));
}
