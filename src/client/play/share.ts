import QRCode from 'qrcode';
import { h, toast } from '../dom.ts';
import type { RoomView } from '../../core/protocol.ts';

/** Open the phone's share sheet, or copy the link when there isn't one. Dismissing the sheet is silent. */
export async function shareLink(url: string, hostName: string): Promise<void> {
  if (navigator.share) {
    try { await navigator.share({ title: 'Trihex', text: `Join ${hostName}'s Trihex table`, url }); return; }
    catch (e) { if ((e as DOMException)?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copied', 'good'); }
  catch { toast('Could not copy the link', 'error'); }
}

const hostOf = (room: RoomView) => room.players.find((p) => p.isHost)?.name ?? 'Your';

/** The host's QR-first invite screen. Call `updateShare` as the room changes. */
export function renderShare(room: RoomView, url: string, onDone: () => void): HTMLElement {
  const qr = h('div', { class: 'qr big', role: 'img', 'aria-label': 'QR code to join this table' });
  QRCode.toDataURL(url, { margin: 1, width: 640, color: { dark: '#0b0e1c', light: '#ffffff' } })
    .then((src) => qr.replaceChildren(h('img', { src, alt: '' })), () => qr.classList.add('failed'));
  const el = h('div', { class: 'play share-screen' },
    h('div', { class: 'share-head' },
      h('h1', null, `${hostOf(room)}'s table · ${room.code}`),
      h('p', { class: 'muted' }, "Have everyone scan this with their phone's camera")),
    qr,
    h('div', { class: 'joined', 'aria-live': 'polite' }),
    h('div', { class: 'share-actions' },
      h('button', { class: 'btn big', onClick: () => void shareLink(url, hostOf(room)) }, 'Send link instead'),
      h('button', { class: 'btn primary big', onClick: onDone }, 'Everyone\'s here →')));
  updateShare(el, room);
  return el;
}

/** Refresh the "who has joined" row; people already shown don't pop in again. */
export function updateShare(el: HTMLElement, room: RoomView) {
  const row = el.querySelector('.joined')!;
  const have = new Map([...row.children].map((c) => [(c as HTMLElement).dataset.id, c]));
  const ids = new Set(room.players.map((p) => p.id));
  for (const [id, c] of have) if (!ids.has(id!)) c.remove();
  for (const p of room.players) {
    const chip = have.get(p.id);
    if (chip) { chip.querySelector('span')!.textContent = p.name; continue; }
    row.append(h('div', { class: `chip${have.size ? ' pop' : ''}`, 'data-id': p.id }, h('i', null, '✓'), h('span', null, p.name)));
  }
}
