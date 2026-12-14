import { describe, it, expect, vi, afterEach } from 'vitest';
import type { WebSocket } from 'ws';
import { Rooms, HOST_GRACE_MS, ROOM_TTL_MS } from '../server/rooms.ts';
import type { ServerMsg, RoomView } from '../src/core/protocol.ts';

class Sock {
  readyState = 1;
  msgs: ServerMsg[] = [];
  send(s: string) { this.msgs.push(JSON.parse(s)); }
  last<T extends ServerMsg['t']>(t: T) { return [...this.msgs].reverse().find((m) => m.t === t) as Extract<ServerMsg, { t: T }> | undefined; }
  get room(): RoomView | null { return this.last('room')?.room ?? null; }
}

const TOK = { a: 'aaaaaaaa-host', b: 'bbbbbbbb-guest', c: 'cccccccc-other', d: 'dddddddd-other2' };

function setup() {
  const rooms = new Rooms();
  const s: Record<string, Sock> = {};
  const conn = (k: keyof typeof TOK) => { s[k] = new Sock(); rooms.connect(TOK[k], s[k] as unknown as WebSocket); return s[k]; };
  const drop = (k: keyof typeof TOK) => rooms.disconnect(TOK[k], s[k] as unknown as WebSocket);
  return { rooms, s, conn, drop };
}

/** Host `a` creates a room, `b` joins. */
function twoPlayers() {
  const t = setup();
  t.conn('a'); t.conn('b');
  t.rooms.handle(TOK.a, { t: 'create', settings: { n: 2, min: 3, max: 4, missing: 2 }, seats: 4 });
  const code = t.s.a.room!.code;
  t.rooms.handle(TOK.b, { t: 'join', code });
  return { ...t, code };
}

afterEach(() => vi.useRealTimers());

describe('Rooms', () => {
  it('never reveals any player token in room broadcasts', () => {
    const { s } = twoPlayers();
    const wire = JSON.stringify(s.b.msgs) + JSON.stringify(s.a.msgs);
    expect(wire).not.toContain(TOK.a);
    expect(wire).not.toContain(TOK.b);
    // each player still learns which row is theirs
    const youB = s.b.last('room')!.you;
    expect(s.b.room!.players.find((p) => p.id === youB)?.name).toBeDefined();
    expect(s.b.room!.players.find((p) => p.id === youB)?.isHost).toBe(false);
  });

  it('host kicks by public id', () => {
    const { rooms, s } = twoPlayers();
    const bId = s.a.room!.players.find((p) => !p.isHost)!.id;
    rooms.handle(TOK.a, { t: 'kick', id: bId });
    expect(s.a.room!.players.length).toBe(1);
    expect(s.b.room).toBeNull();
  });

  it('a host cannot kick a player out of another room', () => {
    const { rooms, s, conn } = twoPlayers();
    conn('c');
    rooms.handle(TOK.c, { t: 'create', settings: {}, seats: 4 });
    const bId = s.a.room!.players.find((p) => !p.isHost)!.id;
    rooms.handle(TOK.c, { t: 'kick', id: bId });
    rooms.handle(TOK.c, { t: 'kick', id: TOK.b });
    expect(s.a.room!.players.length).toBe(2);
    expect(s.b.room).not.toBeNull();
  });

  it('reconnect mid-round keeps the seat and placements', () => {
    const { rooms, s, conn, drop } = twoPlayers();
    rooms.handle(TOK.a, { t: 'ready', ready: true });
    rooms.handle(TOK.b, { t: 'ready', ready: true });
    const pz = s.b.last('puzzle')!.puzzle;
    expect(s.b.room!.phase).toBe('playing');
    // place one tray piece somewhere valid: use the server's own solution
    const round = (rooms.rooms.values().next().value as any).current;
    const one = [{ piece: pz.tray[0].id, cells: round.solution[pz.tray[0].id] }];
    rooms.handle(TOK.b, { t: 'fill', fill: one });
    drop('b');
    expect(s.a.room!.players.find((p) => !p.isHost)!.connected).toBe(false);
    const again = conn('b');
    expect(again.room!.players.length).toBe(2);
    expect(again.last('puzzle')!.fill).toEqual(one);
  });

  it('host role moves to a connected player after the grace period', () => {
    vi.useFakeTimers();
    const { s, drop } = twoPlayers();
    drop('a');
    vi.advanceTimersByTime(HOST_GRACE_MS - 1);
    expect(s.b.room!.players.find((p) => p.isHost)!.connected).toBe(false);
    vi.advanceTimersByTime(2);
    const host = s.b.room!.players.find((p) => p.isHost)!;
    expect(host.id).toBe(s.b.last('room')!.you);
  });

  it('host who reconnects within the grace period stays host', () => {
    vi.useFakeTimers();
    const { s, drop, conn } = twoPlayers();
    drop('a');
    vi.advanceTimersByTime(HOST_GRACE_MS / 2);
    const a2 = conn('a');
    vi.advanceTimersByTime(HOST_GRACE_MS);
    expect(a2.room!.players.find((p) => p.isHost)!.id).toBe(a2.last('room')!.you);
  });

  it('any player can remove an offline player', () => {
    const { rooms, s, conn, code, drop } = twoPlayers();
    conn('c');
    rooms.handle(TOK.c, { t: 'join', code });
    const cId = s.b.room!.players.find((p) => p.name && p.id !== s.b.last('room')!.you && !p.isHost)!.id;
    rooms.handle(TOK.b, { t: 'kick', id: cId }); // online: refused
    expect(s.b.room!.players.length).toBe(3);
    drop('c');
    rooms.handle(TOK.b, { t: 'kick', id: cId });
    expect(s.b.room!.players.length).toBe(2);
  });

  it('a room whose players are all offline is deleted after its TTL', () => {
    vi.useFakeTimers();
    const { rooms, drop, conn } = twoPlayers();
    drop('a'); drop('b');
    vi.advanceTimersByTime(ROOM_TTL_MS + HOST_GRACE_MS + 1);
    expect(rooms.rooms.size).toBe(0);
    expect(rooms.where.size).toBe(0);
    expect(conn('a').room).toBeNull();
  });

  it('a room with someone back online is not deleted', () => {
    vi.useFakeTimers();
    const { rooms, drop, conn } = twoPlayers();
    drop('a'); drop('b');
    vi.advanceTimersByTime(ROOM_TTL_MS / 2);
    conn('b');
    vi.advanceTimersByTime(ROOM_TTL_MS);
    expect(rooms.rooms.size).toBe(1);
  });
});

