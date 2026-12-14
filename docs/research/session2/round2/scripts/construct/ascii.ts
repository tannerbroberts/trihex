// ASCII render of labelled triangle cells: one char per cell, row = lattice strip, column = (2x+y)/3.
export function ascii(groups: number[][][], labels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'): string {
  const cells: { r: number; c: number; ch: string }[] = [];
  groups.forEach((g, i) => g.forEach(([x, y]) => cells.push({ r: Math.floor(y / 3), c: (2 * x + y) / 3, ch: labels[i % labels.length] })));
  const rs = cells.map((t) => t.r), cs = cells.map((t) => t.c);
  const r0 = Math.min(...rs), r1 = Math.max(...rs), c0 = Math.min(...cs), c1 = Math.max(...cs);
  const out: string[] = [];
  for (let r = r1; r >= r0; r--) { const row = Array(c1 - c0 + 1).fill('.'); for (const t of cells) if (t.r === r) row[t.c - c0] = t.ch; out.push(row.join('')); }
  return out.join('\n');
}
