import type { MoveOpts, Piece } from '../../core/pieces.ts';

export type WEvent =
  | { t: 'place'; piece: number; cells: number[] }
  | { t: 'remove'; piece: number; cells: number[] }
  | { t: 'dead'; reason: string; cells: number[] }
  | { t: 'solution'; key: string; assign: number[] };

export interface WStats { steps: number; nodes: number; dead: number; raw: number; unique: number }

export type ToWorker =
  | { t: 'init'; n: number; pieces: Piece[]; moves: MoveOpts; symmetryBreak: boolean; knownKeys: string[] }
  | { t: 'pull'; n: number }
  | { t: 'run' }
  | { t: 'pause' };

export type FromWorker =
  | { t: 'events'; events: WEvent[]; stats: WStats; done: boolean }
  | { t: 'snap'; occ: number[]; stats: WStats; fresh: { key: string; assign: number[] }[]; dups: Record<string, number>; lastDead: string | null; done: boolean };
