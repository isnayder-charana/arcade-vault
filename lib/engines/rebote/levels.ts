import type { BlockColor } from "./constants";

export interface BlockSpec {
  col: number;
  row: number;
  color: BlockColor;
}

export type Level = readonly BlockSpec[];

const COLOR_KEYS: Partial<Record<string, BlockColor>> = {
  O: "orange",
  Y: "yellow",
  C: "cyan",
  M: "magenta",
  V: "violet",
  G: "green",
  B: "blue",
};

// One string per row, one character per column. "." is an empty cell.
function parse(rows: readonly string[]): Level {
  return rows.flatMap((line, row) =>
    [...line].flatMap((key, col) => {
      const color = COLOR_KEYS[key];
      return color ? [{ col, row, color }] : [];
    }),
  );
}

export const LEVELS: readonly Level[] = [
  // 1: full grid, 60 blocks
  parse([
    "OOOOOOOOOO",
    "YYYYYYYYYY",
    "CCCCCCCCCC",
    "MMMMMMMMMM",
    "VVVVVVVVVV",
    "GGGGGGGGGG",
  ]),
  // 2: pyramid, 40 blocks
  parse([
    "....BB....",
    "...CCCC...",
    "..VVVVVV..",
    ".YYYYYYYY.",
    "MMMMMMMMMM",
    "GGGGGGGGGG",
  ]),
  // 3: checkerboard, 30 blocks
  parse([
    "Y.Y.Y.Y.Y.",
    ".Y.Y.Y.Y.Y",
    "Y.Y.Y.Y.Y.",
    ".M.M.M.M.M",
    "M.M.M.M.M.",
    ".M.M.M.M.M",
  ]),
  // 4: rows with gaps, 39 blocks
  parse([
    "CC.CC.CC.C",
    ".MMM.MM.M.",
    "G.G.GG.GGG",
    "YY.YY.YY..",
    ".VVV.VV.VV",
    "O.O.OO.OO.",
  ]),
  // 5: frame with a central cross, 39 blocks
  parse([
    "CCCCCCCCCC",
    "C...V....C",
    "CVVVVVVVVC",
    "C...V....C",
    "C...V....C",
    "CCCCCCCCCC",
  ]),
];

// The 5 patterns repeat forever.
export const patternFor = (level: number): Level =>
  LEVELS[(level - 1) % LEVELS.length];
