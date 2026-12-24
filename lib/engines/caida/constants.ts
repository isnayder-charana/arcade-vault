// Logical canvas size. The canvas is scaled by CSS, never resized.
export const W = 800;
export const H = 600;

// Board: 300×600 px, centered in the canvas.
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30; // px
export const BOARD_X = 250;
export const BOARD_Y = 0;

export type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Cell = 0 | PieceType; // 0 = empty
export type Shape = readonly (readonly (0 | 1)[])[];

export const PIECE_TYPES: readonly PieceType[] = [1, 2, 3, 4, 5, 6, 7];

export const PIECES: Record<PieceType, Shape> = {
  // I
  1: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  // O
  2: [
    [1, 1],
    [1, 1],
  ],
  // T
  3: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  // S
  4: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  // Z
  5: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  // J
  6: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  // L
  7: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

// Next piece preview, centered in the space to the right of the board.
export const NEXT_X = 675;
export const NEXT_Y = 120;
export const NEXT_LABEL_Y = 48;

// Column offsets tried, in order, when a rotation does not fit.
export const KICKS = [0, -1, 1, -2, 2] as const;

// Scoring
export const LINE_SCORES = [0, 100, 300, 500, 800] as const; // × level
export const SOFT_DROP_POINTS = 1; // per row
export const HARD_DROP_POINTS = 2; // per row

// Game flow
export const LINES_PER_LEVEL = 10;
export const MAX_DT = 0.05; // s

// Time between automatic drops, in ms.
export const dropInterval = (level: number) =>
  Math.max(100, 1000 - (level - 1) * 90);

// Platform neon tokens (app/arcade-theme.css), plus orange, violet and blue,
// which exist only in this engine.
export const PALETTE = {
  background: "#000",
  grid: "rgba(0, 245, 255, 0.08)",
  frame: "#ff006e",
  label: "#8a8fb5",
  highlight: "rgba(255, 255, 255, 0.12)",
  pieces: {
    1: "#ff006e", // I - magenta
    2: "#00f5ff", // O - cyan
    3: "#f5ff00", // T - yellow
    4: "#ff8a00", // S - orange
    5: "#a64dff", // Z - violet
    6: "#00ff88", // J - green
    7: "#2e7bff", // L - blue
  } satisfies Record<PieceType, string>,
} as const;

export const GHOST_ALPHA = 0.2;
export const GLOW = 10; // shadowBlur for the current and next pieces
