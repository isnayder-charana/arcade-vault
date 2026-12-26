import {
  BONUS_POINTS,
  BONUS_TTL,
  COLS,
  FRUITS,
  type FruitKind,
  MAX_QUEUED_TURNS,
  ROWS,
  START_HEAD,
  START_LENGTH,
} from "./constants";

// ── Board ──────────────────────────────────────────────────────────────────

export interface Cell {
  readonly col: number;
  readonly row: number;
}

export const sameCell = (a: Cell, b: Cell) =>
  a.col === b.col && a.row === b.row;

const isInside = ({ col, row }: Cell) =>
  col >= 0 && col < COLS && row >= 0 && row < ROWS;

const pickRandom = <T>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];

// Picks from the list of free cells, so it also ends on an almost full board.
// Returns null when there is no free cell.
export function randomFreeCell(taken: readonly Cell[]): Cell | null {
  const takenIndexes = new Set(taken.map((c) => c.row * COLS + c.col));
  const free: Cell[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (!takenIndexes.has(row * COLS + col)) free.push({ col, row });
    }
  }
  return free.length > 0 ? pickRandom(free) : null;
}

// ── Snake ──────────────────────────────────────────────────────────────────

export type Direction = "up" | "down" | "left" | "right";

export const VECTORS: Record<Direction, Cell> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export class Snake {
  // Head first.
  readonly cells: Cell[] = Array.from({ length: START_LENGTH }, (_, i) => ({
    col: START_HEAD.col - i,
    row: START_HEAD.row,
  }));
  direction: Direction = "right";
  started = false; // still until the first valid direction
  // Cell the tail left in the last step, or null if it stayed. Visual only.
  trail: Cell | null = null;
  private turns: Direction[] = [];

  get head(): Cell {
    return this.cells[0];
  }

  // Each turn is compared with the last queued one, so two quick keys never
  // add up to a U-turn on the spot.
  turn(direction: Direction) {
    const last = this.turns.at(-1) ?? this.direction;
    if (direction === OPPOSITE[last]) return;
    if (!this.started) {
      // Queued like any other turn: a second quick key must wait for the next
      // step. Here the current direction is also valid.
      this.started = true;
      this.turns.push(direction);
      return;
    }
    if (direction === last || this.turns.length >= MAX_QUEUED_TURNS) return;
    this.turns.push(direction);
  }

  clearTurns() {
    this.turns = [];
  }

  // Consumes one queued turn and returns the cell the head is about to enter.
  aim(): Cell {
    this.direction = this.turns.shift() ?? this.direction;
    const { col, row } = VECTORS[this.direction];
    return { col: this.head.col + col, row: this.head.row + row };
  }

  // The tail does not count: it leaves its cell in the same step. It only stays
  // when the snake grows, and then the next cell holds a fruit, not the tail.
  crashesAt(next: Cell): boolean {
    return (
      !isInside(next) || this.cells.slice(0, -1).some((c) => sameCell(c, next))
    );
  }

  advance(next: Cell, grow: boolean) {
    this.cells.unshift(next);
    this.trail = grow ? null : (this.cells.pop() ?? null);
  }
}

// ── Fruit ──────────────────────────────────────────────────────────────────

export class Fruit {
  readonly cell: Cell;
  readonly kind: FruitKind = pickRandom(FRUITS);

  constructor(cell: Cell) {
    this.cell = cell;
  }
}

// ── Bonus ──────────────────────────────────────────────────────────────────

export class Bonus {
  readonly cell: Cell;
  readonly points: number; // fixed when it appears
  private remaining = BONUS_TTL; // s

  constructor(cell: Cell, level: number) {
    this.cell = cell;
    this.points = BONUS_POINTS * level;
  }

  update(dt: number) {
    this.remaining -= dt;
  }

  // 1 when it appears, 0 when it expires.
  get life(): number {
    return Math.max(0, this.remaining / BONUS_TTL);
  }

  get expired(): boolean {
    return this.remaining <= 0;
  }
}
