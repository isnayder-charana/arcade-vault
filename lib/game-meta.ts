// Tipos y utilidades del catálogo sin dependencias de servidor, para que los
// Client Components puedan importarlos. `lib/games.ts` los reexporta.

export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  playable: boolean;
  best: number | null; // null → se muestra "---"
  plays: number; // se formatea con formatPlays: 12400 → "12.4K"
}

export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;

// The theme only defines .btn.magenta and .btn.yellow; cyan and green use the default .btn.
export function buttonColorClass(color: GameColor): string {
  return color === "magenta" || color === "yellow" ? color : "";
}
