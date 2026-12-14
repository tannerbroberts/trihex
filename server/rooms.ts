import type { WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';
import { makeBoard } from '../src/core/geometry.ts';
import { type Round, type RoomSettings, type FillPlacement, makeRound, sanitizeSettings, scoreRound, validFill, DEFAULT_SETTINGS } from '../src/core/game.ts';
import type { ClientMsg, ErrorCode, Phase, RoomView, ServerMsg } from '../src/core/protocol.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { RateLimiter } from './limits.ts';

const CUTOFF_MS = 60_000;
/** most join requests a host has to field at once */
const MAX_PENDING = 6;
const RESULTS_MS = 9_000;
/** how long an offline host keeps the crown before it passes to a connected player */
export const HOST_GRACE_MS = 20_000;
/** how long a room with every player offline survives */
export const ROOM_TTL_MS = 10 * 60_000;

interface Player {
  /** secret reconnect token — never sent to other players */
  id: string;
  /** public id shown to everyone */
  pid: string; name: string; ready: boolean; score: number; lastPoints: number;
  fill: FillPlacement[]; filled: number; finishedMs: number | null;
  sock: WebSocket | null;
  /** admitted mid-game; sits out until the next round */
  waiting: boolean;
}

interface Request { token: string; pid: string; name: string }

class Room {
  players: Player[] = [];
  pending: Request[] = [];
  phase: Phase = 'lobby';
  round = 0;
  current: Round | null = null;
  roundStartedAt: number | null = null;
  cutoffAt: number | null = null;
  nextAt: number | null = null;
  timer: NodeJS.Timeout | null = null;
  hostTimer: NodeJS.Timeout | null = null;
  gcTimer: NodeJS.Timeout | null = null;
  constructor(public code: string, public hostId: string, public settings: RoomSettings, public seats: number) {}

  view(): RoomView {
    return {
      code: this.code, seats: this.seats, settings: this.settings, phase: this.phase, round: this.round,
      now: Date.now(), roundStartedAt: this.roundStartedAt, cutoffAt: this.cutoffAt, nextAt: this.nextAt,
      holes: this.current ? this.current.fixed.filter((v) => v < 0).length : 0,
      pending: this.pending.map((q) => ({ id: q.pid, name: q.name })),
      players: this.players.map((p) => ({
        id: p.pid, name: p.name, ready: p.ready, score: p.score, connected: !!p.sock, filled: p.filled,
        finishedMs: p.finishedMs, lastPoints: p.lastPoints, isHost: p.id === this.hostId, waiting: p.waiting,
      })),
    };
  }
}

export interface Limits { maxRooms: number; createsPerMin: number; joinsPerMin: number }
const DEFAULT_LIMITS: Limits = { maxRooms: 500, createsPerMin: 10, joinsPerMin: 60 };

export class Rooms {
  rooms = new Map<string, Room>();
  /** token → room code */
  where = new Map<string, string>();
  names = new Map<string, string>();
  socks = new Map<string, WebSocket>();
  /** requester token → room code they're asking to join */
  asking = new Map<string, string>();
  private limits: Limits;
  private creates: RateLimiter;
  private joins: RateLimiter;

  constructor(limits: Partial<Limits> = {}) {
    this.limits = { ...DEFAULT_LIMITS, ...limits };
    this.creates = new RateLimiter(this.limits.createsPerMin, 60_000);
    this.joins = new RateLimiter(this.limits.joinsPerMin, 60_000);
  }

  private send(ws: WebSocket | null | undefined, m: ServerMsg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

  private broadcast(room: Room) {
    const view = room.view();
    for (const p of room.players) this.send(p.sock, { t: 'room', room: view, you: p.pid });
  }

  private puzzleFor(room: Room, p: Player) {
    if (!room.current || p.waiting) return;
    const { solution, ...pub } = room.current;
    this.send(p.sock, { t: 'puzzle', puzzle: { ...pub, round: room.round }, fill: p.fill });
  }

  private newCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let c = '';
    do c = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); while (this.rooms.has(c));
    return c;
  }

  connect(token: string, ws: WebSocket) {
    const old = this.socks.get(token);
    this.socks.set(token, ws);
    // the stale socket's close is ignored by disconnect() since socks no longer points at it
    if (old && old !== ws) old.terminate?.();
    const room = this.rooms.get(this.where.get(token) ?? '');
    const p = room?.players.find((x) => x.id === token);
    if (room && p) {
      p.sock = ws;
      if (room.gcTimer) { clearTimeout(room.gcTimer); room.gcTimer = null; }
      if (room.hostId === token && room.hostTimer) { clearTimeout(room.hostTimer); room.hostTimer = null; }
      this.broadcast(room);
      if (room.phase === 'playing') this.puzzleFor(room, p);
    } else {
      this.send(ws, { t: 'room', room: null, you: '' });
      const asked = this.rooms.get(this.asking.get(token) ?? '');
      if (asked) this.sendAsking(asked, token);
    }
  }

  private sendAsking(r: Room, token: string, state: 'asking' | 'declined' = 'asking') {
    const host = r.players.find((x) => x.id === r.hostId)?.name ?? '';
    this.send(this.socks.get(token), { t: 'joinRequest', state, code: r.code, host });
  }

  /** drop a token's request, wherever it is, and tell that room's players */
  private unask(token: string) {
    const r = this.rooms.get(this.asking.get(token) ?? '');
    this.asking.delete(token);
    if (!r) return;
    r.pending = r.pending.filter((q) => q.token !== token);
    this.broadcast(r);
  }

  disconnect(token: string, ws: WebSocket) {
    if (this.socks.get(token) !== ws) return;
    this.socks.delete(token);
    const room = this.rooms.get(this.where.get(token) ?? '');
    const p = room?.players.find((x) => x.id === token);
    if (!room || !p) return;
    p.sock = null;
    if (room.players.every((x) => !x.sock)) {
      if (room.gcTimer) clearTimeout(room.gcTimer);
      room.gcTimer = setTimeout(() => this.destroy(room), ROOM_TTL_MS);
    }
    if (room.hostId === token) {
      if (room.hostTimer) clearTimeout(room.hostTimer);
      room.hostTimer = setTimeout(() => this.passHost(room), HOST_GRACE_MS);
    }
    this.broadcast(room);
  }

  /** Give the crown to the first connected player if the host is still offline. */
  private passHost(r: Room) {
    r.hostTimer = null;
    if (this.rooms.get(r.code) !== r) return;
    const host = r.players.find((x) => x.id === r.hostId);
    if (host?.sock) return;
    const next = r.players.find((x) => x.sock);
    if (!next) return;
    r.hostId = next.id;
    this.broadcast(r);
  }

  private destroy(r: Room) {
    for (const t of [r.timer, r.hostTimer, r.gcTimer]) if (t) clearTimeout(t);
    for (const p of r.players) if (this.where.get(p.id) === r.code) this.where.delete(p.id);
    for (const q of r.pending) {
      if (this.asking.get(q.token) !== r.code) continue;
      this.asking.delete(q.token);
      this.send(this.socks.get(q.token), { t: 'error', msg: 'That table has ended', code: 'not_found' });
    }
    this.rooms.delete(r.code);
  }

  handle(token: string, m: ClientMsg, ip = 'local') {
    const ws = this.socks.get(token);
    const err = (msg: string, code?: ErrorCode) => this.send(ws, { t: 'error', msg, code });
    const room = this.rooms.get(this.where.get(token) ?? '');
    const me = room?.players.find((x) => x.id === token);
    const isHost = room?.hostId === token;

    switch (m.t) {
      case 'hello': {
        this.names.set(token, String(m.name || 'Player').slice(0, 20));
        const q = this.rooms.get(this.asking.get(token) ?? '')?.pending.find((x) => x.token === token);
        if (q) q.name = this.names.get(token)!;
        if (me) { me.name = this.names.get(token)!; this.broadcast(room!); }
        else if (q) this.broadcast(this.rooms.get(this.asking.get(token)!)!);
        return;
      }
      case 'create': {
        if (!this.creates.hit(ip)) return err('Too many tables started. Try again in a minute.', 'rate_limited');
        if (this.rooms.size >= this.limits.maxRooms && !(room && room.players.length === 1)) return err('All tables are busy right now. Try again soon.', 'busy');
        this.unask(token);
        if (room) this.leave(token);
        const code = this.newCode();
        const r = new Room(code, token, sanitizeSettings({ ...DEFAULT_SETTINGS, ...m.settings }), clampSeats(m.seats ?? 12));
        this.rooms.set(code, r);
        this.join(r, token);
        return;
      }
      case 'join': {
        if (!this.joins.hit(ip)) return err('Too many attempts. Try again in a minute.', 'rate_limited');
        const r = this.rooms.get(String(m.code).toUpperCase());
        if (!r) return err('Room not found', 'not_found');
        if (r.players.some((p) => p.id === token)) return this.connect(token, ws!);
        if (r.phase !== 'lobby') {
          if (this.asking.get(token) !== r.code) {
            if (r.pending.length >= MAX_PENDING) return err('The host has a few requests waiting', 'host_busy');
            this.unask(token); this.asking.set(token, r.code); r.pending.push({ token, pid: randomUUID().slice(0, 8), name: this.names.get(token) ?? 'Player' }); }
          this.sendAsking(r, token);
          this.broadcast(r);
          return;
        }
        if (r.players.length >= r.seats) return err('Room is full', 'full');
        this.unask(token);
        if (room && room !== r) this.leave(token);
        this.join(r, token);
        return;
      }
      case 'leave': {
        this.unask(token);
        return this.leave(token);
      }
      case 'cancelJoin': return this.unask(token);
      case 'kick': {
        // host kicks anyone in their room; anyone may remove an offline player
        const target = room?.players.find((p) => p.pid === m.id);
        if (!room || !target || target.id === token) return;
        if (!isHost && target.sock) return;
        this.leave(target.id);
        return;
      }
    }
    if (!room || !me) return err('Not in a room');

    switch (m.t) {
      case 'admit': {
        if (!isHost) return;
        const q = room.pending.find((x) => x.pid === m.id);
        if (!q) return;
        if (!m.accept) { this.sendAsking(room, q.token, 'declined'); this.unask(q.token); return; }
        if (room.players.length >= room.seats) return err('Table is full', 'full');
        this.unask(q.token);
        if (this.where.get(q.token) !== room.code) this.leave(q.token);
        this.join(room, q.token, true, q.pid);
        return;
      }
      case 'settings':
        if (!isHost || room.phase !== 'lobby') return;
        room.settings = sanitizeSettings({ ...room.settings, ...m.settings });
        room.players.forEach((p) => (p.ready = false));
        return this.broadcast(room);
      case 'seats':
        if (!isHost) return;
        room.seats = Math.max(room.players.length, clampSeats(m.seats));
        return this.broadcast(room);
      case 'ready':
        if (room.phase !== 'lobby') return;
        me.ready = !!m.ready;
        this.broadcast(room);
        if (room.players.length > 0 && room.players.every((p) => p.ready)) this.startRound(room);
        return;
      case 'fill': return this.fill(room, me, m.fill);
      case 'toLobby':
        if (!isHost) return;
        this.reset(room);
        return this.broadcast(room);
    }
  }

  private join(r: Room, token: string, waiting = false, pid = randomUUID().slice(0, 8)) {
    r.players.push({ id: token, pid, waiting, name: this.names.get(token) ?? 'Player', ready: false, score: 0, lastPoints: 0, fill: [], filled: 0, finishedMs: null, sock: this.socks.get(token) ?? null });
    this.where.set(token, r.code);
    this.broadcast(r);
  }

  private leave(token: string) {
    const r = this.rooms.get(this.where.get(token) ?? '');
    this.where.delete(token);
    if (!r) return;
    const p = r.players.find((x) => x.id === token);
    r.players = r.players.filter((x) => x.id !== token);
    if (p) this.send(p.sock, { t: 'room', room: null, you: '' });
    if (!r.players.length) return this.destroy(r);
    if (r.hostId === token) r.hostId = r.players[0].id;
    if (r.phase === 'playing') this.maybeEndRound(r);
    this.broadcast(r);
  }

  private reset(r: Room) {
    if (r.timer) clearTimeout(r.timer);
    r.phase = 'lobby'; r.round = 0; r.current = null; r.cutoffAt = r.nextAt = r.roundStartedAt = null;
    r.players.forEach((p) => { p.ready = false; p.score = 0; p.lastPoints = 0; p.fill = []; p.filled = 0; p.finishedMs = null; p.waiting = false; });
    while (r.pending.length && r.players.length < r.seats) {
      const q = r.pending.shift()!;
      this.asking.delete(q.token);
      if (this.where.get(q.token) !== r.code) this.leave(q.token);
      this.join(r, q.token, false, q.pid);
    }
  }

  private startRound(r: Room) {
    if (r.phase === 'lobby' && r.round === 0) r.players.forEach((p) => (p.score = 0));
    r.round++;
    r.current = makeRound(r.settings, mulberry32((Math.random() * 2 ** 32) >>> 0));
    r.phase = 'playing';
    r.roundStartedAt = Date.now();
    r.cutoffAt = r.nextAt = null;
    r.players.forEach((p) => { p.fill = []; p.filled = 0; p.finishedMs = null; p.lastPoints = 0; p.ready = false; p.waiting = false; });
    this.broadcast(r);
    r.players.forEach((p) => this.puzzleFor(r, p));
  }

  private fill(r: Room, p: Player, fill: FillPlacement[]) {
    if (r.phase !== 'playing' || !r.current || p.waiting || p.finishedMs !== null || !Array.isArray(fill)) return;
    const res = validFill(makeBoard(r.current.n), r.current, fill);
    if (!res.valid) { this.send(p.sock, { t: 'error', msg: `Invalid move (${res.reason})` }); this.puzzleFor(r, p); return; }
    p.fill = fill;
    p.filled = res.filled;
    if (res.complete) {
      p.finishedMs = Date.now() - r.roundStartedAt!;
      if (r.cutoffAt === null) {
        r.cutoffAt = Date.now() + CUTOFF_MS;
        r.timer = setTimeout(() => this.endRound(r), CUTOFF_MS);
      }
    }
    this.broadcast(r);
    this.maybeEndRound(r);
  }

  private maybeEndRound(r: Room) {
    if (r.phase === 'playing' && r.players.every((p) => p.waiting || p.finishedMs !== null)) this.endRound(r);
  }

  private endRound(r: Room) {
    if (r.phase !== 'playing') return;
    if (r.timer) clearTimeout(r.timer);
    const active = r.players.filter((p) => !p.waiting);
    const pts = scoreRound(active.length, active.map((p) => p.finishedMs));
    active.forEach((p, i) => { p.lastPoints = pts[i]; p.score += pts[i]; });
    r.cutoffAt = null;
    if (r.round >= r.settings.rounds) {
      r.phase = 'final';
      r.nextAt = null;
    } else {
      r.phase = 'results';
      r.nextAt = Date.now() + RESULTS_MS;
      r.timer = setTimeout(() => this.startRound(r), RESULTS_MS);
    }
    this.broadcast(r);
  }
}

const clampSeats = (n: unknown) => Math.max(1, Math.min(12, Math.round(Number(n)) || 4));
