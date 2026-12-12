import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export interface SavedSet {
  id: string; name: string; n: number; createdAt: number; updatedAt: number;
  pieces: { id: number; cells: { x: number; y: number }[] }[];
  moves: { rotate: boolean; flip: boolean };
  solutions: { key: string; assign: number[] }[];
  exhausted: boolean;
}

export class Store {
  private file: string;
  private sets: SavedSet[] = [];
  private queue: Promise<void> = Promise.resolve();
  constructor(dir: string) { this.file = path.join(dir, 'sets.json'); }

  async load() {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    try { this.sets = JSON.parse(await fs.readFile(this.file, 'utf8')).sets ?? []; }
    catch (e: any) { if (e.code !== 'ENOENT') throw e; this.sets = []; }
  }
  list() { return this.sets.map(({ solutions, ...s }) => ({ ...s, solutionCount: solutions.length })); }
  get(id: string) { return this.sets.find((s) => s.id === id); }

  upsert(input: Partial<SavedSet> & Pick<SavedSet, 'name' | 'n' | 'pieces'>): SavedSet {
    const now = Date.now();
    const existing = input.id ? this.get(input.id) : undefined;
    const set: SavedSet = {
      id: existing?.id ?? randomUUID(), createdAt: existing?.createdAt ?? now, updatedAt: now,
      name: String(input.name).slice(0, 80), n: input.n, pieces: input.pieces,
      moves: input.moves ?? { rotate: true, flip: true },
      solutions: input.solutions ?? existing?.solutions ?? [], exhausted: !!input.exhausted,
    };
    this.sets = existing ? this.sets.map((s) => (s.id === set.id ? set : s)) : [...this.sets, set];
    this.persist();
    return set;
  }
  remove(id: string) { this.sets = this.sets.filter((s) => s.id !== id); this.persist(); }

  /** atomic: write temp then rename; serialized so writes never interleave */
  private persist() {
    const data = JSON.stringify({ version: 1, sets: this.sets });
    this.queue = this.queue.then(async () => {
      const tmp = `${this.file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, data);
      await fs.rename(tmp, this.file);
    }).catch((e) => console.error('save failed', e));
  }
  flush() { return this.queue; }
}
