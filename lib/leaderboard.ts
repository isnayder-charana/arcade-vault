import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { GameColor } from "@/lib/game-meta";
import { createPublicClient } from "@/lib/supabase/public";

export interface LeaderboardRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa"
}

export interface RecentScore {
  name: string;
  gameId: string;
  gameTitle: string;
  color: GameColor;
  score: number;
  createdAt: string; // ISO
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

// Últimas puntuaciones guardadas, seed incluido. El tiempo relativo se calcula
// en el cliente: aquí solo va la fecha ISO, que no caduca en la caché.
export async function getRecentScores(limit = 7): Promise<RecentScore[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("scores")
    .select("name, score, created_at, game_id, games (title, color)")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    throw new Error(
      `No se pudieron leer los récords recientes: ${error.message}`,
    );
  }

  return data.map((row) => ({
    name: row.name,
    gameId: row.game_id,
    gameTitle: row.games.title,
    // El CHECK de games garantiza el valor.
    color: row.games.color as GameColor,
    score: row.score,
    createdAt: row.created_at,
  }));
}
