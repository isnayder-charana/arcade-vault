import type { CreateEngine } from "../types";
import {
  BONUS_EVERY,
  CELL,
  FRUIT_POINTS,
  type FruitKind,
  GLOW,
  H,
  MAX_DT,
  PALETTE,
  W,
  levelFor,
  speedFor,
} from "./constants";
import {
  Bonus,
  type Cell,
  type Direction,
  Fruit,
  Snake,
  VECTORS,
  randomFreeCell,
  sameCell,
} from "./entities";

// "ended" = stopped by end(): no more updates and no onGameOver.
type State = "playing" | "gameover" | "ended";

const ARROWS: Partial<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};
const LETTERS: Partial<Record<string, Direction>> = {
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

const START_LABEL = "PULSA UNA DIRECCIÓN";
const START_LABEL_Y = 6 * CELL; // between two rows: no fruit is centered there

const BODY_W = 28;
const HEAD_SIZE = 32;
const BORDER_W = 3;
const RING_RADIUS = 17;

// The engine ignores the keyboard while the user is typing or on a button.
function isUiTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON";
}

// ── Fruit shapes ────────────────────────────────────────────────────────────
// Drawn around (0, 0), within one cell. The caller sets the color and the glow.
type Ctx = CanvasRenderingContext2D;

