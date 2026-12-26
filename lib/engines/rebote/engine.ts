import type { CreateEngine } from "../types";
import {
  BALL_SIZE,
  BLOCK_H,
  BLOCK_POINTS,
  BLOCK_W,
  GLOW,
  H,
  LIVES,
  MAX_DT,
  PADDLE_H,
  PADDLE_W,
  PADDLE_Y,
  PALETTE,
  W,
  speedFactor,
} from "./constants";
import { Ball, Block, Explosion, Paddle } from "./entities";
import { patternFor } from "./levels";

// "ended" = stopped by end(): no more updates and no onGameOver.
type State = "playing" | "gameover" | "ended";

const SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

const SERVE_LABEL = "ESPACIO PARA SACAR";
const SERVE_LABEL_Y = 400; // between the blocks and the paddle

const FRAGMENT_W = 10;
const FRAGMENT_H = 6;

// The engine ignores the keyboard while the user is typing or on a button.
function isUiTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON";
}

export const createReboteEngine: CreateEngine = (canvas, callbacks) => {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D context not available");
  const ctx: CanvasRenderingContext2D = ctxOrNull;
  canvas.width = W;
  canvas.height = H;

  // ── State (all inside this closure) ───────────────────────────────────────
  const paddle = new Paddle();
  const ball = new Ball();
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let serving = true; // the ball rests on the paddle until Space
  let score = 0;
  let lives = LIVES;
  let level = 1;
  let state: State = "playing";

  let paused = false;
  let destroyed = false;
  let gameOverSent = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;

  const held = { left: false, right: false };

  let lastStats = { score: -1, lives: -1, level: -1 };

  // ── Stats ─────────────────────────────────────────────────────────────────
  function emitStats() {
    if (
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    ) {
      return;
    }
    lastStats = { score, lives, level };
    callbacks.onStats({ score, lives, level });
  }

  // ── Game flow ─────────────────────────────────────────────────────────────
  function prepareServe() {
    serving = true;
    ball.attachTo(paddle);
  }

  function loadLevel(n: number) {
    level = n;
    blocks = patternFor(n).map((spec) => new Block(spec));
    explosions = [];
    prepareServe();
  }

  function serve() {
    if (!serving) return;
    serving = false;
    ball.launch(speedFactor(level));
  }

  // Breaks one block at most, the first one that overlaps the ball.
  function hitBlock() {
    const index = blocks.findIndex((block) => ball.overlaps(block));
    if (index === -1) return;
    const [block] = blocks.splice(index, 1);
    explosions.push(new Explosion(block));
    score += BLOCK_POINTS * level;
    ball.bounceOnBlock();
    if (blocks.length === 0) loadLevel(level + 1);
  }

  function loseLife() {
    lives--;
    if (lives <= 0) state = "gameover";
    else prepareServe();
  }

  function moveBall(dt: number) {
    const steps = ball.stepsFor(dt);
    for (let i = 0; i < steps; i++) {
      ball.step(dt / steps);
      ball.bounceOnPaddle(paddle);
      hitBlock();
      if (serving) return; // level cleared: the ball is back on the paddle
      if (ball.lost) {
        loseLife();
        return;
      }
    }
  }

  function update(dt: number) {
    if (state !== "playing") return;
    // Before the ball, so the explosions of this frame start whole.
    explosions.forEach((e) => e.update(dt));
    explosions = explosions.filter((e) => !e.done);

    paddle.update(dt, held);
    if (serving) ball.attachTo(paddle);
    else moveBall(dt);
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function clearInput() {
    held.left = false;
    held.right = false;
  }

  function onKeyDown(e: KeyboardEvent) {
    if (state !== "playing" || isUiTarget(e.target)) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }

    if (SCROLL_KEYS.has(e.code)) e.preventDefault(); // also on ignored repeats
    if (paused) return;
    if (e.code === "ArrowLeft") held.left = true;
    else if (e.code === "ArrowRight") held.right = true;
    else if (e.code === "Space" && !e.repeat) serve();
  }

  // No UI filter: a key released on a button or an input must not stay held.
  function onKeyUp(e: KeyboardEvent) {
    if (e.code === "ArrowLeft") held.left = false;
    else if (e.code === "ArrowRight") held.right = false;
  }

  function onVisibilityChange() {
    if (!document.hidden || paused || state !== "playing") return;
    // Pause right away, then let the UI sync its PAUSA button. No auto-resume.
    pause();
    callbacks.onPauseToggle();
  }

  // ── Draw (no HUD and no GAME OVER: the platform shows them) ───────────────
  // No glow on blocks: up to 60 per frame.
  function drawBlock(block: Block) {
    ctx.fillStyle = PALETTE.blocks[block.color];
    ctx.fillRect(block.x + 1, block.y + 1, BLOCK_W - 2, BLOCK_H - 2);
    ctx.fillStyle = PALETTE.highlight;
    ctx.fillRect(block.x + 1, block.y + 1, BLOCK_W - 2, 4);
  }

  function setGlow(color: string) {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW;
  }

  function drawExplosion(explosion: Explosion) {
    const { life } = explosion;
    const w = FRAGMENT_W * life;
    const h = FRAGMENT_H * life;
    ctx.save();
    ctx.globalAlpha = life;
    setGlow(PALETTE.blocks[explosion.color]);
    for (const f of explosion.fragments) {
      ctx.fillRect(f.x - w / 2, f.y - h / 2, w, h);
    }
    ctx.restore();
  }

  function drawPaddle() {
    ctx.save();
    setGlow(PALETTE.paddle);
    ctx.beginPath();
    ctx.roundRect(paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H, PADDLE_H / 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBall() {
    const r = BALL_SIZE / 2;
    ctx.save();
    setGlow(PALETTE.ball);
    ctx.beginPath();
    ctx.arc(ball.x + r, ball.y + r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawServeLabel() {
    ctx.fillStyle = PALETTE.label;
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(SERVE_LABEL, W / 2, SERVE_LABEL_Y);
  }

  function draw() {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);

    blocks.forEach(drawBlock);
    explosions.forEach(drawExplosion);
    if (serving) drawServeLabel();
    drawPaddle();
    drawBall();
  }

  // ── Loop ──────────────────────────────────────────────────────────────────
  function startLoop() {
    if (rafId === null && !destroyed) rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    lastTime = null;
  }

  function loop(ts: number) {
    rafId = null;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;

    update(dt);
    draw();
    emitStats(); // before onGameOver: the platform saves the last onStats score

    if (state === "gameover") {
      lastTime = null;
      if (!gameOverSent) {
        gameOverSent = true;
        callbacks.onGameOver(score);
      }
      return; // loop stops: the platform opens its modal
    }

    if (state === "playing" && !paused) startLoop();
  }

  // ── Public API ────────────────────────────────────────────────────────────
  function pause() {
    if (paused || destroyed || state !== "playing") return;
    paused = true;
    stopLoop();
    clearInput();
  }

  function resume() {
    if (!paused || destroyed) return;
    paused = false;
    clearInput();
    if (state === "playing") startLoop();
  }

  function end() {
    if (state !== "playing") return;
    state = "ended";
    stopLoop();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stopLoop();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibilityChange);

  loadLevel(1);
  emitStats();
  draw();
  startLoop();

  return { pause, resume, end, destroy };
};
