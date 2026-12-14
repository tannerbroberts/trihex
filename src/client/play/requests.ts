import { h } from '../dom.ts';
import type { ErrorCode, RoomView } from '../../core/protocol.ts';

/** One row at a time: the oldest request, plus how many more are waiting behind it. */
export function bannerRow(pending: RoomView['pending']): { first: RoomView['pending'][number]; more: number } | null {
  return pending.length ? { first: pending[0], more: pending.length - 1 } : null;
}

/** Host banner for latecomers: the oldest request, answered one at a time. Null when nobody is waiting. */
export function adminBanner(pending: RoomView['pending'], onAnswer: (id: string, accept: boolean) => void): HTMLElement | null {
  const row = bannerRow(pending);
  if (!row) return null;
  const { first: q, more } = row;
  return h('div', { class: 'admit-stack', role: 'region', 'aria-label': 'People asking to join' },
    h('div', { class: 'admit', 'data-id': q.id },
      h('span', { class: 'who' }, `${q.name} wants to join`, more ? h('small', { class: 'more' }, `+${more} more`) : null),
      h('button', { class: 'btn primary', onClick: () => onAnswer(q.id, true) }, 'Admit'),
      h('button', { class: 'btn', onClick: () => onAnswer(q.id, false) }, 'Not now')));
}

export const pendingKey = (pending: RoomView['pending']) => pending.map((q) => `${q.id}:${q.name}`).join('|');

export interface GoneCopy { title: string; own: boolean; home: boolean; retry: boolean }

/** Friendly copy for a table that can't be reached. `left` is the player's own exit; no code is a generic hiccup. */
export function goneCopy(code?: ErrorCode | 'left'): GoneCopy {
  switch (code) {
    case 'left': return { title: 'You left the room.', own: true, home: true, retry: false };
    case 'not_found': return { title: 'That table has ended', own: true, home: true, retry: false };
    case 'full': return { title: 'That table is full', own: true, home: true, retry: false };
    case 'busy':
    case 'rate_limited': return { title: 'Trihex is busy. Try again in a minute', own: false, home: true, retry: true };
    case 'host_busy': return { title: 'The host has a few requests waiting. Try again in a moment.', own: false, home: true, retry: true };
    default: return { title: 'Something went wrong. Try again.', own: false, home: true, retry: true };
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
