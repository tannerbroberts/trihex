import { describe, expect, it, vi, afterEach } from 'vitest';
import { SetStore } from '../src/client/creative/set-store.ts';
import type { SavedSet } from '../src/core/saved-set.ts';

const fake = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const body = (name: string) => ({ name, n: 3, pieces: [{ id: 0, cells: [{ x: 0, y: 0 }] }], moves: { rotate: true, flip: true }, solutions: [], exhausted: false });
const full = (id: string, updatedAt = 1): SavedSet => ({ ...body(id), id, createdAt: 1, updatedAt });

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('SetStore', () => {
  it('upsert assigns id and timestamps; second upsert updates in place', () => {
    vi.useFakeTimers(); vi.setSystemTime(1000);
    const s = new SetStore(fake());
    const a = s.upsert(body('a'));
    expect(a.id).toBeTruthy(); expect(a.createdAt).toBe(1000); expect(a.updatedAt).toBe(1000);
    vi.setSystemTime(2000);
    const b = s.upsert({ ...body('renamed'), id: a.id });
    expect(b.id).toBe(a.id); expect(b.createdAt).toBe(1000); expect(b.updatedAt).toBe(2000);
    expect(s.list()).toHaveLength(1); expect(s.get(a.id)!.name).toBe('renamed');
  });
  it('list orders newest first', () => {
    vi.useFakeTimers();
    const s = new SetStore(fake());
    vi.setSystemTime(1000); const a = s.upsert(body('old'));
    vi.setSystemTime(2000); const b = s.upsert(body('new'));
    expect(s.list().map((x) => x.id)).toEqual([b.id, a.id]);
  });
  it('remove deletes', () => {
    const s = new SetStore(fake());
    const a = s.upsert(body('a'));
    s.remove(a.id);
    expect(s.list()).toEqual([]); expect(s.get(a.id)).toBeUndefined();
  });
  it('importAll skips existing ids and returns count', () => {
    const s = new SetStore(fake());
    expect(s.importAll([full('x'), full('y')])).toBe(2);
    expect(s.importAll([full('y'), full('z')])).toBe(1);
    expect(s.list().map((x) => x.id).sort()).toEqual(['x', 'y', 'z']);
  });
  it('corrupt storage reads as empty', () => {
    const st = fake(); st.setItem('trihex.sets', '{oops');
    expect(new SetStore(st).list()).toEqual([]);
  });
  it('upsert still assigns an id when crypto.randomUUID is unavailable (insecure context)', () => {
    vi.stubGlobal('crypto', {});
    const s = new SetStore(fake());
    const a = s.upsert(body('a')), b = s.upsert(body('b'));
    expect(a.id).toMatch(/\w+/); expect(a.id).not.toBe(b.id);
    expect(s.list()).toHaveLength(2);
  });
});
