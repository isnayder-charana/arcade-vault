"use server";

import { type LeaderboardRow, toLeaderboardRow } from "@/lib/leaderboard";
import { createPublicClient } from "@/lib/supabase/public";

// Mejor marca y rango real de un nombre en un juego, o null si no tiene.
// Se busca por nombre exacto: se sustituirá por user_id con el spec de Auth.
export async function getPlayerBestAction(
  gameId: string,
  name: string,
): Promise<LeaderboardRow | null> {
  if (typeof gameId !== "string" || typeof name !== "string") return null;
  const player = name.trim().toUpperCase();
  if (!gameId || !player) return null;

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("rank, name, score, created_at")
    .eq("game_id", gameId)
    .eq("name", player)
    .maybeSingle();
  if (error)
    throw new Error(`No se pudo leer tu mejor marca: ${error.message}`);

  return data ? toLeaderboardRow(data) : null;
}
