import { describe, it, expect } from 'vitest';
import { PRESETS, presetOf, type PresetKey } from '../src/client/presets.ts';
import { sanitizeSettings, makeRound } from '../src/core/game.ts';
import { mulberry32 } from '../src/core/rng.ts';

const KEYS = Object.keys(PRESETS) as PresetKey[];

describe('presets', () => {
  it('presets are already sanitized', () => {
    for (const k of KEYS) {
      expect(sanitizeSettings({ ...PRESETS[k].settings, rounds: 3 })).toEqual({ ...PRESETS[k].settings, rounds: 3 });
    }
  });

  it('every preset deals a playable round', () => {
    for (const k of KEYS) {
      for (let seed = 1; seed <= 20; seed++) {
        const round = makeRound({ ...PRESETS[k].settings, rounds: 3 }, mulberry32(seed));
        expect(round.fixed.some((v) => v < 0)).toBe(true);
        expect(round.tray.length).toBeGreaterThan(0);
      }
    }
  });

  it('presetOf round-trips', () => {
    expect(presetOf({ ...PRESETS.easy.settings, rounds: 5 })).toBe('easy');
    expect(presetOf({ ...PRESETS.easy.settings, rounds: 5, missing: 9 })).toBeNull();
  });
});