describe('limits and error codes', () => {
  const settings = { n: 2, min: 3, max: 4, missing: 2 };
  const lastErr = (s: Sock) => s.last('error');
  const sock = (rooms: Rooms, tok: string) => { const s = new Sock(); rooms.connect(tok, s as unknown as WebSocket); return s; };

  it('unknown code errors with not_found', () => {
    const { rooms, conn, s } = setup();
    conn('a');
    rooms.handle(TOK.a, { t: 'join', code: 'ZZZZ' });
    expect(lastErr(s.a)?.code).toBe('not_found');
  });

  it('room cap returns busy', () => {
    const rooms = new Rooms({ maxRooms: 1 });
    const a = sock(rooms, TOK.a), b = sock(rooms, TOK.b);
    rooms.handle(TOK.a, { t: 'create', settings, seats: 4 });
    rooms.handle(TOK.b, { t: 'create', settings, seats: 4 });
    expect(lastErr(b)?.code).toBe('busy');
    expect(lastErr(a)).toBeUndefined();
    expect(rooms.rooms.size).toBe(1);
  });

  it('create rate limit per ip', () => {
    const rooms = new Rooms({ createsPerMin: 2 });
    const t = ['t1111111', 't2222222', 't3333333', 't4444444'];
    const socks = t.map((k) => sock(rooms, k));
    rooms.handle(t[0], { t: 'create', settings, seats: 4 }, '1.1.1.1');
    rooms.handle(t[1], { t: 'create', settings, seats: 4 }, '1.1.1.1');
    rooms.handle(t[2], { t: 'create', settings, seats: 4 }, '1.1.1.1');
    expect(lastErr(socks[2])?.code).toBe('rate_limited');
    rooms.handle(t[3], { t: 'create', settings, seats: 4 }, '2.2.2.2');
    expect(lastErr(socks[3])).toBeUndefined();
    expect(socks[3].room).not.toBeNull();
  });

  it('one IP can seat a full table', () => {
    const rooms = new Rooms();
    const t = Array.from({ length: 12 }, (_, i) => `seat${String(i).padStart(4, '0')}`);
    const socks = t.map((k) => sock(rooms, k));
    rooms.handle(t[0], { t: 'create', settings, seats: 12 }, '5.5.5.5');
    const code = socks[0].room!.code;
    for (const k of t.slice(1)) rooms.handle(k, { t: 'join', code }, '5.5.5.5');
    expect(socks[0].room!.players).toHaveLength(12);
    expect(socks.flatMap((s) => s.msgs).filter((m) => m.t === 'error')).toEqual([]);
  });
});

describe('reconnect', () => {
  it('replacing a socket terminates the old one and keeps the player connected', () => {
    const { rooms, conn, s } = setup();
    conn('a');
    rooms.handle(TOK.a, { t: 'create', settings: { n: 2, min: 3, max: 4, missing: 2 }, seats: 4 });
    const old = s.a as unknown as { terminate: () => void };
    let killed = 0; old.terminate = () => { killed++; };
    const oldSock = s.a;
    conn('a');
    expect(killed).toBe(1);
    rooms.disconnect(TOK.a, oldSock as unknown as WebSocket);
    expect(s.a.room!.players[0].connected).toBe(true);
  });
});
