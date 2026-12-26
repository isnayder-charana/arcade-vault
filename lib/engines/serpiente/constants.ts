// Logical canvas size. The canvas is scaled by CSS, never resized.
export const W = 800;
export const H = 600;

// Board: fills the canvas.
export const COLS = 20;
export const ROWS = 15;
export const CELL = 40; // px

// Snake
export const START_LENGTH = 3; // cells
export const START_HEAD = { col: 9, row: 7 } as const; // body to the left
export const MAX_QUEUED_TURNS = 2;

// Speed
export const BASE_SPEED = 6; // cells/s at level 1
export const SPEED_STEP = 0.5; // cells/s per level
export const MAX_SPEED = 16; // cells/s, reached at level 21
export const MAX_DT = 0.05; // s

// Fruits. Only normal fruits count for the level and for the next bonus.
export const FRUITS_PER_LEVEL = 5;
export const FRUIT_POINTS = 10; // × level
export const BONUS_POINTS = 50; // × level when the bonus appears
export const BONUS_EVERY = 5; // normal fruits
export const BONUS_TTL = 5; // s of game time

export const levelFor = (fruitsEaten: number) =>
  Math.floor(fruitsEaten / FRUITS_PER_LEVEL) + 1;

export const speedFor = (level: number) =>
  Math.min(MAX_SPEED, BASE_SPEED + SPEED_STEP * (level - 1));

// Decorative: every kind is worth the same.
export const FRUITS = [
  "apple",
  "cherry",
  "banana",
  "grape",
  "orange",
  "blueberry",
] as const;

export type FruitKind = (typeof FRUITS)[number];

// Platform neon tokens (app/arcade-theme.css), plus orange, violet and blue,
// with the same values as in CAÍDA and REBOTE. No fruit is green.
export const PALETTE = {
  background: "#000",
  label: "#8a8fb5",
  snake: "#00ff88",
  border: "#2e7bff",
  bonus: "#f5ff00",
  bonusRing: "#00f5ff",
  fruits: {
    apple: "#ff006e",
    cherry: "#ff006e",
    banana: "#f5ff00",
    grape: "#a64dff",
    orange: "#ff8a00",
    blueberry: "#2e7bff",
  } satisfies Record<FruitKind, string>,
} as const;

export const GLOW = 10; // shadowBlur
