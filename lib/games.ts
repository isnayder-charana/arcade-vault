import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";

import { type Game, type GameCategory, type GameColor } from "@/lib/game-meta";

export {
  buttonColorClass,
  CATS,
  type Game,
  type GameCategory,
  type GameColor,
} from "@/lib/game-meta";

// Catálogo ordenado por `position`, con récord y partidas de `game_stats`.
// Lleva el tag "scores" porque `best` y `plays` cambian al guardar.
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("games", "scores");

  const supabase = createPublicClient();
  const [games, stats] = await Promise.all([
    supabase.from("games").select("*").order("position"),
    supabase.from("game_stats").select("*"),
  ]);
  if (games.error)
    throw new Error(`No se pudo leer el catálogo: ${games.error.message}`);
  if (stats.error)
    throw new Error(`No se pudo leer game_stats: ${stats.error.message}`);

  const statsById = new Map(stats.data.map((s) => [s.game_id, s]));

  return games.data.map((g) => {
    const s = statsById.get(g.id);
    return {
      id: g.id,
      title: g.title,
      short: g.short,
      long: g.long,
      // Los CHECK de la tabla garantizan estos valores.
      cat: g.cat as GameCategory,
      cover: g.cover,
      color: g.color as GameColor,
      playable: g.playable,
      best: s?.best ?? null,
      plays: s?.plays ?? 0,
    };
  });
}

export async function getGame(id: string): Promise<Game | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("games", "scores");

  const games = await getGames();
  return games.find((game) => game.id === id) ?? null;
}

const playsFormat = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatPlays(plays: number): string {
  return playsFormat.format(plays);
}