function fillCircle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function strokeLine(ctx: Ctx, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function fillPolygon(ctx: Ctx, points: readonly (readonly [number, number])[]) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

// From here on, the shape is carved with the background color.
function startCarving(ctx: Ctx) {
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.background;
  ctx.strokeStyle = PALETTE.background;
}

const FRUIT_SHAPES: Record<FruitKind, (ctx: Ctx) => void> = {
  apple(ctx) {
    fillCircle(ctx, 0, 3, 11);
    strokeLine(ctx, 0, -7, 0, -13);
    ctx.beginPath();
    ctx.ellipse(5, -12, 5, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    startCarving(ctx);
    fillCircle(ctx, 12, 2, 5); // bite
  },
  cherry(ctx) {
    fillCircle(ctx, -7, 6, 6.5);
    fillCircle(ctx, 7, 8, 6.5);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.quadraticCurveTo(-4, -9, 3, -13);
    ctx.quadraticCurveTo(7, -7, 7, 2);
    ctx.stroke();
  },
  banana(ctx) {
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.quadraticCurveTo(0, 28, 14, -7);
    ctx.quadraticCurveTo(0, 8, -14, -7);
    ctx.fill();
  },
  grape(ctx) {
    strokeLine(ctx, 0, -8, 0, -14);
    for (const x of [-8.5, 0, 8.5]) fillCircle(ctx, x, -5, 3.8);
    for (const x of [-4.25, 4.25]) fillCircle(ctx, x, 2.5, 3.8);
    fillCircle(ctx, 0, 10, 3.8);
  },
  orange(ctx) {
    fillCircle(ctx, 0, 0, 12);
    startCarving(ctx);
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3;
      const x = Math.cos(angle) * 9;
      const y = Math.sin(angle) * 9;
      strokeLine(ctx, -x, -y, x, y);
    }
  },
  blueberry(ctx) {
    fillCircle(ctx, 0, 3, 11);
    fillPolygon(ctx, [
      [-6, -5],
      [-8, -14],
      [-3, -10],
      [0, -15],
      [3, -10],
      [8, -14],
      [6, -5],
    ]);
    startCarving(ctx);
    strokeLine(ctx, -5, -5, 5, -5);
  },
};

function drawPineapple(ctx: Ctx) {
  fillPolygon(ctx, [
    [-3, -5],
    [-7, -11],
    [-2, -9],
    [0, -14],
    [2, -9],
    [7, -11],
    [3, -5],
  ]);
  ctx.beginPath();
  ctx.ellipse(0, 4, 7.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  startCarving(ctx);
  ctx.lineWidth = 1.5;
  for (const offset of [-10, -4, 2, 8, 14]) {
    strokeLine(ctx, -10, offset - 10, 10, offset + 10);
    strokeLine(ctx, -10, offset + 10, 10, offset - 10);
  }
}

export const createSerpienteEngine: CreateEngine = (canvas, callbacks) => {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D context not available");
  const ctx: CanvasRenderingContext2D = ctxOrNull;
  canvas.width = W;
  canvas.height = H;

  // ── State (all inside this closure) ───────────────────────────────────────
  const snake = new Snake();
  let fruit: Fruit | null = null; // null only when the board is full
  let bonus: Bonus | null = null;
  let fruitsEaten = 0; // normal fruits only
  let score = 0;
  let level = 1;
  let state: State = "playing";
  let stepClock = 1 / speedFor(1); // s since the last step; full = step at once
  let eaten: Fruit | Bonus | null = null; // in the last step. Visual only

  let paused = false;
  let destroyed = false;
  let gameOverSent = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;

  let lastStats = { score: -1, level: -1 };

  // ── Stats ─────────────────────────────────────────────────────────────────
  function emitStats() {
    if (lastStats.score === score && lastStats.level === level) return;
    lastStats = { score, level };
    callbacks.onStats({ score, level }); // no lives: the HUD hides that box
  }

  // ── Game flow ─────────────────────────────────────────────────────────────
  // The fruit goes first: it takes the cell of the bonus if no other is free.
  function placeFruit() {
    let cell = randomFreeCell(
      bonus ? [...snake.cells, bonus.cell] : snake.cells,
    );
    if (!cell && bonus) {
      cell = bonus.cell;
      bonus = null;
    }
    fruit = cell ? new Fruit(cell) : null;
  }

  function placeBonus(taken: Cell) {
    const cell = randomFreeCell([...snake.cells, taken]);
    bonus = cell ? new Bonus(cell, level) : null;
  }

  function eatFruit() {
    score += FRUIT_POINTS * level; // level before this fruit
    fruitsEaten++;
    level = levelFor(fruitsEaten);

    const bonusDue = fruitsEaten % BONUS_EVERY === 0;
    if (bonusDue) bonus = null; // the new one replaces it
    placeFruit();
    if (!fruit)
      state = "gameover"; // board full
    else if (bonusDue) placeBonus(fruit.cell);
  }

  function step() {
    eaten = null;
    const next = snake.aim();
    if (snake.crashesAt(next)) {
      state = "gameover"; // the head never enters that cell
      return;
    }

    const eatsFruit = fruit !== null && sameCell(next, fruit.cell);
    snake.advance(next, eatsFruit);
    if (eatsFruit) {
      eaten = fruit;
      eatFruit();
    } else if (bonus && sameCell(next, bonus.cell)) {
      eaten = bonus;
      score += bonus.points;
      bonus = null;
    }
  }

  function update(dt: number) {
    if (state !== "playing" || !snake.started) return;

    if (bonus) {
      bonus.update(dt);
      if (bonus.expired) bonus = null;
    }

    // MAX_DT is shorter than the fastest step: one step per frame at most.
    stepClock += dt;
    const stepTime = 1 / speedFor(level);
    if (stepClock >= stepTime) {
      stepClock -= stepTime;
      step();
    }
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (state !== "playing" || isUiTarget(e.target)) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }

    const arrow = ARROWS[e.code];
    if (arrow) e.preventDefault(); // no scroll, also on ignored repeats
    if (paused || e.repeat) return;
    if (arrow) {
      snake.turn(arrow);
      return;
    }

    const letter = LETTERS[e.code];
    // With a modifier it is a browser shortcut, such as Ctrl+S.
    if (!letter || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    snake.turn(letter);
  }

  function onVisibilityChange() {
    if (!document.hidden || paused || state !== "playing") return;
    // Pause right away, then let the UI sync its PAUSA button. No auto-resume.
    pause();
    callbacks.onPauseToggle();
  }

  // ── Draw (no HUD and no GAME OVER: the platform shows them) ───────────────
  const center = (index: number) => (index + 0.5) * CELL;

  // How far the snake has slid into its current cells, from 0 to 1. The rules
  // work by cells: this only smooths the drawing. It is 1 just before a step,
  // so the head turns and crashes at the center of a cell.
  const slide = () =>
    state === "gameover" ? 1 : Math.min(1, stepClock * speedFor(level));

  // t = 0 at a, 1 at b. The result can be between two cells.
  const between = (a: Cell, b: Cell, t: number): Cell => ({
    col: a.col + (b.col - a.col) * t,
    row: a.row + (b.row - a.row) * t,
  });

  function setNeon(color: string) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW;
  }

  // Runs a drawing with (0, 0) at the center of the cell.
  function drawAt(cell: Cell, color: string, paint: () => void) {
    ctx.save();
    ctx.translate(center(cell.col), center(cell.row));
    setNeon(color);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    paint();
    ctx.restore();
  }

  function drawBorder() {
    ctx.save();
    setNeon(PALETTE.border);
    ctx.lineWidth = BORDER_W;
    ctx.strokeRect(BORDER_W / 2, BORDER_W / 2, W - BORDER_W, H - BORDER_W);
    ctx.restore();
  }

  // One stroke for the whole body: a glow per segment would be too slow.
  function drawBody(head: Cell, t: number) {
    const { cells, trail } = snake;
    // Cells the body goes through. The last one is where the tail comes from.
    const nodes = trail ? [...cells, trail] : cells;
    const last = nodes.length - 1;
    const tail = trail ? between(trail, nodes[last - 1], t) : nodes[last];

    ctx.save();
    setNeon(PALETTE.snake);
    ctx.lineWidth = BODY_W;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const c of [head, ...cells.slice(1), tail]) {
      ctx.lineTo(center(c.col), center(c.row));
    }
    ctx.stroke();

    // Thin cuts, one cell apart, split the stroke into segments. They slide
    // with the body and rotate little by little around the corners.
    startCarving(ctx);
    ctx.lineWidth = 2;
    ctx.lineCap = "butt";
    ctx.beginPath();
    const end = last - (trail ? t : 0);
    for (let d = 1.5 - t; d < end; d++) {
      const index = Math.floor(d);
      const at = between(nodes[index], nodes[index + 1], d - index);
      const near = Math.round(d); // never 0: d is at least 0.5
      const before = nodes[near - 1];
      const node = nodes[near];
      const after = nodes[near + 1] ?? between(before, node, 2);
      const blend = d - near + 0.5;
      const dx =
        (node.col - before.col) * (1 - blend) + (after.col - node.col) * blend;
      const dy =
        (node.row - before.row) * (1 - blend) + (after.row - node.row) * blend;
      const half = BODY_W / 2 / Math.hypot(dx, dy);
      const x = center(at.col);
      const y = center(at.row);
      ctx.moveTo(x - dy * half, y + dx * half);
      ctx.lineTo(x + dy * half, y - dx * half);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawHead(head: Cell) {
    const { col: dx, row: dy } = VECTORS[snake.direction];
    drawAt(head, PALETTE.snake, () => {
      ctx.beginPath();
      ctx.roundRect(-HEAD_SIZE / 2, -HEAD_SIZE / 2, HEAD_SIZE, HEAD_SIZE, 10);
      ctx.fill();
      startCarving(ctx);
      // Both eyes toward the front, one on each side.
      for (const side of [-1, 1]) {
        fillCircle(ctx, dx * 6 - dy * side * 7, dy * 6 + dx * side * 7, 3.5);
      }
    });
  }

  function drawFood(food: Fruit | Bonus) {
    if (food instanceof Bonus) {
      drawAt(food.cell, PALETTE.bonus, () => drawPineapple(ctx));
    } else {
      const { cell, kind } = food;
      drawAt(cell, PALETTE.fruits[kind], () => FRUIT_SHAPES[kind](ctx));
    }
  }

  function drawBonusRing({ cell, life }: Bonus) {
    drawAt(cell, PALETTE.bonusRing, () => {
      const start = -Math.PI / 2;
      ctx.beginPath();
      ctx.arc(0, 0, RING_RADIUS, start, start + life * Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawStartLabel() {
    ctx.fillStyle = PALETTE.label;
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(START_LABEL, W / 2, START_LABEL_Y);
  }

  function draw() {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);

    const t = slide();
    const head = between(snake.cells[1], snake.head, t);

    drawBorder();
    if (fruit) drawFood(fruit);
    if (bonus) {
      drawFood(bonus);
      drawBonusRing(bonus);
    }
    if (eaten && t < 0.5) drawFood(eaten); // until the head covers it
    drawBody(head, t);
    drawHead(head);
    if (!snake.started) drawStartLabel();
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
    snake.clearTurns();
  }

  function resume() {
    if (!paused || destroyed) return;
    paused = false;
    snake.clearTurns();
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
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  window.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", onVisibilityChange);

  placeFruit();
  emitStats();
  draw();
  startLoop();

  return { pause, resume, end, destroy };
};
