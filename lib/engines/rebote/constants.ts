// Logical canvas size. The canvas is scaled by CSS, never resized.
export const W = 800;
export const H = 600;

// Paddle
export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
export const PADDLE_SPEED = 400; // px/s
export const PADDLE_CATCH = 8; // px below the paddle that still bounce the ball

// Ball: drawn round, collides as a square.
export const BALL_SIZE = 16;
export const BASE_VX = 200; // px/s
export const BASE_VY = -300; // px/s
export const MAX_BOUNCE_ANGLE = Math.PI / 3; // rad from the vertical (60°)
export const MAX_STEP = 8; // px between collision checks: half a ball

// Blocks: 10×6 grid, centered in the canvas.
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_X = 80;
export const BLOCKS_Y = 80;
export const BLOCK_POINTS = 10; // × level

// Game flow
export const LIVES = 3;
export const LEVEL_SPEED_STEP = 1.1; // per level
export const MAX_SPEED_FACTOR = 2; // reached at level 9
export const EXPLOSION_MS = 150;
export const MAX_DT = 0.05; // s

export const speedFactor = (level: number) =>
  Math.min(MAX_SPEED_FACTOR, LEVEL_SPEED_STEP ** (level - 1));

export type BlockColor =
  | "orange"
  | "yellow"
  | "cyan"
  | "magenta"
  | "violet"
  | "green"
  | "blue";

// Platform neon tokens (app/arcade-theme.css), plus orange, violet and blue,
// with the same values as in CAÍDA.
export const PALETTE = {
  background: "#000",
  paddle: "#f5ff00",
  ball: "#e6e9ff",
  label: "#8a8fb5",
  highlight: "rgba(255, 255, 255, 0.12)",
  blocks: {
    orange: "#ff8a00",
    yellow: "#f5ff00",
    cyan: "#00f5ff",
    magenta: "#ff006e",
    violet: "#a64dff",
    green: "#00ff88",
    blue: "#2e7bff",
  } satisfies Record<BlockColor, string>,
} as const;

export const GLOW = 10; // shadowBlur for the paddle, the ball and explosions
