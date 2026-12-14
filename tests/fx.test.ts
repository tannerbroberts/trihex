import { describe, it, expect, vi, afterEach } from 'vitest';
import { celebrate } from '../src/client/fx.ts';

const mm = (reduce: boolean) => vi.fn((q: string) => ({ matches: reduce && q.includes('reduce') }));

describe('celebrate', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('does nothing under prefers-reduced-motion', () => {
    vi.stubGlobal('matchMedia', mm(true));
    const root = { append: vi.fn() } as unknown as HTMLElement;
    celebrate(root);
    expect(root.append).not.toHaveBeenCalled();
    expect(globalThis.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });
});
