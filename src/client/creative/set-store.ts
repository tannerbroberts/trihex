import type { SavedSet } from '../../core/saved-set.ts';

type NewSet = Omit<SavedSet, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

/** Creative-studio sets, kept in this browser's localStorage. */
export class SetStore {
  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'>, private key = 'trihex.sets') {}

  private read(): SavedSet[] {
    try {
      const v = JSON.parse(this.storage.getItem(this.key) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  }
  private write(sets: SavedSet[]) { this.storage.setItem(this.key, JSON.stringify(sets)); }

  list(): SavedSet[] { return this.read().sort((a, b) => b.updatedAt - a.updatedAt); }
  get(id: string) { return this.read().find((s) => s.id === id); }

  upsert(input: NewSet): SavedSet {
    const sets = this.read();
    const now = Date.now();
    const existing = input.id ? sets.find((s) => s.id === input.id) : undefined;
    const set: SavedSet = { ...input, id: existing?.id ?? crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36), createdAt: existing?.createdAt ?? now, updatedAt: now };
    this.write(existing ? sets.map((s) => (s.id === set.id ? set : s)) : [...sets, set]);
    return set;
  }
  remove(id: string) { this.write(this.read().filter((s) => s.id !== id)); }

  importAll(incoming: SavedSet[]): number {
    const sets = this.read();
    const have = new Set(sets.map((s) => s.id));
    const added = incoming.filter((s) => !have.has(s.id));
    if (added.length) this.write([...sets, ...added]);
    return added.length;
  }
}
