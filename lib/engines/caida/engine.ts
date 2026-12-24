import type { CreateEngine } from "../types";
import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  GHOST_ALPHA,
  GLOW,
  H,
  HARD_DROP_POINTS,
  LINES_PER_LEVEL,
  LINE_SCORES,
  MAX_DT,
  NEXT_LABEL_Y,
  NEXT_X,
  NEXT_Y,
  PALETTE,
  type PieceType,
  ROWS,
  SOFT_DROP_POINTS,
  W,
  dropInterval,
} from "./constants";
import { Board, Piece } from "./entities";

// "ended" = stopped by end(): no more updates and no onGameOver.
type State = "playing" | "gameover" | "ended";

// Keys that act again while held, at the system repeat rate.
const REPEAT_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowDown"]);
const SCROLL_KEYS = new Set([...REPEAT_KEYS, "ArrowUp", "Space"]);
const PAUSE_KEYS = new Set(["KeyP", "Escape"]);

// The engine ignores the keyboard while the user is typing or on a button.
function isUiTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON";
}

export const createCaidaEngine: CreateEngine = (canvas, callbacks) => {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D context not available");
  const ctx: CanvasRenderingContext2D = ctxOrNull;
  canvas.width = W;
  canvas.height = H;

  // ── State (all inside this closure) ───────────────────────────────────────
  const board = new Board();
  let current = Piece.random();
  let next = Piece.random();
  let score = 0;
  let lines = 0;
  let level = 1;
  let state: State = "playing";
  let dropAccum = 0; // ms since the last automatic drop

  let paused = false;
  let destroyed = false;
  let gameOverSent = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;

  let lastStats = { score: -1, level: -1 };

  // ── Stats ─────────────────────────────────────────────────────────────────
  // No lives in this game: the field is omitted and the HUD hides it.
  function emitStats() {
    if (lastStats.score === score && lastStats.level === level) return;
    lastStats = { score, level };
    callbacks.onStats({ score, level });
  }

  // ── Game flow ─────────────────────────────────────────────────────────────
  function lockPiece() {
    board.lock(current);
    const cleared = board.clearLines();
    // Scored with the level before the clear.
    score += LINE_SCORES[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / LINES_PER_LEVEL) + 1;

    current = next;
    next = Piece.random();
    if (board.collides(current.shape, current.x, current.y)) state = "gameover";
  }

  function softDrop() {
    if (current.tryMove(board, 0, 1)) score += SOFT_DROP_POINTS;
    else lockPiece();
  }

  function hardDrop() {
    const y = current.ghostY(board);
    score += (y - current.y) * HARD_DROP_POINTS;
    current.y = y;
    lockPiece();
  }

  function update(dt: number) {
    if (state !== "playing") return;
    dropAccum += dt * 1000;
    if (dropAccum < dropInterval(level)) return;
    dropAccum = 0;
    if (!current.tryMove(board, 0, 1)) lockPiece();
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  function handleGameKey(code: string) {
    switch (code) {
      case "ArrowLeft":
        current.tryMove(board, -1, 0);
        break;
      case "ArrowRight":
        current.tryMove(board, 1, 0);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        current.tryRotate(board);
        break;
      case "Space":
        hardDrop();
        break;
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (state !== "playing" || isUiTarget(e.target)) return;

    if (PAUSE_KEYS.has(e.code)) {
      if (!e.repeat) callbacks.onPauseToggle();
      return;
    }

    if (SCROLL_KEYS.has(e.code)) e.preventDefault(); // also on ignored repeats
    if (paused || (e.repeat && !REPEAT_KEYS.has(e.code))) return;
    handleGameKey(e.code);
    // Right away, so the HUD is never behind if the game is paused or ended
    // before the next frame.
    emitStats();
  }

  function onVisibilityChange() {
    if (!document.hidden || paused || state !== "playing") return;
    // Pause right away, then let the UI sync its PAUSA button. No auto-resume.
    pause();
    callbacks.onPauseToggle();
  }

  // ── Draw (no HUD and no GAME OVER: the platform shows them) ───────────────
  function drawBlock(x: number, y: number, type: PieceType) {
    ctx.fillStyle = PALETTE.pieces[type];
    ctx.fillRect(x + 1, y + 1, BLOCK - 2, BLOCK - 2);
  }

  function drawHighlight(x: number, y: number) {
    ctx.fillStyle = PALETTE.highlight;
    ctx.fillRect(x + 1, y + 1, BLOCK - 2, 4);
  }

  // Draws a piece with its matrix origin at (x, y) px.
  function drawPiece(piece: Piece, x: number, y: number, ghost = false) {
    ctx.save();
    if (ghost) {
      ctx.globalAlpha = GHOST_ALPHA;
    } else {
      ctx.shadowColor = PALETTE.pieces[piece.type];
      ctx.shadowBlur = GLOW;
    }
    piece.shape.forEach((row, r) =>
      row.forEach((filled, c) => {
        if (filled) drawBlock(x + c * BLOCK, y + r * BLOCK, piece.type);
      }),
    );
    ctx.shadowBlur = 0;
    piece.shape.forEach((row, r) =>
      row.forEach((filled, c) => {
        if (filled) drawHighlight(x + c * BLOCK, y + r * BLOCK);
      }),
    );
    ctx.restore();
  }

  function drawBoard() {
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + ROWS * BLOCK);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
      ctx.lineTo(BOARD_X + COLS * BLOCK, BOARD_Y + r * BLOCK);
    }
    ctx.stroke();

    // The board fills the canvas height: only the side walls are visible.
    ctx.strokeStyle = PALETTE.frame;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const x of [BOARD_X - 1, BOARD_X + COLS * BLOCK + 1]) {
      ctx.moveTo(x, BOARD_Y);
      ctx.lineTo(x, BOARD_Y + ROWS * BLOCK);
    }
    ctx.stroke();

    // No glow on locked cells: up to 200 per frame.
    board.cells.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell === 0) return;
        const x = BOARD_X + c * BLOCK;
        const y = BOARD_Y + r * BLOCK;
        drawBlock(x, y, cell);
        drawHighlight(x, y);
      }),
    );
  }

  function drawNext() {
    ctx.fillStyle = PALETTE.label;
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SIGUIENTE", NEXT_X, NEXT_LABEL_Y);

    // Center the filled rows: unrotated pieces span the full matrix width.
    const filledRows = next.shape.flatMap((row, r) =>
      row.some(Boolean) ? [r] : [],
    );
    const midRow = (filledRows[0] + filledRows[filledRows.length - 1] + 1) / 2;
    drawPiece(
      next,
      NEXT_X - (next.shape[0].length * BLOCK) / 2,
      NEXT_Y - midRow * BLOCK,
    );
  }

  function draw() {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);

    drawBoard();
    const x = BOARD_X + current.x * BLOCK;
    if (state === "playing") {
      drawPiece(current, x, BOARD_Y + current.ghostY(board) * BLOCK, true);
    }
    drawPiece(current, x, BOARD_Y + current.y * BLOCK);
    drawNext();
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
  }

  function resume() {
    if (!paused || destroyed) return;
    paused = false;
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

  emitStats();
  draw();
  startLoop();

  return { pause, resume, end, destroy };
};
