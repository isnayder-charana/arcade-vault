import {
  type Cell,
  COLS,
  KICKS,
  PIECES,
  PIECE_TYPES,
  type PieceType,
  ROWS,
  type Shape,
} from "./constants";

function rotateCW(shape: Shape): Shape {
  // Every shape is a square matrix.
  return shape.map((row, r) => row.map((_, c) => shape[shape.length - 1 - c][r]));
}

// ── Piece ──────────────────────────────────────────────────────────────────

export class Piece {
  readonly type: PieceType;
  shape: Shape;
  x: number;
  y = 0;

  constructor(type: PieceType) {
    this.type = type;
    this.shape = PIECES[type];
    this.x = Math.floor(COLS / 2) - Math.floor(this.shape[0].length / 2);
  }

  // Uniform draw among the 7 pieces.
  static random(): Piece {
    return new Piece(
      PIECE_TYPES[Math.floor(Math.random() * PIECE_TYPES.length)],
    );
  }

  // Moves only if the target position is free. Returns whether it moved.
  tryMove(board: Board, dx: number, dy: number): boolean {
    if (board.collides(this.shape, this.x + dx, this.y + dy)) return false;
    this.x += dx;
    this.y += dy;
    return true;
  }

  // Clockwise rotation. Shifts up to 2 columns when it does not fit in place.
  tryRotate(board: Board): boolean {
    const rotated = rotateCW(this.shape);
    for (const kick of KICKS) {
      if (!board.collides(rotated, this.x + kick, this.y)) {
        this.shape = rotated;
        this.x += kick;
        return true;
      }
    }
    return false;
  }

  // Row where the piece would land.
  ghostY(board: Board): number {
    let y = this.y;
    while (!board.collides(this.shape, this.x, y + 1)) y++;
    return y;
  }
}

// ── Board ──────────────────────────────────────────────────────────────────

const emptyRow = (): Cell[] => new Array<Cell>(COLS).fill(0);

export class Board {
  cells: Cell[][] = Array.from({ length: ROWS }, emptyRow);

  collides(shape: Shape, x: number, y: number): boolean {
    return shape.some((row, r) =>
      row.some((filled, c) => {
        if (!filled) return false;
        const nx = x + c;
        const ny = y + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        return ny >= 0 && this.cells[ny][nx] !== 0;
      }),
    );
  }

  // Fixes the piece in the board. The caller guarantees it does not collide.
  lock(piece: Piece) {
    piece.shape.forEach((row, r) =>
      row.forEach((filled, c) => {
        if (filled) this.cells[piece.y + r][piece.x + c] = piece.type;
      }),
    );
  }

  // Removes full rows and returns how many there were.
  clearLines(): number {
    const kept = this.cells.filter((row) => row.some((cell) => cell === 0));
    const cleared = ROWS - kept.length;
    this.cells = [...Array.from({ length: cleared }, emptyRow), ...kept];
    return cleared;
  }
}
