import {
  BALL_SIZE,
  BASE_VX,
  BASE_VY,
  BLOCKS_X,
  BLOCKS_Y,
  BLOCK_H,
  BLOCK_W,
  type BlockColor,
  EXPLOSION_MS,
  H,
  MAX_BOUNCE_ANGLE,
  MAX_STEP,
  PADDLE_CATCH,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W,
  PADDLE_Y,
  W,
} from "./constants";
import type { BlockSpec } from "./levels";

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

const rand = (min: number, max: number) => min + Math.random() * (max - min);

// ── Paddle ─────────────────────────────────────────────────────────────────

export interface PaddleInput {
  left: boolean;
  right: boolean;
}

export class Paddle {
  x = (W - PADDLE_W) / 2;

  get centerX(): number {
    return this.x + PADDLE_W / 2;
  }

  update(dt: number, input: PaddleInput) {
    const dir = Number(input.right) - Number(input.left);
    this.x = clamp(this.x + dir * PADDLE_SPEED * dt, 0, W - PADDLE_W);
  }
}

// ── Block ──────────────────────────────────────────────────────────────────

export class Block {
  readonly x: number;
  readonly y: number;
  readonly color: BlockColor;

  constructor({ col, row, color }: BlockSpec) {
    this.x = BLOCKS_X + col * BLOCK_W;
    this.y = BLOCKS_Y + row * BLOCK_H;
    this.color = color;
  }
}

// ── Ball ───────────────────────────────────────────────────────────────────

// (x, y) is the top-left corner of the collision square.
export class Ball {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  private prevX = 0;
  private prevY = 0;

  // Rests the ball on the center of the paddle.
  attachTo(paddle: Paddle) {
    this.x = paddle.centerX - BALL_SIZE / 2;
    this.y = PADDLE_Y - BALL_SIZE;
    this.vx = 0;
    this.vy = 0;
  }

  launch(factor: number) {
    this.vx = BASE_VX * factor;
    this.vy = BASE_VY * factor;
  }

  // How many steps dt needs so that no step moves more than MAX_STEP px.
  stepsFor(dt: number): number {
    return Math.ceil((Math.hypot(this.vx, this.vy) * dt) / MAX_STEP);
  }

  // Moves one step and bounces off the side walls and the ceiling.
  step(dt: number) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x <= 0) {
      this.x = 0;
      this.vx = Math.abs(this.vx);
    } else if (this.x + BALL_SIZE >= W) {
      this.x = W - BALL_SIZE;
      this.vx = -Math.abs(this.vx);
    }
    if (this.y <= 0) {
      this.y = 0;
      this.vy = Math.abs(this.vy);
    }
  }

  // The exit angle depends linearly on where the ball hits the paddle:
  // vertical at the center, MAX_BOUNCE_ANGLE at the ends. Keeps the speed.
  bounceOnPaddle(paddle: Paddle) {
    const bottom = this.y + BALL_SIZE;
    if (
      this.vy <= 0 ||
      this.x + BALL_SIZE <= paddle.x ||
      this.x >= paddle.x + PADDLE_W ||
      bottom < PADDLE_Y ||
      bottom > PADDLE_Y + PADDLE_H + PADDLE_CATCH
    ) {
      return;
    }

    const offset = this.x + BALL_SIZE / 2 - paddle.centerX;
    const angle = clamp(offset / (PADDLE_W / 2), -1, 1) * MAX_BOUNCE_ANGLE;
    const speed = Math.hypot(this.vx, this.vy);
    this.y = PADDLE_Y - BALL_SIZE;
    this.vx = Math.sin(angle) * speed;
    this.vy = -Math.cos(angle) * speed;
  }

  overlaps(block: Block): boolean {
    return (
      this.x < block.x + BLOCK_W &&
      this.x + BALL_SIZE > block.x &&
      this.y < block.y + BLOCK_H &&
      this.y + BALL_SIZE > block.y
    );
  }

  // Always vertical, also on side hits. Goes back to the previous step.
  bounceOnBlock() {
    this.x = this.prevX;
    this.y = this.prevY;
    this.vy = -this.vy;
  }

  get lost(): boolean {
    return this.y > H;
  }
}

// ── Explosion ──────────────────────────────────────────────────────────────

const FRAGMENT_COLS = 4;
const FRAGMENT_ROWS = 2;

interface Fragment {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

// Fragments of a broken block. Visual only: they never touch the ball.
export class Explosion {
  readonly color: BlockColor;
  readonly fragments: Fragment[] = [];
  private elapsed = 0; // ms

  constructor(block: Block) {
    this.color = block.color;
    const cx = block.x + BLOCK_W / 2;
    const cy = block.y + BLOCK_H / 2;
    for (let row = 0; row < FRAGMENT_ROWS; row++) {
      for (let col = 0; col < FRAGMENT_COLS; col++) {
        const x = block.x + ((col + 0.5) * BLOCK_W) / FRAGMENT_COLS;
        const y = block.y + ((row + 0.5) * BLOCK_H) / FRAGMENT_ROWS;
        // Away from the center of the block, in px/s.
        this.fragments.push({
          x,
          y,
          vx: (x - cx) * rand(3, 7),
          vy: (y - cy) * rand(6, 14),
        });
      }
    }
  }

  update(dt: number) {
    this.elapsed += dt * 1000;
    for (const f of this.fragments) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
  }

  // 1 when the block breaks, 0 at the end.
  get life(): number {
    return Math.max(0, 1 - this.elapsed / EXPLOSION_MS);
  }

  get done(): boolean {
    return this.elapsed >= EXPLOSION_MS;
  }
}
