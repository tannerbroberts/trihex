export interface SavedSet {
  id: string; name: string; n: number; createdAt: number; updatedAt: number;
  pieces: { id: number; cells: { x: number; y: number }[] }[];
  moves: { rotate: boolean; flip: boolean };
  solutions: { key: string; assign: number[] }[];
  exhausted: boolean;
}
