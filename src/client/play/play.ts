import QRCode from 'qrcode';
import { h, toast, logo } from '../dom.ts';
import { Net, getName, setName, getToken, onWake } from '../net.ts';
import { DEFAULT_SETTINGS, type RoomSettings } from '../../core/game.ts';
import type { RoomView, ServerMsg, PuzzleView } from '../../core/protocol.ts';
import type { FillPlacement } from '../../core/game.ts';
import { settingsForm, stepper } from './settings.ts';
import { GameScreen, fmtTime } from './game.ts';

type Screen = 'connecting' | 'create' | 'joining' | 'gone' | 'lobby' | 'game' | 'results';

export function renderPlay(app: HTMLElement, code?: string) {
  let room: RoomView | null = null;
  let you = getToken();
  let offset = 0; // server clock − local clock
  let hadRoom = false;
  let joinSent = false;
  let goneMsg = '';
  let screen: Screen = 'connecting';
  let screenKey = '';
  let game: GameScreen | null = null;
  let pending: { puzzle: PuzzleView; fill: FillPlacement[] } | null = null;
  let draft: RoomSettings = { ...DEFAULT_SETTINGS };
  let draftSeats = 4;
  let lanBase: string | null = null;
  let online = false;
  const clock = () => Date.now() + offset;

  const root = h('div');
  app.append(root);

  // ---------- persistent widgets ----------
  let helloTimer = 0;
  const nameInput = h('input', {
    class: 'input grow', value: getName(), placeholder: 'Your name', maxLength: 20,
    onInput: () => {
      setName(nameInput.value.trim());
      clearTimeout(helloTimer);
      helloTimer = window.setTimeout(() => net.send({ t: 'hello', token: getToken(), name: getName() || 'Player' }), 350);
    },
  });
  const nameBar = () => h('div', { class: 'card namecard' }, h('div', { class: 'row' }, h('span', { class: 'label' }, 'Name'), nameInput));
  const statusDot = h('span', { class: 'net-dot', title: 'connection' });

  if (['localhost', '127.0.0.1', '::1'].includes(location.hostname)) {
    fetch('/api/info').then((r) => r.json()).then((i: { lan: string[]; port: number }) => {
      // prefer a home-network address over VPN/other interfaces
      const ip = i.lan.find((a) => a.startsWith('192.168.')) ?? i.lan[0];
      lanBase = ip ? `http://${ip}:${i.port}` : location.origin;
      if (screen === 'lobby') { screenKey = ''; render(); }
    }).catch(() => { lanBase = location.origin; });
  } else lanBase = location.origin;

  // ---------- networking ----------
  const net = new Net(onMsg, (on) => {
    online = on;
    statusDot.classList.toggle('on', on);
    if (!on) joinSent = false;
  });
  const offWake = onWake(() => { if (!net.online) toast('Reconnecting…'); });

  function onMsg(m: ServerMsg) {
    if (m.t === 'error') {
      if (screen === 'joining' || (!room && code)) { goneMsg = m.msg; screen = 'gone'; render(); }
      else toast(m.msg, 'error');
      return;
    }
    if (m.t === 'puzzle') {
      if (game && game.puzzle.round === m.puzzle.round) game.setFill(m.fill);
      else { pending = m; render(); }
      return;
    }
    if (m.t === 'joinRequest') return; // screens arrive with the latecomer UI
    // room
    you = m.you;
    const prev = room;
    room = m.room;
    if (room) {
      offset = room.now - Date.now();
      hadRoom = true;
      if (code !== room.code) { code = room.code; history.replaceState(null, '', `#/r/${room.code}`); }
      if (prev && prev.phase !== room.phase && room.phase === 'playing') navigator.vibrate?.(30);
    } else if (hadRoom) {
      goneMsg = 'You left the room.';
      screen = 'gone';
      return render();
    } else if (code && !joinSent) {
      joinSent = true;
      screen = 'joining';
      net.send({ t: 'join', code });
    } else if (!code) screen = 'create';
    render();
  }

  // ---------- rendering ----------
  function decideScreen(): Screen {
    if (!room) return screen === 'gone' ? 'gone' : screen;
    if (room.phase === 'lobby') return 'lobby';
    if (room.phase === 'playing') return pending || game ? 'game' : 'connecting';
    return 'results';
  }

  function render() {
    screen = decideScreen();
    const key = screen === 'game' ? `game:${pending?.puzzle.round ?? game?.puzzle.round}` : screen;
    if (screen === 'game') {
      if (pending && (!game || game.puzzle.round !== pending.puzzle.round)) {
        game?.destroy();
        game = new GameScreen(pending.puzzle, pending.fill, (fill) => net.send({ t: 'fill', fill }), clock);
        pending = null;
        if (import.meta.env.DEV) (window as any).__game = game; // test hook
      } else if (pending) { game!.setFill(pending.fill); pending = null; }
    } else if (game && screen !== 'results') { game.destroy(); game = null; }

    if (key !== screenKey) {
      screenKey = key;
      root.replaceChildren(build());
    }
    update();
  }

  // Containers re-filled on each update for the current screen.
  const slots: Record<string, HTMLElement> = {};
  const slot = (name: string, cls = '') => (slots[name] = h('div', { class: cls }));

  function topbar(title: string | Node, right?: Node) {
    return h('div', { class: 'topbar' },
      h('a', { href: '#/', 'aria-label': 'home', onClick: (e: Event) => { e.preventDefault(); leave(); } }, logo(30)),
      typeof title === 'string' ? h('span', { class: 'title' }, title) : title,
      h('span', { class: 'grow' }), statusDot, right ?? null);
  }

  function leave() {
    if (room) net.send({ t: 'leave' });
    hadRoom = false; room = null;
    location.hash = '#/';
  }

  function build(): HTMLElement {
    switch (screen) {
      case 'connecting':
      case 'joining':
        return h('div', { class: 'play center' }, topbar('Trihex'), h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('p', { class: 'muted' }, screen === 'joining' ? `Joining ${code}…` : online ? 'Loading…' : 'Connecting…')));
      case 'gone':
        return h('div', { class: 'play center' }, topbar('Trihex'),
          h('div', { class: 'card', style: 'text-align:center' }, h('h2', null, goneMsg || 'Room unavailable'), h('p', { class: 'muted' }, code ? `Room ${code}` : ''),
            h('div', { class: 'row', style: 'justify-content:center' },
              h('button', { class: 'btn primary big', onClick: () => (location.hash = '#/') }, 'Home'),
              code ? h('button', { class: 'btn big', onClick: () => { joinSent = true; hadRoom = false; screen = 'joining'; render(); net.send({ t: 'join', code: code! }); } }, 'Try again') : null)));
      case 'create':
        return h('div', { class: 'play' }, topbar('New room'), nameBar(),
          h('div', { class: 'card' }, h('h3', null, 'Table'), slot('seats')),
          h('div', { class: 'card' }, h('h3', null, 'Puzzle'), slot('settings')),
          h('div', { class: 'sticky-cta' }, h('button', { class: 'btn primary big', onClick: () => net.send({ t: 'create', settings: draft, seats: draftSeats }) }, 'Create room')));
      case 'lobby':
        return h('div', { class: 'play' }, topbar(h('span', { class: 'code-pill' }, room!.code), h('button', { class: 'btn ghost', onClick: leave }, 'Leave')),
          nameBar(),
          h('div', { class: 'card share' }, slot('qr', 'qr'), slot('link', 'link-row')),
          h('div', { class: 'card' }, slot('seathead', 'row between'), slot('seats', 'seats')),
          h('div', { class: 'card' }, slot('sethead'), slot('settings')),
          slot('cta', 'sticky-cta'));
      case 'game':
        return game!.el;
      case 'results':
        return h('div', { class: 'play' }, topbar(h('span', { class: 'code-pill' }, room!.code)), slot('head'), slot('podium', 'podium'), slot('foot', 'sticky-cta'));
    }
  }

  function update() {
    if (screen === 'create') {
      slots.seats.replaceChildren(h('div', { class: 'setting' }, h('div', { class: 'lbl' }, h('b', null, 'Seats'), h('small', null, 'players at the table')), stepper(draftSeats, 1, 12, (v) => { draftSeats = v; update(); })));
      slots.settings.replaceChildren(settingsForm(draft, true, (p) => { draft = { ...draft, ...p }; update(); }));
    } else if (screen === 'lobby') updateLobby();
    else if (screen === 'game') game!.update(room!, you);
    else if (screen === 'results') updateResults();
  }

  let qrFor = '';
  function updateLobby() {
    const r = room!;
    const me = r.players.find((p) => p.id === you);
    const host = !!me?.isHost;
    const url = `${lanBase ?? location.origin}/#/r/${r.code}`;
    if (lanBase && qrFor !== url) {
      qrFor = url;
      QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: '#0b0e1c', light: '#ffffff' } })
        .then((src) => slots.qr?.replaceChildren(h('img', { src, alt: `QR code for ${url}` })));
    }
    slots.link.replaceChildren(h('code', null, url.replace(/^https?:\/\//, '')),
      h('button', { class: 'btn', onClick: () => copy(url) }, 'Copy'));
    slots.seathead.replaceChildren(h('h3', null, `Players ${r.players.length}/${r.seats}`),
      host ? stepper(r.seats, Math.max(1, r.players.length), 12, (v) => net.send({ t: 'seats', seats: v })) : h('span'));
    const seats: Node[] = r.players.map((p) => h('div', { class: `seat taken${p.ready ? ' ready' : ''}${p.connected ? '' : ' off'}` },
      h('div', { class: 'nm' }, p.isHost ? '👑' : null, h('span', null, p.name + (p.id === you ? ' (you)' : '')),
        (host || !p.connected) && p.id !== you ? h('button', { class: 'kick', 'aria-label': `remove ${p.name}`, onClick: () => net.send({ t: 'kick', id: p.id }) }, '×') : null),
      h('div', { class: 'st' }, !p.connected ? 'offline' : p.ready ? 'ready' : 'not ready')));
    for (let i = r.players.length; i < r.seats; i++) seats.push(h('div', { class: 'seat' }, h('div', { class: 'st' }, 'open seat')));
    slots.seats.replaceChildren(...seats);
    slots.sethead.replaceChildren(h('h3', null, host ? 'Puzzle settings' : 'Puzzle settings (host)'));
    slots.settings.replaceChildren(settingsForm(r.settings, host, (p) => net.send({ t: 'settings', settings: p })));
    const notReady = r.players.filter((p) => !p.ready).length;
    slots.cta.replaceChildren(
      h('button', { class: `btn big ${me?.ready ? '' : 'primary'}`, onClick: () => net.send({ t: 'ready', ready: !me?.ready }) },
        me?.ready ? (notReady ? `Waiting for ${notReady}… (tap to cancel)` : 'Starting…') : 'I’m ready'));
  }

  function updateResults() {
    const r = room!;
    const final = r.phase === 'final';
    const host = r.players.find((p) => p.id === you)?.isHost;
    slots.head.replaceChildren(h('h2', { style: 'margin:0' }, final ? 'Final standings' : `Round ${r.round} of ${r.settings.rounds}`),
      h('p', { class: 'countdown', 'data-next': '1', hidden: final }, ''));
    const ranked = [...r.players].sort((a, b) => b.score - a.score);
    slots.podium.replaceChildren(...ranked.map((p) => {
      const rank = ranked.findIndex((q) => q.score === p.score) + 1;
      return h('div', { class: `prow${rank === 1 ? ' first' : ''}${p.id === you ? ' me' : ''}` },
        h('span', { class: 'rk' }, String(rank)),
        h('div', null, h('div', { style: 'font-weight:700' }, p.name), h('div', { class: 'muted', style: 'font-size:12px' }, p.finishedMs != null ? `solved in ${fmtTime(p.finishedMs)}` : 'did not finish')),
        h('span', { class: 'pts' }, h('span', { class: 'gain' }, p.lastPoints ? `+${p.lastPoints} ` : ''), String(p.score)));
    }));
    slots.foot.replaceChildren(final
      ? (host ? h('button', { class: 'btn primary big', onClick: () => net.send({ t: 'toLobby' }) }, 'Back to lobby') : h('p', { class: 'countdown' }, 'Waiting for the host…'))
      : h('span'));
  }

  function copy(url: string) {
    (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => toast('Link copied', 'good'), () => toast(url));
  }

  // ---------- ticking clocks ----------
  const iv = setInterval(() => {
    if (screen === 'game') game?.tick();
    if (screen === 'results' && room?.nextAt) {
      const el = root.querySelector('[data-next]');
      if (el) el.textContent = `Next round in ${Math.max(0, Math.ceil((room.nextAt - clock()) / 1000))}s`;
    }
  }, 100);

  render();
  return () => { clearInterval(iv); offWake(); game?.destroy(); net.close(); clearTimeout(helloTimer); };
}
