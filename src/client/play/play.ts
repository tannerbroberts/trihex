import { h, toast, logo } from '../dom.ts';
import { cleanName } from '../name.ts';
import { Net, getName, setName, getToken, onWake } from '../net.ts';
import type { RoomView, ServerMsg, PuzzleView, ErrorCode } from '../../core/protocol.ts';
import type { FillPlacement } from '../../core/game.ts';
import { PRESETS, presetOf } from '../presets.ts';
import { settingsForm } from './settings.ts';
import { renderSetup } from './setup.ts';
import { GameScreen, fmtTime } from './game.ts';
import { renderShare, updateShare } from './share.ts';
import { celebrate } from '../fx.ts';
import { adminBanner, pendingKey, goneCopy, askingScreen, declinedScreen } from './requests.ts';

type Screen = 'connecting' | 'create' | 'joining' | 'gone' | 'share' | 'lobby' | 'game' | 'results' | 'asking' | 'declined' | 'waiting';
type Req = { state: 'asking' | 'declined'; code: string; host: string };

export function renderPlay(app: HTMLElement, code?: string) {
  let room: RoomView | null = null;
  let you = getToken();
  let offset = 0; // server clock − local clock
  let hadRoom = false;
  let joinSent = false;
  let goneCode: ErrorCode | 'left' | undefined;
  let req: Req | null = null;
  let showShare = false;
  let settingsOpen = false;
  let bannerKey = '';
  let screen: Screen = 'connecting';
  let screenKey = '';
  let game: GameScreen | null = null;
  let pending: { puzzle: PuzzleView; fill: FillPlacement[] } | null = null;
  let offSetup: (() => void) | null = null;
  let lanBase: string | null = null;
  let online = false;
  let cheered = ''; // phase:round already celebrated on the results screen
  let seen: Set<string> | null = null; // lobby seats already shown, so only newcomers pop in
  let wasReady = new Set<string>();
  const clock = () => Date.now() + offset;

  const root = h('div');
  const bannerLayer = h('div', { class: 'admit-layer' });
  app.append(root, bannerLayer);

  // ---------- persistent widgets ----------
  let helloTimer = 0;
  const nameInput = h('input', {
    class: 'input grow', value: getName(), placeholder: 'Your name', maxLength: 20,
    onInput: () => {
      const name = cleanName(nameInput.value);
      if (!name) return;
      setName(name);
      clearTimeout(helloTimer);
      helloTimer = window.setTimeout(() => net.send({ t: 'hello', token: getToken(), name }), 350);
    },
  });
  const nameBar = () => h('div', { class: 'card namecard', hidden: true }, h('div', { class: 'row' }, h('span', { class: 'label' }, 'Name'), nameInput));
  const statusDot = h('span', { class: 'net-dot', title: 'connection' });

  if (['localhost', '127.0.0.1', '::1'].includes(location.hostname)) {
    fetch('/api/info').then((r) => r.json()).then((i: { lan: string[]; port: number }) => {
      // prefer a home-network address over VPN/other interfaces
      const ip = i.lan.find((a) => a.startsWith('192.168.')) ?? i.lan[0];
      lanBase = ip ? `http://${ip}:${i.port}` : location.origin;
      if (screen === 'share') { screenKey = ''; render(); }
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
      if (room) toast(m.code === 'full' ? 'The table is full' : m.msg, 'error'); // already seated: stay put
      else {
        // a create or join attempt failed: say so kindly
        showShare = false; req = null;
        goneCode = m.code; screen = 'gone'; render();
      }
      return;
    }
    if (m.t === 'puzzle') {
      if (game && game.puzzle.round === m.puzzle.round) game.setFill(m.fill);
      else { pending = m; render(); }
      return;
    }
    if (m.t === 'joinRequest') {
      req = { state: m.state, code: m.code, host: m.host };
      if (!room) { screen = m.state; render(); }
      return;
    }
    // room
    you = m.you;
    const prev = room;
    room = m.room;
    if (room) {
      req = null; goneCode = undefined;
      offset = room.now - Date.now();
      hadRoom = true;
      if (code !== room.code) { code = room.code; history.replaceState(null, '', `#/r/${room.code}`); }
      if (prev && prev.phase !== room.phase && room.phase === 'playing') navigator.vibrate?.(30);
      const was = prev?.players.find((p) => p.id === you), now = room.players.find((p) => p.id === you);
      if (room.phase === 'playing' && prev?.round === room.round && was?.finishedMs == null && now?.finishedMs != null) celebrate(root);
    } else if (hadRoom) {
      goneCode = 'left';
      screen = 'gone';
      return render();
    } else if (code && !joinSent && req?.state !== 'declined') {
      joinSent = true;
      screen = 'joining';
      net.send({ t: 'join', code });
    } else if (!code) screen = 'create';
    render();
  }

  // ---------- rendering ----------
  function decideScreen(): Screen {
    if (!room) return req ? req.state : screen === 'gone' ? 'gone' : screen;
    if (room.phase === 'lobby') return showShare ? 'share' : 'lobby';
    showShare = false;
    if (room.phase === 'playing') return room.players.find((p) => p.id === you)?.waiting ? 'waiting' : pending || game ? 'game' : 'connecting';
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
      offSetup?.(); offSetup = null;
      const el = build();
      // fade and slide in; the game only fades, because the coach is fixed inside it
      el.classList.add(screen === 'game' ? 'screen-fade' : 'screen-in');
      root.replaceChildren(el);
    }
    update();
    updateBanner();
  }

  /** Latecomer requests, over every screen but never in the way of play. */
  function updateBanner() {
    const host = !!room?.players.find((p) => p.id === you)?.isHost;
    const key = host ? pendingKey(room!.pending) : '';
    if (key === bannerKey) return;
    bannerKey = key;
    const el = host ? adminBanner(room!.pending, (id, accept) => net.send({ t: 'admit', id, accept })) : null;
    bannerLayer.replaceChildren(...(el ? [el] : []));
    document.body.classList.toggle('has-admit', !!el);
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
    else if (req) net.send({ t: 'cancelJoin' });
    hadRoom = false; goneCode = undefined; room = null; showShare = false;
    location.hash = '#/';
  }

  function build(): HTMLElement {
    switch (screen) {
      case 'connecting':
      case 'joining':
        return h('div', { class: 'play center' }, topbar('Trihex'), h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('p', { class: 'muted' }, screen === 'joining' ? `Joining ${code}…` : online ? 'Loading…' : 'Connecting…')));
      case 'gone': {
        const g = goneCopy(goneCode);
        return h('div', { class: 'play center req' }, topbar('Trihex'),
          h('div', { class: 'card req-card' }, h('h2', null, g.title),
            g.retry ? h('button', { class: 'btn primary big', onClick: tryAgain }, 'Try again') : null,
            g.own ? h('button', { class: 'btn primary big', onClick: ownTable }, 'Start your own table') : null,
            g.home ? h('button', { class: 'btn big', onClick: () => (location.hash = '#/') }, 'Home') : null));
      }
      case 'asking':
        return h('div', { class: 'play center' }, topbar('Trihex'), askingScreen(req!.host, getName() || 'Player', () => { net.send({ t: 'cancelJoin' }); req = null; location.hash = '#/'; }));
      case 'declined':
        return h('div', { class: 'play center' }, topbar('Trihex'), declinedScreen(req!.host,
          () => { req = { ...req!, state: 'asking' }; joinSent = true; net.send({ t: 'join', code: req.code }); screen = 'asking'; render(); }, ownTable));
      case 'share':
        return renderShare(room!, shareUrl(), () => { showShare = false; render(); });
      case 'create': {
        const el = h('div', { class: 'play' });
        offSetup = renderSetup(el, (settings) => { showShare = true; net.send({ t: 'create', settings }); });
        return el;
      }
      case 'lobby':
        return h('div', { class: 'play lobby' }, topbar(h('span', { class: 'code-pill' }, room!.code), h('button', { class: 'btn ghost', onClick: leave }, 'Leave')),
          h('div', { class: 'card' }, slot('seathead', 'row between'), slot('seats', 'seats'),
            h('button', { type: 'button', class: 'quiet-link', onClick: (e: Event) => { const n = (e.currentTarget as HTMLElement).nextElementSibling as HTMLElement; n.hidden = !n.hidden; if (!n.hidden) nameInput.focus(); } }, 'Change name'),
            nameBar()),
          h('div', { class: 'card' }, slot('sethead'), slot('settings')),
          slot('cta', 'sticky-cta'));
      case 'game':
        return game!.el;
      case 'results':
        return h('div', { class: 'play' }, topbar(h('span', { class: 'code-pill' }, room!.code)), slot('head', 'results-head'), slot('podium', 'podium'), slot('foot', 'sticky-cta'));
      case 'waiting':
        return h('div', { class: 'play' }, topbar(h('span', { class: 'code-pill' }, room!.code)),
          h('div', { class: 'card req-card' }, h('h2', null, 'You\'re in! You\'ll play from the next round')), slot('podium', 'podium'));
    }
  }

  function update() {
    if (screen === 'lobby') updateLobby();
    else if (screen === 'game') game!.update(room!, you);
    else if (screen === 'results') updateResults();
    else if (screen === 'share') updateShare(root.firstElementChild as HTMLElement, room!);
    else if (screen === 'waiting') slots.podium.replaceChildren(...standings());
  }

  const shareUrl = () => `${lanBase ?? location.origin}/#/r/${room!.code}`;

  function tryAgain() {
    if (code) { joinSent = true; hadRoom = false; screen = 'joining'; render(); net.send({ t: 'join', code }); }
    else { screen = 'create'; screenKey = ''; render(); }
  }
  function ownTable() { if (req) net.send({ t: 'cancelJoin' }); location.hash = '#/play'; }

  function updateLobby() {
    const r = room!;
    const me = r.players.find((p) => p.id === you);
    const host = !!me?.isHost;
    slots.seathead.replaceChildren(h('h3', null, `Players ${r.players.length}`),
      h('button', { class: 'btn', onClick: () => { showShare = true; render(); } }, 'Invite more'));
    const fresh = (p: (typeof r.players)[number]) => `${seen && !seen.has(p.id) ? ' pop' : ''}${seen && p.ready && !wasReady.has(p.id) ? ' just-ready' : ''}`;
    slots.seats.replaceChildren(...r.players.map((p) => h('div', { class: `seat taken${p.ready ? ' ready' : ''}${p.connected ? '' : ' off'}${fresh(p)}` },
      h('div', { class: 'nm' }, p.isHost ? '👑' : null, h('span', null, p.name + (p.id === you ? ' (you)' : '')),
        (host || !p.connected) && p.id !== you ? h('button', { class: 'kick', 'aria-label': `remove ${p.name}`, onClick: () => net.send({ t: 'kick', id: p.id }) }, '×') : null),
      h('div', { class: 'st' }, p.ready && p.connected ? h('i', { class: 'ready-dot' }) : null, !p.connected ? 'offline' : p.ready ? 'ready' : 'not ready'))));
    seen = new Set(r.players.map((p) => p.id));
    wasReady = new Set(r.players.filter((p) => p.ready).map((p) => p.id));
    const tier = presetOf(r.settings);
    const summary = `Puzzle: ${tier ? PRESETS[tier].label : 'Custom'} · ${r.settings.rounds} ${r.settings.rounds === 1 ? 'round' : 'rounds'}`;
    slots.sethead.replaceChildren(h('button', { type: 'button', class: 'fold', 'aria-expanded': settingsOpen, onClick: () => { settingsOpen = !settingsOpen; updateLobby(); } },
      h('span', null, summary), h('span', { class: 'chev' }, settingsOpen ? '⌄' : '›')));
    slots.settings.replaceChildren(...(settingsOpen ? [settingsForm(r.settings, host, (p) => net.send({ t: 'settings', settings: p }))] : []));
    const notReady = r.players.filter((p) => !p.ready).length;
    slots.cta.replaceChildren(
      h('button', { class: `btn big ${me?.ready ? '' : 'primary'}`, onClick: () => net.send({ t: 'ready', ready: !me?.ready }) },
        me?.ready ? (notReady ? `Waiting for ${notReady}… (tap to cancel)` : 'Starting…') : 'I\'m ready'));
  }

  function standings(): Node[] {
    const ranked = [...room!.players].sort((a, b) => b.score - a.score);
    return ranked.map((p) => {
      const rank = ranked.findIndex((q) => q.score === p.score) + 1;
      return h('div', { class: `prow${rank === 1 && p.score > 0 ? ' first' : ''}${p.id === you ? ' me' : ''}` },
        h('span', { class: 'rk' }, String(rank)),
        h('div', null, h('div', { style: 'font-weight:700' }, p.name), h('div', { class: 'muted', style: 'font-size:12px' }, p.waiting ? 'joining next round' : room!.phase === 'playing' ? 'playing now' : p.finishedMs != null ? `solved in ${fmtTime(p.finishedMs)}` : 'did not finish')),
        h('span', { class: 'pts' }, h('span', { class: 'gain' }, p.lastPoints ? `+${p.lastPoints} ` : ''), String(p.score)));
    });
  }

  function updateResults() {
    const r = room!;
    const final = r.phase === 'final';
    const host = r.players.find((p) => p.id === you)?.isHost;
    slots.head.replaceChildren(h('h2', null, final ? 'Final standings' : `Round ${r.round} of ${r.settings.rounds}`),
      h('p', { class: 'countdown', 'data-next': '1', hidden: final }, ''),
      r.players.find((p) => p.id === you)?.waiting ? h('p', { class: 'muted' }, 'You\'ll play from the next round') : h('span'));
    slots.podium.replaceChildren(...standings());
    slots.foot.replaceChildren(...(final
      ? [host ? h('button', { class: 'btn primary big', onClick: () => net.send({ t: 'toLobby' }) }, 'Back to lobby') : h('p', { class: 'countdown' }, 'Waiting for the host…')]
      : []));
    const key = `${r.phase}:${r.round}`;
    if (cheered !== key) {
      cheered = key;
      const me = r.players.find((p) => p.id === you);
      const top = Math.max(...r.players.map((p) => p.score));
      if (me && !me.waiting && (final ? me.score > 0 && me.score === top : me.lastPoints > 0)) celebrate(root);
    }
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
  return () => { clearInterval(iv); offSetup?.(); offWake(); bannerLayer.remove(); document.body.classList.remove('has-admit'); game?.destroy(); net.close(); clearTimeout(helloTimer); };
}
