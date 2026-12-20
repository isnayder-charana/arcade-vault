import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";

export interface LeaderboardRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa"
}

const TOP = 10;

// "dd/mm/aaaa". Se formatea en servidor: la fecha queda fija en la caché.
export function formatScoreDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Las columnas de una vista siempre se tipan como nullables.
type LeaderboardViewRow = {
  rank: number | null;
  name: string | null;
  score: number | null;
  created_at: string | null;
};

export function toLeaderboardRow(row: LeaderboardViewRow): LeaderboardRow {
  return {
    rank: row.rank ?? 0,
    name: row.name ?? "",
    score: row.score ?? 0,
    date: row.created_at ? formatScoreDate(row.created_at) : "",
  };
}

// Top 10 por juego: mejor marca por nombre, empate para la más antigua.
// Un juego sin puntuaciones no tiene clave: usar `?? []`.
export async function getLeaderboards(): Promise<
  Record<string, LeaderboardRow[]>
> {
  "use cache";
  cacheLife("hours");
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("game_id, rank, name, score, created_at")
    .lte("rank", TOP)
    .order("game_id")
    .order("rank");
  if (error) throw new Error(`No se pudo leer el ranking: ${error.message}`);

  const boards: Record<string, LeaderboardRow[]> = {};
  for (const row of data) {
    if (!row.game_id) continue;
    (boards[row.game_id] ??= []).push(toLeaderboardRow(row));
  }
  return boards;
}
