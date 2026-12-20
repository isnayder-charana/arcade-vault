import type { CreateEngine } from "../types";
import {
  FIRST_LEVEL_ASTEROIDS,
  H,
  MAX_DT,
  PALETTE,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  POWERUP_GUARANTEED_AFTER,
  RESPAWN_DELAY,
  SPAWN_SAFE_DIST,
  START_LIVES,
  W,
} from "./constants";
import {
  Asteroid,
  Bullet,
  Particle,
  PowerUp,
  Ship,
  dist,
  rand,
} from "./entities";

// "ended" = stopped by end(): no more updates and no onGameOver.
type State = "playing" | "dead" | "gameover" | "ended";

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

// The engine ignores the keyboard while the user is typing or on a button.
function isUiTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON";
}

export const createAsteroidesEngine: CreateEngine = (canvas, callbacks) => {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D context not available");
  const ctx: CanvasRenderingContext2D = ctxOrNull;
  canvas.width = W;
  canvas.height = H;

  // ── State (all inside this closure) ───────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let state: State = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;

  let paused = false;
  let destroyed = false;
  let gameOverSent = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;

  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};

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

  // ── Input ─────────────────────────────────────────────────────────────────
  function pressed(code: string): boolean {
    const val = !!justPressed[code];
    justPressed[code] = false;
    return val;
  }

  function clearInput() {
    for (const k of Object.keys(keys)) keys[k] = false;
    for (const k of Object.keys(justPressed)) justPressed[k] = false;
  }

  const isLive = () => state === "playing" || state === "dead";

  function onKeyDown(e: KeyboardEvent) {
    if (!isLive() || isUiTarget(e.target)) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }

    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault(); // no page scroll with arrows / space
    if (paused) return;
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  }

  function onKeyUp(e: KeyboardEvent) {
    if (GAME_KEYS.has(e.code)) keys[e.code] = false;
  }

  function onVisibilityChange() {
    if (!document.hidden || paused || !isLive()) return;
    // Pause right away, then let the UI sync its PAUSA button. No auto-resume.
    pause();
    callbacks.onPauseToggle();
  }

  // ── Game flow ─────────────────────────────────────────────────────────────
  function spawnAsteroids(count: number) {
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SPAWN_SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = START_LIVES;
    level = 1;
    state = "playing";
    spawnAsteroids(FIRST_LEVEL_ASTEROIDS);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      state = "gameover";
    } else {
      state = "dead";
      deadTimer = RESPAWN_DELAY;
    }
  }

  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  // ── Update ────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (state === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }
    if (state !== "playing") return;

    if (pressed("Space")) bullets.push(...ship.tryShoot());

    ship.update(dt, {
      left: !!keys.ArrowLeft,
      right: !!keys.ArrowRight,
      thrust: !!keys.ArrowUp,
    });
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    powerUps.forEach((p) => p.update(dt));
    updateParticles(dt);

    bullets = bullets.filter((b) => !b.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    // Bullet vs asteroid
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= POWERUP_GUARANTEED_AFTER;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Ship vs asteroid
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Level cleared
    if (state === "playing" && asteroids.length === 0) nextLevel();
  }

  // ── Draw (no HUD and no GAME OVER: the platform shows them) ───────────────
  function draw(now: number) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx));
    asteroids.forEach((a) => a.draw(ctx));
    powerUps.forEach((p) => p.draw(ctx, now));
    bullets.forEach((b) => b.draw(ctx));
    ship.draw(ctx);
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
    draw(ts);
    emitStats();

    if (state === "gameover") {
      lastTime = null;
      if (!gameOverSent) {
        gameOverSent = true;
        callbacks.onGameOver(score);
      }
      return; // loop stops: the platform opens its modal
    }

    if (isLive() && !paused) startLoop();
  }

  // ── Public API ────────────────────────────────────────────────────────────
  function pause() {
    if (paused || destroyed || !isLive()) return;
    paused = true;
    stopLoop();
    clearInput();
  }

  function resume() {
    if (!paused || destroyed) return;
    paused = false;
    clearInput();
    if (isLive()) startLoop();
  }

  function end() {
    if (!isLive()) return;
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

  initGame();
  emitStats();
  draw(performance.now());
  startLoop();

  return { pause, resume, end, destroy };
};
