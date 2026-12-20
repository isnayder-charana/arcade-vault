// Logical canvas size. The canvas is scaled by CSS, never resized.
export const W = 800;
export const H = 600;

// Indexed by asteroid size: 1 small, 2 medium, 3 large.
export const RADII = [0, 16, 30, 50] as const;
export const SPEEDS = [0, 85, 55, 32] as const;
export const POINTS = [0, 100, 50, 20] as const;

export type AsteroidSize = 1 | 2 | 3;

// Power-ups
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_DURATION = 5; // s of triple shot
export const POWERUP_TTL = 12; // s before the power-up disappears
export const POWERUP_GUARANTEED_AFTER = 5; // kills without a drop
export const TRIPLE_SPREAD = 0.18; // rad

// Ship
export const SHIP_ROT = 3.5; // rad/s
export const SHIP_THRUST = 260; // px/s²
export const SHIP_DRAG = 0.987;
export const SHIP_RADIUS = 12;
export const SHIP_NOSE = 21;
export const SHIP_INVINCIBLE = 3; // s after (re)spawn
export const SHOOT_COOLDOWN = 0.2; // s

// Bullets
export const BULLET_SPEED = 520; // px/s
export const BULLET_TTL = 1.1; // s

// Game flow
export const MAX_DT = 0.05; // s
export const START_LIVES = 3;
export const FIRST_LEVEL_ASTEROIDS = 4; // later levels: 3 + level
export const SPAWN_SAFE_DIST = 130;
export const RESPAWN_DELAY = 2; // s

// Platform neon tokens (app/arcade-theme.css).
export const PALETTE = {
  background: "#000",
  ship: "#00f5ff",
  flame: "#f5ff00",
  asteroid: "#ff006e",
  bullet: "#f5ff00",
  powerUp: "#00ff88",
  particles: ["#ff006e", "#f5ff00"],
} as const;

export const GLOW = 10; // shadowBlur for neon strokes
