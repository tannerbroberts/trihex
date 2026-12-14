import type { RoomSettings, FillPlacement } from './game.ts';
import type { Piece, MoveOpts } from './pieces.ts';

export type Phase = 'lobby' | 'playing' | 'results' | 'final';

export interface PlayerView {
  id: string; name: string; ready: boolean; score: number; connected: boolean;
  filled: number; finishedMs: number | null; lastPoints: number; isHost: boolean;
  /** admitted mid-game; sits out until the next round starts */
  waiting: boolean;
}
export interface RoomView {
  code: string; seats: number; settings: RoomSettings; phase: Phase;
  round: number; players: PlayerView[];
  roundStartedAt: number | null; cutoffAt: number | null; nextAt: number | null;
  holes: number;
  /** latecomers asking to join (public ids only) */
  pending: { id: string; name: string }[];
  /** server clock when sent, for client clock-offset */
  now: number;
}
export interface PuzzleView { n: number; fixed: number[]; tray: Piece[]; moves: MoveOpts; round: number }

export type ClientMsg =
  | { t: 'hello'; token: string; name: string }
  | { t: 'create'; settings: Partial<RoomSettings>; seats?: number }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  | { t: 'settings'; settings: Partial<RoomSettings> }
  | { t: 'seats'; seats: number }
  | { t: 'ready'; ready: boolean }
  | { t: 'fill'; fill: FillPlacement[] }
  | { t: 'kick'; id: string }
  | { t: 'toLobby' }
  | { t: 'admit'; id: string; accept: boolean }
  | { t: 'cancelJoin' };

export type ErrorCode = 'not_found' | 'full' | 'busy' | 'rate_limited' | 'host_busy';

export type ServerMsg =
  | { t: 'room'; room: RoomView | null; you: string }
  | { t: 'puzzle'; puzzle: PuzzleView; fill: FillPlacement[] }
  | { t: 'joinRequest'; state: 'asking' | 'declined'; code: string; host: string }
  | { t: 'error'; msg: string; code?: ErrorCode };
