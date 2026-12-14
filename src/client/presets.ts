import type { RoomSettings } from '../core/game.ts';

export type PresetKey = 'easy' | 'medium' | 'tricky';

export const ROUND_CHOICES = [1, 3, 5] as const;
export const DEFAULT_ROUNDS = 3;

type PresetSettings = Omit<RoomSettings, 'rounds'>;

export const PRESETS: Record<PresetKey, { label: string; blurb: string; settings: PresetSettings }> = {
  easy: {
    label: 'Easy',
    blurb: 'Quick and friendly. Great for kids.',
    settings: { n: 2, min: 3, max: 5, missing: 3, connected: true, rotate: true, flip: true },
  },
  medium: {
    label: 'Medium',
    blurb: 'A good puzzle for everyone.',
    settings: { n: 3, min: 4, max: 6, missing: 4, connected: true, rotate: true, flip: true },
  },
  tricky: {
    label: 'Tricky',
    blurb: 'For puzzle lovers.',
    settings: { n: 4, min: 4, max: 7, missing: 7, connected: false, rotate: true, flip: true },
  },
};

const KEYS = Object.keys(PRESETS) as PresetKey[];

/** The preset whose values match `s` (ignoring rounds), or null if customized. */
export function presetOf(s: RoomSettings): PresetKey | null {
  const { rounds: _rounds, ...rest } = s;
  return KEYS.find((k) => {
    const p = PRESETS[k].settings;
    return (Object.keys(p) as (keyof PresetSettings)[]).every((f) => p[f] === rest[f]);
  }) ?? null;
}
